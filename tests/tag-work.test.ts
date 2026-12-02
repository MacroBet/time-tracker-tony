import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { commissioning, type Commissioning } from "../src/lib/commissioning";
import {
  emptyChecksheetState,
  projectChecksheetStateSchema,
} from "../src/lib/checksheets";
import { tagTemplateId } from "../src/lib/tag-requirements";
import {
  planTagWork,
  tagWorkChecklist,
  tagWorkDocumentStepId,
  tagWorkOptions,
  tagWorkSchema,
  type ExistingTagTask,
} from "../src/lib/tag-work";

const now = "2026-12-02T09:00:00.000Z";
const docId = randomUUID();
const customId = randomUUID();
const project = { id: "local-project", companyId: "local-company" };
const reason = "Select commissioning checks for two synthetic pumps";
const actor = { id: "planner", name: "Planner" };
const asset = {
  id: "a",
  name: "Pump A",
  equipmentType: "Pump",
  location: "East",
  phase: "2",
  levels: ["L3"] as const,
};
function fixture(): Commissioning {
  return {
    ...commissioning(),
    version: 5,
    config: {
      levels: ["L2", "L3"],
      priorities: ["P1"],
      documentRequirements: {
        L2: [
          {
            id: docId,
            title: "Calibration certificate",
            phase: "2",
            required: true,
          },
        ],
      },
    },
    assets: [
      { ...asset, levels: [...asset.levels], levelActivities: { L2: "P6-2" } },
      { ...asset, id: "b", name: "Pump B", phase: "3", levels: [] },
    ],
  };
}
const selection = tagWorkSchema.parse({
  assignments: [
    { assetId: "a", levels: ["L2"] },
    { assetId: "b", levels: ["L2"] },
  ],
  checklists: [
    {
      level: "L2",
      stepIds: ["l2-step-2"],
      documentIds: [docId],
      customSteps: [{ id: customId, title: "Check local isolation" }],
    },
  ],
});

function plan(
  state: Commissioning,
  tasks: ExistingTagTask[] = [],
  command = selection,
) {
  return planTagWork(state, command, {
    project,
    actor,
    reason,
    now,
    newId: randomUUID,
    tasks,
  });
}

test("selected tag work creates real tasks with independent checksheets and phase-appropriate evidence requirements", () => {
  const state = fixture();
  const original = structuredClone(state);
  assert.equal(tagWorkOptions(state, "L2", ["3"]).documents.length, 0);
  assert.equal(tagWorkOptions(state, "L2").steps.length, 17);
  const { preview, next, tasks } = plan(state, [
    {
      id: "other-tag",
      projectId: "another-project",
      status: "pending",
      cx: { kind: "tag", assetId: "a", level: "L2", result: "untested" },
      version: 1,
    },
  ]);
  assert.deepEqual(preview, {
    version: 5,
    addedLevels: 2,
    createdTasks: 2,
    existingTasks: 0,
    addedChecklists: 2,
    addedItems: 5,
    existingItems: 0,
    inapplicableDocuments: 1,
    blockers: [],
  });
  assert.deepEqual(state, original);
  assert.deepEqual(
    next.assets.map((asset) => asset.levels),
    [["L3", "L2"], ["L2"]],
  );
  assert.deepEqual(
    tasks.map((task) => [
      task.projectId,
      task.cx?.assetId,
      task.cx?.level,
      task.cx?.activityId,
      task.status,
      task.assignedTo,
    ]),
    [
      [project.id, "a", "L2", "P6-2", "pending", undefined],
      [project.id, "b", "L2", undefined, "pending", undefined],
    ],
  );
  const sheets = next.checksheets!.sheets;
  assert.equal(
    projectChecksheetStateSchema.parse(next.checksheets).sheets[0]
      .configuredForTag,
    true,
  );
  assert.equal(sheets[0].templateId, tagTemplateId("L2"));
  assert.deepEqual(
    sheets.map((sheet) => sheet.requirements.map((step) => step.id)),
    [
      ["l2-step-2", tagWorkDocumentStepId(docId), customId],
      ["l2-step-2", customId],
    ],
  );
  assert.equal(sheets[0].requirements[1].evidenceRequired, true);
  assert.deepEqual(
    sheets.map((sheet) => [sheet.responses, sheet.signatures]),
    [
      [[], []],
      [[], []],
    ],
  );

  const retry = plan(next, tasks);
  assert.equal(retry.preview.createdTasks, 0);
  assert.equal(retry.preview.addedItems, 0);
  assert.equal(retry.preview.existingItems, 5);
  assert.deepEqual(retry.next.checksheets, next.checksheets);
});

