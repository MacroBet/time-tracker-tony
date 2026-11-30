import test from "node:test";
import assert from "node:assert/strict";
import { createDemoData } from "../src/lib/demo-data";
import { scopeData } from "../src/lib/permissions";
import { suggestSetupActivity } from "../src/lib/setup-activity-draft";
import type { CopilotTransport } from "../src/lib/copilot-provider";

test("an admin without projects can discover only their own company for the first project", () => {
  const data = createDemoData();
  data.memberships = [];
  const admin = data.users.find((user) => user.role === "admin")!;
  const result = scopeData(admin, data);
  assert.deepEqual(
    result.companies.map((row) => row.id),
    [admin.companyId],
  );
  assert.deepEqual(result.projects, []);
  assert.deepEqual(result.tasks, []);
  assert.deepEqual(
    scopeData(
      data.users.find((user) => user.role === "worker")!,
      data,
    ).companies,
    [],
  );
});

const project = { id: "test-site", name: "Fictional campus" };
const config = { enabled: true, apiKey: "test", model: "synthetic" };
const answer = (text: string) => ({
  type: "message",
  role: "assistant",
  content: [{ type: "output_text", text }],
});

test("AI setup returns editable fields using only a draft tool; missing dates stay empty", async () => {
  const draft = { name: "Inspect AHU", start: null, finish: "2026-12-04" };
  const outputs = [
    [
      {
        type: "function_call",
        call_id: "first",
        name: "draft_schedule_fields",
        arguments: JSON.stringify({ ...draft, start: "2026-12-01" }),
      },
    ],
    [answer("Draft ready.")],
  ];
  const transport: CopilotTransport = async (_url, init) => {
    const body = JSON.parse(String(init.body));
    assert.deepEqual(
      body.tools.map((tool: { name: string }) => tool.name),
      ["draft_schedule_fields"],
    );
    assert.equal(body.store, false);
    return Response.json({ status: "completed", output: outputs.shift() });
  };
  assert.deepEqual(
    await suggestSetupActivity(
      "Inspect AHU by 4 December 2026",
      project,
      config,
      undefined,
      transport,
    ),
    { draft, clarification: null },
  );
  assert.deepEqual(outputs, []);
});

test("a clarification or disabled AI leaves the activity uncreated", async () => {
  const transport: CopilotTransport = async () =>
    Response.json({
      status: "completed",
      output: [answer("Which activity should be scheduled?")],
    });
  assert.deepEqual(
    await suggestSetupActivity(
      "Help me plan",
      project,
      config,
      undefined,
      transport,
    ),
    { draft: null, clarification: "Which activity should be scheduled?" },
  );
  await assert.rejects(
    suggestSetupActivity(
      "Inspect unit",
      project,
      { ...config, enabled: false },
      undefined,
      () => {
        throw new Error("Unexpected request");
      },
    ),
    /disabled/,
  );
});
