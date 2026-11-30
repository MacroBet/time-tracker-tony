import test from "node:test";
import assert from "node:assert/strict";
import {
  applyChecksheetCommand,
  checksheetProgress,
  emptyChecksheetState,
  projectChecksheetStateSchema,
  scopeChecksheetState,
  worksToGoSummary,
  type ChecksheetContext,
  type ChecksheetTemplate,
} from "../src/lib/checksheets";
import { emptyData, type User } from "../src/lib/domain";
import { commissioning } from "../src/lib/commissioning";
import { scopeData } from "../src/lib/permissions";
import { assetStepProgress } from "../src/lib/project-reports";
import {
  applicableChecks,
  initialTagSteps,
  sameSteps,
  stepChanges,
  suggestedProcessRoles,
  tagTemplateId,
} from "../src/lib/tag-requirements";
import type {
  ChecksheetCommand,
  ChecksheetRequirement,
} from "../src/lib/checksheets";
const admin: User = {
  id: "admin",
  name: "Test admin",
  email: "synthetic-admin@example.test",
  role: "admin",
  companyId: "c",
};
const worker: User = {
  ...admin,
  id: "worker",
  name: "Test worker",
  role: "worker",
};
const other: User = { ...worker, id: "other" };
const ctx: ChecksheetContext = {
  actor: admin,
  assets: [
    {
      id: "a1",
      name: "Synthetic equipment",
      equipmentType: "Synthetic type",
      location: "",
      levels: [],
    },
    {
      id: "a2",
      name: "Other equipment",
      equipmentType: "Synthetic type",
      location: "",
      levels: [],
    },
  ],
  users: [admin, worker, other],
  tasks: [
    {
      id: "task",
      title: "Synthetic work",
      description: "",
      projectId: "p",
      companyId: "c",
      assignedTo: worker.id,
      createdBy: admin.id,
      status: "pending",
      discipline: "Test",
      location: "",
      source: "manual",
      createdAt: "2026-11-05T12:00:00Z",
      updatedAt: "2026-11-05T12:00:00Z",
      version: 1,
      cx: { kind: "task", assetId: "a1", result: "untested" },
    },
  ],
  now: "2026-11-05T12:00:00Z",
};
const template: ChecksheetTemplate = {
  id: "t",
  name: "Synthetic source requirements",
  revision: "1",
  requirements: [
    {
      id: "r1",
      item: "21",
      requirement: "Synthetic requirement",
      notes: "Source note, not an answer",
      required: true,
    },
    {
      id: "r2",
      item: "21",
      requirement: "Another source row",
      required: false,
    },
  ],
};
function associated() {
  let state = applyChecksheetCommand(
    undefined,
    { kind: "save-templates", templates: [template] },
    ctx,
  ).state;
  state = applyChecksheetCommand(
    state,
    { kind: "associate", id: "s1", assetId: "a1", templateId: "t" },
    ctx,
  ).state;
  return state;
}

test("requirements remain source records, explicit equipment association starts with blank answers and signatures", () => {
  const state = associated();
  assert.equal(state.sheets.length, 1);
  assert.deepEqual(state.sheets[0].responses, []);
  assert.deepEqual(state.sheets[0].signatures, []);
  assert.equal(
    state.sheets[0].requirements[0].notes,
    "Source note, not an answer",
  );
  assert.equal(checksheetProgress(state.sheets[0]).answered, 0);
  assert.equal(ctx.tasks.length, 1);
  assert.deepEqual(
    emptyChecksheetState(),
    projectChecksheetStateSchema.parse({}),
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        { kind: "associate", id: "s2", assetId: "a1", templateId: "t" },
        ctx,
      ),
    /already associated/,
  );
});

test("template reimport is idempotent and later template edits preserve existing sheet snapshots", () => {
  const state = associated();
  assert.equal(
    applyChecksheetCommand(
      state,
      { kind: "save-templates", templates: [template] },
      ctx,
    ).changes.length,
    0,
  );
  const updated = applyChecksheetCommand(
    state,
    {
      kind: "save-templates",
      templates: [
        {
          ...template,
          revision: "2",
          requirements: [
            { ...template.requirements[0], requirement: "Changed source" },
          ],
        },
      ],
    },
    ctx,
  ).state;
  assert.equal(updated.templates[0].revision, "2");
  assert.equal(updated.sheets[0].templateRevision, "1");
  assert.equal(
    updated.sheets[0].requirements[0].requirement,
    "Synthetic requirement",
  );
  assert.equal(state.templates[0].revision, "1");
});

