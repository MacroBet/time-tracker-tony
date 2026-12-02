import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import {
  applyChecksheetCommand,
  emptyChecksheetState,
  scopeChecksheetState,
  type ChecksheetContext,
  type ChecksheetInstance,
  type ChecksheetResponse,
} from "../src/lib/checksheets";
import {
  commissioning,
  type Asset,
  type Commissioning,
} from "../src/lib/commissioning";
import type { Attachment, User } from "../src/lib/domain";
import {
  buildTagDocumentIndex,
  isTagDocumentSheet,
  sumTagDocumentCounts,
  tagWorkDocumentStepId,
} from "../src/lib/tag-document-progress";
import { summarizeChecksheet } from "../src/lib/checksheet-summaries";
import { tagTemplateId } from "../src/lib/tag-requirements";
import { makeTagTask } from "../src/lib/tag-work";

const now = "2026-12-02T09:00:00.000Z";
const later = "2026-12-02T09:10:00.000Z";
const latest = "2026-12-02T09:15:00.000Z";
const admin: User = {
  id: "admin",
  name: "Admin",
  email: "admin@example.test",
  role: "admin",
  companyId: "company",
};
const manager: User = { ...admin, id: "manager", role: "manager" };
const worker: User = { ...admin, id: "worker", role: "worker" };
const asset: Asset = {
  id: "pump-a",
  name: "Pump A",
  location: "East",
  equipmentType: "Pump",
  phase: "Phase 2",
  levels: ["L2"],
};
const documents = Array.from({ length: 10 }, (_, ix) => ({
  id: randomUUID(),
  title: `Synthetic project document ${ix + 1}`,
  required: true,
}));
const evidence: Attachment = {
  id: "evidence-1",
  taskId: "task-l2",
  name: "document.pdf",
  contentType: "application/pdf",
  uploadedBy: worker.id,
  size: 10,
  createdAt: now,
};
const task = {
  ...makeTagTask(
    asset,
    "L2",
    { id: "project", companyId: "company" },
    admin.id,
    "Set up synthetic evidence",
    now,
    evidence.taskId,
  ),
  assignedTo: worker.id,
};

function fixture(): Commissioning {
  return {
    ...commissioning(),
    assets: [asset],
    config: {
      levels: ["L2", "L3"],
      priorities: ["P1"],
      documentRequirements: { L2: documents },
    },
    checksheets: emptyChecksheetState(),
  };
}

function context(
  state: Commissioning,
  overrides: Partial<ChecksheetContext> = {},
): ChecksheetContext {
  return {
    actor: admin,
    assets: state.assets,
    users: [admin, manager, worker],
    tasks: [task],
    attachments: [evidence],
    enabledLevels: state.config.levels,
    documentRequirements: state.config.documentRequirements,
    now,
    ...overrides,
  };
}

function response(
  ix: number,
  decision?: "accepted" | "returned",
  extra: Partial<ChecksheetResponse> = {},
): ChecksheetResponse {
  return {
    stepId: tagWorkDocumentStepId(documents[ix].id),
    answer: "Submitted document",
    evidenceId: evidence.id,
    updatedBy: worker.id,
    updatedAt: now,
    ...(decision && {
      review: { decision, note: "", by: admin.id, at: later },
    }),
    ...extra,
  };
}

function existing(responses: ChecksheetResponse[]): ChecksheetInstance {
  return {
    id: "original-sheet",
    assetId: asset.id,
    level: "L2",
    templateId: tagTemplateId("L2"),
    templateName: "Original synthetic steps",
    templateRevision: "1",
    configuredForTag: true,
    requirements: documents.map((doc) => ({
      id: tagWorkDocumentStepId(doc.id),
      requirement: doc.title,
      required: true,
      evidenceRequired: true,
    })),
    responses,
    signatures: [],
    createdBy: admin.id,
    createdAt: now,
  };
}

