import test from "node:test";
import assert from "node:assert/strict";
import {
  applyChecksheetCommand,
  scopeChecksheetState,
  emptyChecksheetState,
  type ChecksheetCommand,
  type ChecksheetContext,
  type ProjectChecksheetState,
} from "../src/lib/checksheets";
import { commissioning, tagRows } from "../src/lib/commissioning";
import { scopeData } from "../src/lib/permissions";
import { tagTemplateId, taskTagChecksheets } from "../src/lib/tag-requirements";
import { emptyData, type User, type Project } from "../src/lib/domain";
import {
  raciApprovalReadiness,
  type EquipmentRaciDraft,
} from "../src/lib/equipment-raci";

const admin: User = {
  id: "admin",
  name: "Admin",
  email: "admin@example.test",
  role: "admin",
  companyId: "synthetic",
};
const worker: User = {
  ...admin,
  id: "worker",
  name: "Operator",
  role: "worker",
};
const reviewer: User = { ...worker, id: "reviewer", name: "Reviewer" };
const approver: User = { ...worker, id: "approver", name: "Tag approver" };
const other: User = { ...worker, id: "other", name: "Other" };
const ctx: ChecksheetContext = {
  actor: admin,
  assets: [
    {
      id: "pump-a",
      name: "Test pump",
      equipmentType: "Pump",
      levels: ["L1"],
      location: "Test room",
    },
    {
      id: "pump-b",
      name: "Other test pump",
      equipmentType: "Pump",
      levels: [],
      location: "Test room",
    },
  ],
  users: [admin, worker, reviewer, approver, other],
  enabledLevels: ["L1", "L3"],
  tasks: [],
  now: "2026-12-01T10:00:00Z",
};
const draft: EquipmentRaciDraft = {
  equipmentType: "Pump",
  tags: [
    {
      level: "L3",
      approverId: approver.id,
      steps: [
        {
          id: "step",
          requirement: "Verify alignment",
          required: true,
          sourceResponsibility: "Source contractor",
          sourceRef: "Synthetic matrix!F5",
          responsibleRole: "Installer",
          assigneeId: worker.id,
          verificationRole: "QA",
          verifierId: reviewer.id,
          consultedRole: "Vendor",
          informedRole: "CxM",
        },
      ],
    },
  ],
};
const publish: ChecksheetCommand = {
  kind: "publish-equipment-raci",
  profileId: "pumps",
  expectedRevision: 0,
  draft,
};
const standard: ChecksheetCommand = {
  kind: "apply-equipment-raci",
  assetId: "pump-a",
  plan: { mode: "standard", profile: { profileId: "pumps", revision: 1 } },
};
function act(
  state: ProjectChecksheetState | undefined,
  c: ChecksheetCommand,
  actor = admin,
) {
  return applyChecksheetCommand(state, c, { ...ctx, actor });
}
function assigned() {
  return act(act(undefined, publish).state, standard);
}
test("a tag task opens its assigned RACI and legacy checksheets only for the selected asset, level and user's visible records", () => {
  const state = act(assigned().state, {
    kind: "apply-equipment-raci",
    assetId: "pump-b",
    plan: { mode: "custom", draft },
  }).state;
  const [standardSheet, customSheet] = state.sheets;
  const legacy = {
    ...standardSheet,
    id: "legacy",
    raciAssignment: undefined,
    templateId: tagTemplateId("L3"),
  };
  state.sheets.push(legacy, {
    ...legacy,
    id: "general",
    templateId: "inspection",
  });
  assert.deepEqual(
    taskTagChecksheets(state.sheets, "pump-a", "L3").map((s) => s.id),
    [standardSheet.id, legacy.id],
  );
  assert.deepEqual(
    taskTagChecksheets(state.sheets, "pump-b", "L3").map((s) => s.id),
    [customSheet.id],
  );
  assert.deepEqual(taskTagChecksheets(state.sheets, "pump-a", "L1"), []);
  const hidden = scopeChecksheetState(state, { ...ctx, actor: other });
  assert.deepEqual(taskTagChecksheets(hidden.sheets, "pump-a", "L3"), []);
});
test("standard RACI adds missing tag levels alongside existing requirements and pins equipment revisions; explicit custom overrides stay on one asset", () => {
  const ready = assigned();
  assert.deepEqual(ready.requiredTags, {
    assetId: "pump-a",
    levels: ["L1", "L3"],
  });
  assert.equal(ready.state.sheets.length, 1);
  assert.deepEqual(ready.state.sheets[0].responses, []);
  assert.equal(ready.state.sheets[0].raciAssignment?.mode, "standard");
  const repeat = applyChecksheetCommand(ready.state, standard, {
    ...ctx,
    assets: ctx.assets.map((a) =>
      a.id === "pump-a" ? { ...a, levels: ["L1", "L3"] } : a,
    ),
  });
  assert.equal(repeat.changes.length, 0);
  assert.equal(repeat.state.sheets.length, 1);
  assert.throws(() => act(ready.state, publish), /changed/);
  const updated = structuredClone(draft);
  updated.tags[0].steps[0].requirement = "Record revised alignment check";
  const revision = act(ready.state, {
    ...publish,
    expectedRevision: 1,
    draft: updated,
  }).state;
  assert.equal(
    revision.sheets[0].requirements[0].requirement,
    "Verify alignment",
  );
  assert.equal(revision.equipmentRaciHistory?.[0].revision, 1);
  assert.throws(() => act(revision, standard), /standard changed/);
  const customized = act(revision, {
    kind: "apply-equipment-raci",
    assetId: "pump-b",
    plan: { mode: "custom", draft },
  });
  assert.equal(customized.state.sheets[1].raciAssignment?.mode, "custom");
  assert.equal(
    customized.state.equipmentRaci?.[0].tags[0].steps[0].requirement,
    "Record revised alignment check",
  );
  assert.throws(() => act(revision, standard, worker), /administrator/);
  assert.throws(
    () =>
      act(undefined, {
        ...publish,
        draft: {
          ...draft,
          tags: [{ ...draft.tags[0], approverId: "outsider" }],
        },
      }),
    /in this project/,
  );
});
test("required RACI answers, named reviews and final approval are distinct server transitions; changed answers invalidate acceptance and tag approval", () => {
  let state = assigned().state;
  const id = state.sheets[0].id;
  const answer: ChecksheetCommand = {
    kind: "save-response",
    sheetId: id,
    stepId: "step",
    answer: "Verified within tolerance",
    result: "passed",
  };
  const review: ChecksheetCommand = {
    kind: "review-response",
    sheetId: id,
    stepId: "step",
    decision: "accepted",
    note: "",
  };
  const approve: ChecksheetCommand = { kind: "approve-raci-tag", sheetId: id };
  assert.throws(() => act(state, answer, admin), /assigned to another/);
  assert.throws(() => act(state, answer, other), /assigned asset/);
  assert.throws(() => act(state, approve, approver), /required step review/);
  state = act(state, answer, worker).state;
  assert.equal(raciApprovalReadiness(state.sheets[0]).ready, false);
  assert.throws(() => act(state, approve, approver), /step review/);
  assert.throws(() => act(state, review, worker), /assigned verifier/);
  state = act(state, review, reviewer).state;
  assert.equal(raciApprovalReadiness(state.sheets[0]).ready, true);
  assert.equal(state.sheets[0].raciApproval, undefined);
  assert.throws(() => act(state, approve, admin), /named tag approver/);
  state = act(state, approve, approver).state;
  assert.equal(state.sheets[0].raciApproval?.by, approver.id);
  assert.equal(act(state, approve, approver).changes.length, 0);
  const changed = structuredClone(draft);
  changed.tags[0].steps[0].assigneeId = other.id;
  assert.throws(
    () =>
      act(state, {
        kind: "apply-equipment-raci",
        assetId: "pump-a",
        plan: { mode: "custom", draft: changed },
      }),
    /protected/,
  );
  state = act(
    state,
    { ...answer, answer: "Different reading", result: "failed" },
    worker,
  ).state;
  assert.equal(state.sheets[0].raciApproval, undefined);
  assert.equal(state.sheets[0].responses[0].review, undefined);
  assert.throws(
    () =>
      act(state, {
        kind: "apply-equipment-raci",
        assetId: "pump-a",
        plan: { mode: "custom", draft: changed },
      }),
    /recorded work/,
  );
});
test("direct sheet assignees have only their equipment and RACI work; dashboard-only roles receive the same sign-off count without identities or source text", () => {
  let state = assigned().state;
  const sheet = state.sheets[0];
  const base: Project = {
    id: "project",
    companyId: "synthetic",
    name: "Synthetic project",
    location: "Room",
    commissioning: {
      ...commissioning(),
      config: { ...commissioning().config, levels: ["L1", "L3"] },
      assets: ctx.assets.map((a) =>
        a.id === "pump-a" ? { ...a, levels: ["L3"] } : a,
      ),
      checksheets: state,
    },
  };
  const data = {
    ...emptyData,
    projects: [base],
    users: ctx.users,
    memberships: ctx.users.map((u) => ({ projectId: "project", userId: u.id })),
  };
  const before = scopeData(reviewer, data).projects[0];
  assert.deepEqual(
    before.commissioning?.assets.map((a) => a.id),
    ["pump-a"],
  );
  assert.deepEqual(
    before.commissioning?.checksheets?.sheets.map((s) => s.id),
    [sheet.id],
  );
  assert.equal(before.commissioning?.checksheets?.equipmentRaci, undefined);
  assert.equal(
    before.commissioning?.checksheets?.sheets[0].requirements[0].sourceRef,
    undefined,
  );
  assert.equal(
    scopeData(other, data).projects[0].commissioning?.assets.length,
    0,
  );
  const manager: User = { ...admin, role: "manager", modules: ["dashboard"] };
  sheet.raciApproval = { by: approver.id, name: approver.name, at: ctx.now };
  const summary = scopeChecksheetState(state, {
    actor: manager,
    assets: ctx.assets,
    tasks: [],
  });
  assert.equal(summary.sheets.length, 0);
  assert.equal(summary.summaries?.[0].raci?.approvedAt, ctx.now);
  assert.doesNotMatch(
    JSON.stringify(summary),
    /Verify alignment|Source contractor|Tag approver/,
  );
  const scoped = {
    ...base,
    commissioning: { ...base.commissioning!, checksheets: summary },
  };
  assert.equal(tagRows(base, [])[0].approved, true);
  assert.equal(tagRows(scoped, [])[0].approved, true);
  assert.equal(tagRows(scoped, [])[0].raci?.sheetId, sheet.id);
  state = emptyChecksheetState();
  assert.equal(state.equipmentRaci, undefined);
});