test("workers only answer assigned equipment; management-only operations and forged actor data are rejected", () => {
  const state = associated();
  const workerCtx = { ...ctx, actor: worker };
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        { kind: "save-templates", templates: [template] },
        workerCtx,
      ),
    /management/,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        { kind: "associate", id: "s2", assetId: "a1", templateId: "t" },
        workerCtx,
      ),
    /management/,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        {
          kind: "save-response",
          sheetId: "s1",
          stepId: "r1",
          answer: "Recorded",
        },
        { ...ctx, actor: other },
      ),
    /assigned asset/,
  );
  assert.throws(() =>
    applyChecksheetCommand(
      state,
      {
        kind: "save-response",
        sheetId: "s1",
        stepId: "r1",
        answer: "Recorded",
        updatedBy: "admin",
      },
      workerCtx,
    ),
  );
  const next = applyChecksheetCommand(
    state,
    {
      kind: "save-response",
      sheetId: "s1",
      stepId: "r1",
      answer: "Observed",
      result: "failed",
    },
    workerCtx,
  ).state;
  assert.equal(next.sheets[0].responses[0].updatedBy, worker.id);
  assert.equal(next.sheets[0].responses[0].result, "failed");
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        {
          kind: "save-response",
          sheetId: "s1",
          stepId: "r1",
          answer: "",
          result: "passed",
        },
        workerCtx,
      ),
    /answer/,
  );
});

test("project signatories use existing users, require answers, sign as actor and retain invalidated signature history", () => {
  let state = associated();
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        {
          kind: "configure-signatories",
          slots: [
            {
              id: "slot",
              label: "Review",
              userIds: ["invented-qa"],
              roles: [],
            },
          ],
        },
        ctx,
      ),
    /belongs/,
  );
  state = applyChecksheetCommand(
    state,
    {
      kind: "configure-signatories",
      slots: [
        {
          id: "slot",
          label: "Project QA review",
          userIds: [worker.id],
          roles: [],
        },
      ],
    },
    ctx,
  ).state;
  const wc = { ...ctx, actor: worker };
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        { kind: "sign", sheetId: "s1", slotId: "slot" },
        wc,
      ),
    /Answer every/,
  );
  state = applyChecksheetCommand(
    state,
    {
      kind: "save-response",
      sheetId: "s1",
      stepId: "r1",
      answer: "Observation",
    },
    wc,
  ).state;
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        { kind: "sign", sheetId: "s1", slotId: "slot" },
        ctx,
      ),
    /configured signatory/,
  );
  state = applyChecksheetCommand(
    state,
    { kind: "sign", sheetId: "s1", slotId: "slot" },
    wc,
  ).state;
  assert.equal(state.sheets[0].signatures[0].userId, worker.id);
  assert.equal(checksheetProgress(state.sheets[0]).activeSignatures, 1);
  state = applyChecksheetCommand(
    state,
    {
      kind: "save-response",
      sheetId: "s1",
      stepId: "r1",
      answer: "Changed observation",
    },
    { ...wc, now: "2026-11-05T12:01:00Z" },
  ).state;
  assert.equal(state.sheets[0].signatures.length, 1);
  assert.equal(
    state.sheets[0].signatures[0].invalidationReason,
    "Checksheet answer changed",
  );
  assert.equal(checksheetProgress(state.sheets[0]).activeSignatures, 0);
});

test("works to go records actual user input without mutating tasks or generating results", () => {
  const state = associated();
  const before = structuredClone(ctx.tasks);
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        { kind: "add-work", id: "w", title: "Remaining work" },
        { ...ctx, actor: worker },
      ),
    /assigned equipment or task/,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        {
          kind: "add-work",
          id: "w",
          title: "Remaining work",
          assetId: "a2",
          taskId: "task",
        },
        ctx,
      ),
    /does not belong/,
  );
  let next = applyChecksheetCommand(
    state,
    {
      kind: "add-work",
      id: "w",
      title: "Remaining work",
      notes: "Record a missing observation",
      assetId: "a1",
      taskId: "task",
    },
    { ...ctx, actor: worker },
  ).state;
  assert.deepEqual(worksToGoSummary(next), { open: 1, done: 0, total: 1 });
  assert.equal(next.sheets[0].responses.length, 0);
  assert.throws(
    () =>
      applyChecksheetCommand(
        next,
        { kind: "set-work-status", id: "w", status: "done" },
        { ...ctx, actor: other },
      ),
    /assigned work/,
  );
  next = applyChecksheetCommand(
    next,
    { kind: "set-work-status", id: "w", status: "done" },
    { ...ctx, actor: worker },
  ).state;
  assert.equal(worksToGoSummary(next).done, 1);
  assert.deepEqual(ctx.tasks, before);
});