test("weighted document progress uses project IDs, explicit reviews and one final ceiling", () => {
  const state = fixture();
  state.checksheets!.sheets.push(
    existing([
      ...[0, 1, 2, 3].map((ix) => response(ix, "accepted")),
      ...[4, 5, 6].map((ix) => response(ix)),
      response(7, "returned"),
      response(8, undefined, { evidenceId: undefined, result: "passed" }),
    ]),
  );
  const all = buildTagDocumentIndex(state).forTag(asset.id, "L2")!;
  assert.deepEqual(
    {
      required: all.required,
      submitted: all.submitted,
      inReview: all.inReview,
      approved: all.approved,
      percent: all.percent,
    },
    { required: 10, submitted: 8, inReview: 3, approved: 4, percent: 55 },
  );
  assert.equal(all.documents[7].status, "returned");
  assert.equal(all.documents[8].status, "missing");
  assert.equal(buildTagDocumentIndex(state).forTag(asset.id, "L3"), undefined);
  const row = {
    required: 7,
    approved: 2,
    inReview: 2,
    submitted: 4,
    optional: 0,
    notApplicable: 0,
    percent: null,
  };
  assert.equal(sumTagDocumentCounts([row]).percent, 43);
  assert.equal(
    sumTagDocumentCounts([{ ...row, required: 5, approved: 1 }]).percent,
    40,
  );
  assert.equal(
    sumTagDocumentCounts([{ ...row, required: 100, approved: 99, inReview: 1 }])
      .percent,
    99,
  );
  assert.equal(
    sumTagDocumentCounts([{ ...row, approved: 7, inReview: 0 }]).percent,
    100,
  );
  assert.equal(sumTagDocumentCounts([]).percent, null);
});

test("current optional and phase applicability and reviewed N/A are distinct from a missing document", () => {
  const state = fixture();
  state.config.documentRequirements!.L2 = [
    { ...documents[0], required: false },
    { ...documents[1], phase: "Phase 3" },
    documents[2],
    documents[3],
  ];
  state.checksheets!.sheets.push(
    existing([
      response(0, "accepted"),
      response(1, "accepted"),
      response(2, "accepted", {
        answer: "Excluded on equipment drawing",
        result: "not-applicable",
        evidenceId: undefined,
      }),
      response(3, undefined, {
        answer: "N/A awaiting review",
        result: "not-applicable",
        evidenceId: undefined,
      }),
    ]),
  );
  const source = buildTagDocumentIndex(state);
  const row = source.forTag(asset.id, "L2")!;
  assert.equal(source.columns("L2").length, 4);
  assert.deepEqual(
    row.documents.map((doc) => doc.status),
    ["approved", "not-applicable", "in-review"],
  );
  assert.deepEqual(source.forAsset(asset.id), {
    required: 1,
    submitted: 1,
    inReview: 1,
    approved: 0,
    optional: 1,
    notApplicable: 1,
    percent: 50,
  });
  const scoped = scopeChecksheetState(state.checksheets, {
    ...context(state),
    actor: { ...manager, modules: ["reports"] },
  });
  assert.deepEqual(scoped.sheets, []);
  assert.deepEqual(
    buildTagDocumentIndex({ ...state, checksheets: scoped }).forTag(
      asset.id,
      "L2",
    ),
    row,
  );
  assert(!JSON.stringify(scoped).includes(evidence.id));
});

test("generic imported requirements cannot acquire document authority by using a matching identity", () => {
  const state = fixture();
  const original = existing([response(0, "accepted", { result: "passed" })]);
  const imported = {
    ...original,
    templateId: "imported-checksheet",
    configuredForTag: undefined,
  };
  state.checksheets!.sheets.push(imported);
  const row = buildTagDocumentIndex(state).forTag(asset.id, "L2")!;
  assert.equal(row.approved, 0);
  assert.equal(row.documents[0].sheetId, undefined);
  assert.equal(summarizeChecksheet(imported).passed, 1);
  assert.equal(summarizeChecksheet(original).passed, 0);
  assert.throws(
    () =>
      applyChecksheetCommand(
        state.checksheets,
        {
          kind: "review-response",
          sheetId: imported.id,
          stepId: response(0).stepId,
          decision: "accepted",
          note: "",
        },
        context(state),
      ),
    /authorized document reviewer/,
  );
});

