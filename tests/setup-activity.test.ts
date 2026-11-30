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
  ];
  const transport: CopilotTransport = async (_url, init) => {
    const body = JSON.parse(String(init.body));
    assert.deepEqual(
      body.tools.map((tool: { name: string }) => tool.name),
      ["draft_schedule_fields"],
    );
    assert.equal(body.store, false);
    assert.doesNotMatch(body.instructions, /project_report/);
    assert.equal(body.tools[0].strict, true);
    assert.equal(body.parallel_tool_calls, false);
    assert.ok(outputs.length, "A validated form needs no narration request");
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

const reportedBrief =
  "Inspect conditioning system of data center until 30 december";
const suggestedName = "Inspect the data center conditioning system";
const proposedFields = (finish: string | null) => ({
  type: "function_call",
  call_id: "fields",
  name: "draft_schedule_fields",
  arguments: JSON.stringify({ name: suggestedName, start: null, finish }),
});

test("the reported brief produces an editable title in one metered attempt and never guesses the year", async () => {
  for (const finish of ["30 december", "2026-12-30", null]) {
    const meter: string[] = [];
    let calls = 0;
    const result = await suggestSetupActivity(
      reportedBrief,
      project,
      {
        ...config,
        recordAttempt: async (event) => {
          meter.push(event.outcome);
        },
      },
      undefined,
      async () => {
        calls++;
        return calls === 1
          ? Response.json({
              status: "completed",
              output: [proposedFields(finish)],
            })
          : new Response(null, { status: 503 });
      },
    );
    assert.deepEqual(result, {
      draft: { name: suggestedName, start: null, finish: null },
      clarification: null,
    });
    assert.equal(calls, 1);
    assert.deepEqual(meter, ["started", "completed"]);
  }
});

test("a second conflicting tool call cannot overwrite the one requested activity", async () => {
  await assert.rejects(
    suggestSetupActivity(reportedBrief, project, config, undefined, async () =>
      Response.json({
        status: "completed",
        output: [
          proposedFields(null),
          { ...proposedFields("2030-12-30"), call_id: "other" },
        ],
      }),
    ),
    /more than one draft/,
  );
});