test("worker scope excludes other equipment sheets, unrelated templates and management-level remaining work", () => {
  let state = associated();
  state = applyChecksheetCommand(
    state,
    { kind: "associate", id: "s2", assetId: "a2", templateId: "t" },
    ctx,
  ).state;
  state = applyChecksheetCommand(
    state,
    { kind: "add-work", id: "project-only", title: "Private project work" },
    ctx,
  ).state;
  state = applyChecksheetCommand(
    state,
    {
      kind: "add-work",
      id: "assigned",
      title: "Assigned equipment work",
      assetId: "a1",
    },
    ctx,
  ).state;
  const scoped = scopeChecksheetState(state, { ...ctx, actor: worker });
  assert.deepEqual(
    scoped.sheets.map((s) => s.id),
    ["s1"],
  );
  assert.deepEqual(
    scoped.worksToGo.map((w) => w.id),
    ["assigned"],
  );
  assert.equal(
    scopeChecksheetState(state, { ...ctx, actor: other }).sheets.length,
    0,
  );
  assert.equal(
    scopeChecksheetState(state, { ...ctx, actor: other }).templates.length,
    0,
  );
  assert.equal(scopeChecksheetState(state, ctx), state);
});

function tagContext(): ChecksheetContext {
  return {
    ...ctx,
    assets: ctx.assets.map((asset) => ({ ...asset, levels: ["L2"] })),
    activityIds: ["SYN-01"],
    attachments: [
      {
        id: "file",
        taskId: "task",
        uploadedBy: worker.id,
        name: "Synthetic evidence.pdf",
        size: 50,
        contentType: "application/pdf",
        createdAt: ctx.now,
      },
    ],
  };
}
function tagDraft(
  requirements: ChecksheetRequirement[],
  overrides: Partial<
    Extract<ChecksheetCommand, { kind: "edit-tag-template" }>
  > = {},
): Extract<ChecksheetCommand, { kind: "edit-tag-template" }> {
  return {
    kind: "edit-tag-template",
    action: "publish",
    level: "L2",
    baseRevision: null,
    expectedDraftVersion: 0,
    requirements,
    ...overrides,
  };
}