test("preparing a protected asset checklist preserves history and changes credit only on a real replacement", () => {
  const state = fixture();
  const original = {
    ...existing([response(0), response(1, "accepted")]),
    signatures: [
      {
        slotId: "verified",
        label: "Signed",
        userId: admin.id,
        userName: admin.name,
        signedAt: later,
      },
    ],
  };
  state.config.documentRequirements!.L2 = documents.slice(0, 2);
  state.checksheets!.sheets.push(original);
  const cmd = {
    kind: "prepare-document-checklist",
    id: "document-checklist",
    assetId: asset.id,
    level: "L2",
  } as const;
  const otherLevel = { ...task, cx: { ...task.cx!, level: "L3" as const } };
  assert.throws(
    () =>
      applyChecksheetCommand(
        state.checksheets,
        cmd,
        context(state, { actor: worker, tasks: [] }),
      ),
    /assigned/,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        state.checksheets,
        cmd,
        context(state, { actor: worker, tasks: [otherLevel] }),
      ),
    /assigned asset and tag/,
  );
  const prepared = applyChecksheetCommand(
    state.checksheets,
    cmd,
    context(state, { actor: worker }),
  );
  assert.equal(prepared.sheetId, cmd.id);
  assert.equal(prepared.state.sheets.length, 2);
  assert.deepEqual(prepared.state.sheets[0], original);
  assert.deepEqual(
    scopeChecksheetState(
      prepared.state,
      context(state, { actor: worker, tasks: [otherLevel] }),
    ).sheets.map((sheet) => sheet.id),
    [original.id],
  );
  const dedicated = prepared.state.sheets[1];
  assert(isTagDocumentSheet(dedicated));
  assert.deepEqual(
    dedicated.requirements.map((step) => step.id),
    [response(0).stepId],
  );
  const readyState = { ...state, checksheets: prepared.state };
  const after = buildTagDocumentIndex(readyState).forTag(asset.id, "L2")!;
  assert.deepEqual(
    after.documents.map((doc) => [doc.status, doc.sheetId]),
    [
      ["in-review", cmd.id],
      ["approved", original.id],
    ],
  );
  assert.equal(after.percent, 75);
  const retry = applyChecksheetCommand(
    prepared.state,
    { ...cmd, id: "retry-id" },
    context(state),
  );
  assert.deepEqual(retry.changes, []);
  assert.equal(retry.sheetId, cmd.id);

  const replacement = {
    kind: "save-response",
    sheetId: dedicated.id,
    stepId: response(0).stepId,
    answer: "Replacement evidence",
    evidenceId: evidence.id,
  } as const;
  assert.throws(
    () =>
      applyChecksheetCommand(
        prepared.state,
        { ...replacement, evidenceId: "other-project-file" },
        context(state),
      ),
    /accessible evidence/,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        prepared.state,
        { ...replacement, sheetId: original.id },
        context(state),
      ),
    /protected tag/,
  );
  const submitted = applyChecksheetCommand(
    prepared.state,
    replacement,
    context(state, { actor: worker, now: later }),
  ).state;
  const review = {
    kind: "review-response",
    sheetId: dedicated.id,
    stepId: response(0).stepId,
    decision: "returned",
    note: "Add the second page",
  } as const;
  assert.throws(
    () =>
      applyChecksheetCommand(
        submitted,
        review,
        context(state, { actor: worker }),
      ),
    /authorized document reviewer/,
  );
  assert.throws(
    () =>
      applyChecksheetCommand(
        submitted,
        review,
        context(state, { actor: { ...manager, modules: ["commissioning"] } }),
      ),
    /authorized document reviewer/,
  );
  const returned = applyChecksheetCommand(
    submitted,
    review,
    context(state, { actor: manager, now: latest }),
  ).state;
  assert.equal(
    buildTagDocumentIndex({ ...state, checksheets: returned }).forTag(
      asset.id,
      "L2",
    )?.percent,
    50,
  );
  const approved = applyChecksheetCommand(
    submitted,
    { ...review, decision: "accepted", note: "" },
    context(state, { actor: manager, now: latest }),
  ).state;
  assert.equal(
    buildTagDocumentIndex({ ...state, checksheets: approved }).forTag(
      asset.id,
      "L2",
    )?.percent,
    100,
  );
  assert.deepEqual(approved.sheets[0], original);
  assert.equal(approved.sheets[1].signatures.length, 0);
});
