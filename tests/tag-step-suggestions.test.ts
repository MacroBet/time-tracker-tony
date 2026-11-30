import test from "node:test";
import assert from "node:assert/strict";
import {
  tagStepSource,
  makeTagDraftSteps,
  type TagNotes,
} from "../src/lib/tag-step-suggestions";
import { suggestTagSteps } from "../src/lib/tag-step-draft";
import { checksheetRequirementSchema } from "../src/lib/checksheets";
import type { CopilotTransport } from "../src/lib/copilot-provider";

const input: TagNotes = {
  kind: "tag-steps",
  level: "L2",
  sourceName: "Synthetic field notes r2",
  notes:
    "Inspection steps\nRecord a pressure reading.\nAttach the calibration sheet.",
};
const config = { enabled: true, model: "fixture", apiKey: "synthetic-test" };
const project = { id: "site-1", name: "Training site" };
const transportFor = (args: unknown): CopilotTransport => {
  let request = 0;
  return async (_url, init) => {
    const body = JSON.parse(String(init.body));
    assert.deepEqual(
      body.tools.map((t: { name: string }) => t.name),
      ["select_tag_steps"],
    );
    assert.equal(body.store, false);
    return Response.json({
      status: "completed",
      output:
        request++ === 0
          ? [
              {
                type: "function_call",
                name: "select_tag_steps",
                call_id: "s",
                arguments: JSON.stringify(args),
              },
            ]
          : [
              {
                type: "message",
                role: "assistant",
                content: [
                  { type: "output_text", text: "Draft suggestions ready." },
                ],
              },
            ],
    });
  };
};
test("tag suggestions select original lines with a human-verifiable source; accepted drafts have no authority or outcome fields", async () => {
  const result = await suggestTagSteps(
    input,
    project,
    config,
    undefined,
    transportFor({
      excerpts: [
        "Attach the calibration sheet.",
        "Record a pressure reading.",
        "Record a pressure reading.",
      ],
    }),
  );
  assert.deepEqual(result.suggestions, [
    { excerpt: "Attach the calibration sheet.", line: 3 },
    { excerpt: "Record a pressure reading.", line: 2 },
  ]);
  const rows = makeTagDraftSteps(input.sourceName, result.suggestions);
  assert.equal(new Set(rows.map((r) => r.id)).size, 2);
  assert.deepEqual(rows, [
    {
      id: rows[0].id,
      requirement: "Attach the calibration sheet.",
      required: false,
      sourceRef: "Synthetic field notes r2 · line 3",
      notes: "Attach the calibration sheet.",
    },
    {
      id: rows[1].id,
      requirement: "Record a pressure reading.",
      required: false,
      sourceRef: "Synthetic field notes r2 · line 2",
      notes: "Record a pressure reading.",
    },
  ]);
  rows.forEach((row) => checksheetRequirementSchema.parse(row));
});
test("fictitious provenance, model-generated roles and decisions are rejected; an empty result is valid", async () => {
  for (const args of [
    { excerpts: ["Invented by the assistant"] },
    {
      excerpts: ["Record a pressure reading."],
      responsibleRole: "QA",
      result: "passed",
    },
  ]) {
    await assert.rejects(
      suggestTagSteps(input, project, config, undefined, transportFor(args)),
    );
  }
  assert.deepEqual(
    await suggestTagSteps(
      input,
      project,
      config,
      undefined,
      transportFor({ excerpts: [] }),
    ),
    { suggestions: [] },
  );
});
test("the same source review supports manual selection with no provider and preserves the exact excerpt", async () => {
  assert.deepEqual(tagStepSource(input.notes, ["Record a pressure reading."]), [
    { excerpt: "Record a pressure reading.", line: 2 },
  ]);
  let calls = 0;
  await assert.rejects(
    suggestTagSteps(
      input,
      project,
      { ...config, enabled: false },
      undefined,
      async () => {
        calls++;
        throw new Error("Unexpected request");
      },
    ),
    /disabled/,
  );
  assert.equal(calls, 0);
});