test("L2 roles and 17-step revisions can be drafted, published, associated and revised without overwriting existing work", () => {
  const c = tagContext();
  const steps = initialTagSteps("L2");
  assert.equal(steps.length, 17);
  assert.deepEqual(initialTagSteps("L4"), []);
  assert.equal(steps[0].requirement, "L2B RAMS Approved");
  assert.equal(steps[5].requirement, "Torque Report");
  assert.equal(steps[16].requirement, "Room Ready Checklist");
  assert(
    steps.every((step) => !step.responsibleRole && !step.verificationRole),
  );
  steps[5] = {
    ...steps[5],
    responsibleRole: "QA",
    verificationRole: "CxA",
    assigneeId: worker.id,
    verifierId: admin.id,
    evidenceRequired: true,
    linkedActivityId: "SYN-01",
  };
  assert.throws(
    () =>
      applyChecksheetCommand(undefined, tagDraft(steps), {
        ...c,
        actor: worker,
      }),
    /administrators/,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        undefined,
        tagDraft([{ ...steps[0], assigneeId: "foreign" }]),
        c,
      ),
    /belong/,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        undefined,
        tagDraft([{ ...steps[0], linkedActivityId: "other" }]),
        c,
      ),
    /schedule activity/,
  );
  let state = applyChecksheetCommand(
    undefined,
    tagDraft(steps, { action: "save-draft" }),
    c,
  ).state;
  assert.equal(state.templates.length, 0);
  assert(
    projectChecksheetStateSchema.safeParse(
      JSON.parse(JSON.stringify(state, (_, v) => (v === null ? undefined : v))),
    ).success,
  );
  assert.equal(state.tagDrafts?.[0].draftVersion, 1);
  assert.throws(
    () => applyChecksheetCommand(state, tagDraft(steps), c),
    /changed/,
  );
  state = applyChecksheetCommand(
    state,
    tagDraft(steps, { expectedDraftVersion: 1 }),
    c,
  ).state;
  const id = tagTemplateId("L2");
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        {
          kind: "associate",
          assetId: "a1",
          id: "inactive",
          level: "L2",
          templateId: id,
        },
        { ...c, enabledLevels: [] },
      ),
    /tag level/,
  );
  state = applyChecksheetCommand(
    state,
    {
      kind: "associate",
      assetId: "a1",
      id: "sheet",
      level: "L2",
      templateId: id,
    },
    c,
  ).state;
  state = applyChecksheetCommand(
    state,
    { kind: "set-process-roles", roles: [...suggestedProcessRoles, "Witness"] },
    c,
  ).state;
  const revised = [
    ...steps,
    {
      id: "new",
      requirement: "Witness demonstration",
      responsibleRole: "Witness",
      required: true,
    },
  ];
  [revised[0], revised[1]] = [revised[1], revised[0]];
  const diff = stepChanges(steps, revised);
  assert.deepEqual(diff.added, ["Witness demonstration"]);
  assert.equal(diff.reordered, true);
  state = applyChecksheetCommand(
    state,
    tagDraft(revised, { baseRevision: "1" }),
    c,
  ).state;
  assert.equal(state.templates[0].requirements.length, 18);
  assert.equal(state.tagRevisionHistory?.[0].requirements.length, 17);
  assert.equal(state.sheets[0].requirements.length, 17);
  assert.equal(state.sheets[0].templateRevision, "1");
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        { kind: "save-templates", templates: [state.templates[0]] },
        c,
      ),
    /editor/,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        {
          kind: "associate",
          assetId: "a2",
          id: "wrong",
          level: "L3",
          templateId: id,
        },
        c,
      ),
    /tag level/,
  );
  assert(sameSteps(revised, state.templates[0].requirements));
  const scoped = scopeChecksheetState(state, { ...c, actor: worker });
  assert.equal(scoped.tagDrafts, undefined);
  assert.equal(scoped.tagRevisionHistory, undefined);
  assert.equal(scoped.templates.length, 0);
  assert.equal(
    scopeChecksheetState(state, { ...c, actor: { ...admin, role: "manager" } })
      .tagRevisionHistory,
    undefined,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        {
          kind: "associate",
          assetId: "a1",
          id: "same-again",
          level: "L2",
          templateId: id,
        },
        c,
      ),
    /assigned tag requirements revision/,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        state,
        {
          kind: "save-templates",
          templates: [
            {
              ...template,
              requirements: [{ ...steps[0], verifierId: "foreign" }],
            },
          ],
        },
        { ...c, actor: { ...admin, role: "manager" } },
      ),
    /editor/,
  );
});

test("step evidence and named review stay scoped, N/A retains its reason and 14 of 14 does not issue, achieve or fit a tag", () => {
  const c = tagContext();
  const steps = initialTagSteps("L2");
  steps[5] = {
    ...steps[5],
    assigneeId: worker.id,
    verifierId: admin.id,
    evidenceRequired: true,
  };
  let state = applyChecksheetCommand(undefined, tagDraft(steps), c).state;
  state = applyChecksheetCommand(
    state,
    {
      kind: "associate",
      assetId: "a1",
      id: "sheet",
      level: "L2",
      templateId: tagTemplateId("L2"),
    },
    c,
  ).state;
  const wc = { ...c, actor: worker };
  const torque = {
    kind: "save-response",
    sheetId: "sheet",
    stepId: steps[5].id,
    answer: "Measured",
    result: "passed",
    evidenceId: "file",
  } as const;
  assert.throws(
    () =>
      applyChecksheetCommand(state, { ...torque, evidenceId: undefined }, wc),
    /Attach evidence/,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(state, { ...torque, evidenceId: "foreign" }, wc),
    /accessible evidence/,
  );
  for (const [i, step] of steps.entries()) {
    const excluded = [10, 11, 12].includes(i);
    state = applyChecksheetCommand(
      state,
      i === 5
        ? torque
        : {
            kind: "save-response",
            sheetId: "sheet",
            stepId: step.id,
            answer: excluded ? "Outside this equipment scope" : "Inspected",
            result: excluded ? "not-applicable" : "passed",
          },
      wc,
    ).state;
  }
  assert.deepEqual(applicableChecks(state.sheets[0]), {
    passed: 14,
    applicable: 14,
    excluded: 3,
  });
  assert.equal(state.tagMilestones, undefined);
  const review = {
    kind: "review-response",
    sheetId: "sheet",
    stepId: steps[5].id,
    decision: "accepted",
    note: "Reviewed equipment evidence.",
  };
  assert.throws(
    () => applyChecksheetCommand(state, review, wc),
    /assigned verifier/,
  );
  state = applyChecksheetCommand(state, review, c).state;
  state = applyChecksheetCommand(
    state,
    {
      kind: "configure-signatories",
      slots: [
        { id: "sig", label: "Project review", roles: ["admin"], userIds: [] },
      ],
    },
    c,
  ).state;
  state = applyChecksheetCommand(
    state,
    { kind: "sign", sheetId: "sheet", slotId: "sig" },
    c,
  ).state;
  state = applyChecksheetCommand(
    state,
    { ...torque, answer: "Additional measurement" },
    wc,
  ).state;
  assert.equal(
    state.sheets[0].responses.find((r) => r.stepId === torque.stepId)?.review,
    undefined,
  );
  assert(state.sheets[0].signatures[0].invalidatedAt);
  const issued = {
    kind: "record-tag-milestones",
    sheetId: "sheet",
    values: { issuedTo: "CxA", issuedOn: "2026-11-30" },
  };
  assert.throws(
    () => applyChecksheetCommand(state, issued, wc),
    /administrators/,
  );
  state = applyChecksheetCommand(state, issued, c).state;
  assert.deepEqual(state.tagMilestones?.[0].values, issued.values);
  assert.equal(
    scopeChecksheetState(state, { ...c, actor: other }).tagMilestones?.length,
    0,
  );
  assert.equal(c.tasks.length, 1);
});