test("expansion preserves recorded answers and blocks signed, approved, RACI and invalid selections", () => {
  const { next, tasks } = plan(fixture());
  const sheet = next.checksheets!.sheets[0];
  delete sheet.configuredForTag;
  sheet.responses.push({
    stepId: "l2-step-2",
    answer: "Recorded pass",
    result: "passed",
    updatedAt: now,
    updatedBy: actor.id,
  });
  const cmd = tagWorkSchema.parse({
    assignments: [{ assetId: "a", levels: ["L2"] }],
    checklists: [
      {
        level: "L2",
        stepIds: ["l2-step-2", "l2-step-3"],
        documentIds: [],
        customSteps: [],
      },
    ],
  });
  const expanded = plan(next, tasks, cmd);
  assert.equal(expanded.preview.addedItems, 1);
  assert.deepEqual(expanded.checkedTasks, [{ id: tasks[0].id, version: 1 }]);
  assert.deepEqual(
    expanded.next.checksheets?.sheets[0].responses,
    sheet.responses,
  );
  assert.equal(expanded.next.checksheets?.sheets[0].id, sheet.id);
  assert.equal(expanded.next.checksheets?.sheets[0].configuredForTag, true);
  assert.equal(
    expanded.next.checksheets?.sheets[0].templateRevision,
    sheet.templateRevision,
  );

  const approved = {
    ...tasks[0],
    cx: { ...tasks[0].cx!, tagReview: "approved" as const },
  };
  assert.match(
    plan(next, [approved], cmd).preview.blockers[0].message,
    /closed or approved/,
  );
  sheet.signatures.push({
    slotId: "qa",
    label: "QA",
    signedAt: now,
    userId: actor.id,
    userName: actor.name,
    invalidatedAt: now,
  });
  assert.match(
    plan(next, tasks, cmd).preview.blockers[0].message,
    /signature or approval history/,
  );
  const invalid = plan(next, tasks, {
    ...cmd,
    assignments: [
      { assetId: "missing", levels: ["L2"] },
      { assetId: "a", levels: ["L2", "L6"] },
    ],
  });
  assert.deepEqual(
    invalid.preview.blockers.map((row) => [row.assetId, row.level]),
    [
      ["missing", undefined],
      ["a", "L2"],
      ["a", "L6"],
    ],
  );

  const raci = {
    ...sheet,
    id: "raci",
    templateId: "equipment-raci:L2",
    raciAssignment: {
      mode: "custom" as const,
      equipmentType: "Pump",
      approverId: actor.id,
    },
  };
  next.checksheets!.sheets.push(raci);
  assert.equal(tagWorkChecklist(next, "a", "L2").sheet?.id, raci.id);
  assert.match(
    plan(next, tasks, cmd).preview.blockers[0].message,
    /Equipment RACI/,
  );
  const parentOnly = plan(next, [], { ...cmd, checklists: [] });
  assert.equal(parentOnly.preview.createdTasks, 1);
  assert.deepEqual(parentOnly.preview.blockers, []);
  assert.deepEqual(parentOnly.next.checksheets, next.checksheets);
});

test("a published level template supplies its requirements and does not fall back to an obsolete starter", () => {
  const state = fixture();
  state.checksheets = {
    ...emptyChecksheetState(),
    templates: [
      {
        id: tagTemplateId("L2"),
        name: "Published L2",
        tagLevel: "L2",
        revision: "4",
        requirements: [
          {
            id: "published-test",
            requirement: "Test a calibrated circuit",
            required: true,
            responsibleRole: "QA",
          },
        ],
      },
    ],
  };
  assert.match(
    plan(state).preview.blockers[0].message,
    /available checklist items changed/,
  );
  const cmd = {
    ...selection,
    checklists: [{ ...selection.checklists[0], stepIds: ["published-test"] }],
  };
  const { next, preview } = plan(state, [], cmd);
  assert.deepEqual(preview.blockers, []);
  assert.equal(next.checksheets?.sheets[0].templateRevision, "4");
  assert.deepEqual(
    next.checksheets?.sheets[0].requirements[0],
    state.checksheets.templates[0].requirements[0],
  );
});