test("bootstrap keeps admin-only source excerpts and drafts private while permitted modules retain exact aggregate outcomes", () => {
  const c = tagContext();
  const step = {
    ...initialTagSteps("L2")[0],
    notes: "Private original source quote",
    sourceRef: "Internal training file line 3",
  };
  let state = applyChecksheetCommand(undefined, tagDraft([step]), c).state;
  state = applyChecksheetCommand(
    state,
    {
      kind: "associate",
      assetId: "a1",
      id: "sheet",
      level: "L2",
      templateId: tagTemplateId("L2"),
    },
    c,
  ).state;
  state = applyChecksheetCommand(
    state,
    {
      kind: "save-response",
      sheetId: "sheet",
      stepId: step.id,
      answer: "Recorded training observation",
      result: "passed",
    },
    c,
  ).state;
  state = applyChecksheetCommand(
    state,
    tagDraft([{ ...step, requirement: "Unpublished text" }], {
      action: "save-draft",
      baseRevision: "1",
    }),
    c,
  ).state;
  const raw = {
    ...commissioning(),
    assets: c.assets,
    config: { levels: ["L2" as const], priorities: [] },
    checksheets: state,
    revisions: [
      {
        scope: "checksheets" as const,
        at: c.now,
        actor: "operator",
        reason: "Recorded",
        changes: ["Private review comment"],
      },
    ],
  };
  const scoped = (actor: User) =>
    scopeData(actor, {
      ...emptyData,
      tasks: c.tasks,
      users: [actor],
      memberships: [{ userId: actor.id, projectId: "p" }],
      projects: [
        {
          id: "p",
          name: "Synthetic project",
          companyId: "c",
          location: "",
          commissioning: raw,
        },
      ],
    }).projects[0].commissioning!;
  const text = (actor: User) => JSON.stringify(scoped(actor));
  const manager: User = { ...admin, id: "manager", role: "manager" };
  assert.match(text(admin), /Private original source quote/);
  for (const subject of [manager, worker]) {
    assert.equal(
      scoped(subject).checksheets?.sheets[0].requirements[0].requirement,
      step.requirement,
    );
    assert.doesNotMatch(
      text(subject),
      /Private original source quote|Internal training file|Unpublished text/,
    );
  }
  for (const modules of [
    ["reports" as const],
    ["dashboard" as const],
    ["tasks" as const],
  ]) {
    const limited = scoped({ ...manager, modules });
    assert.deepEqual(limited.checksheets?.sheets, []);
    assert.deepEqual(
      assetStepProgress(limited, "a1", "L2"),
      assetStepProgress(raw, "a1", "L2"),
    );
    assert.doesNotMatch(
      JSON.stringify(limited),
      /Private original source quote|Internal training file|Unpublished text|Private review comment|Recorded training observation|L2B RAMS Approved/,
    );
  }
  assert.deepEqual(
    scoped({ ...manager, modules: ["time"] }).checksheets,
    emptyChecksheetState(),
  );
  assert.deepEqual(
    scoped({ ...other, modules: ["tasks"] }).checksheets?.summaries,
    [],
  );
  assert.equal(raw.checksheets.sheets[0].requirements[0].notes, step.notes);
});
