import test from "node:test";
import assert from "node:assert/strict";
import type {
  ChecksheetInstance,
  ChecksheetResponse,
} from "../src/lib/checksheets";
import {
  commissioning,
  type Commissioning,
  type Level,
} from "../src/lib/commissioning";
import type { Task } from "../src/lib/domain";
import { buildActivityStepProgress } from "../src/lib/project-reports";
import { buildScheduleDocumentProgress } from "../src/lib/schedule-document-progress";
import { tagTemplateId } from "../src/lib/tag-requirements";
import { tagWorkDocumentStepId } from "../src/lib/tag-work";

const now = "2026-12-01T10:00:00.000Z";
const docs = (offset: number, count: number) =>
  Array.from({ length: count }, (_, n) => ({
    id: `00000000-0000-4000-8000-${String(offset + n).padStart(12, "0")}`,
    title: `Document ${n + 1}`,
    required: true,
  }));
const l2 = docs(20, 7);
const l3 = docs(30, 1);
function response(id: string, approved: boolean): ChecksheetResponse {
  return {
    stepId: tagWorkDocumentStepId(id),
    answer: "Submitted report",
    evidenceId: `evidence-${id}`,
    ...(approved
      ? { review: { decision: "accepted", note: "", by: "reviewer", at: now } }
      : {}),
    updatedBy: "author",
    updatedAt: now,
  };
}
function sheet(
  level: Level,
  documents: typeof l2,
  responses: ChecksheetResponse[],
): ChecksheetInstance {
  return {
    id: `sheet-${level}`,
    assetId: "pump-a",
    level,
    templateId: tagTemplateId(level),
    templateName: `${level} commissioning`,
    templateRevision: "custom",
    configuredForTag: true,
    requirements: documents.map((item) => ({
      id: tagWorkDocumentStepId(item.id),
      requirement: item.title,
      evidenceRequired: true,
      required: true,
    })),
    responses,
    signatures: [],
    createdBy: "author",
    createdAt: now,
  };
}

test("Schedule uses the exact linked level and rolls up actual document counts for a primary-only link", () => {
  const state: Commissioning = {
    ...commissioning(),
    config: {
      levels: ["L2", "L3"],
      priorities: ["P1"],
      documentRequirements: { L2: l2, L3: l3 },
    },
    assets: [
      {
        id: "pump-a",
        name: "Pump A",
        equipmentType: "Pump",
        location: "Site",
        levels: ["L2", "L3", "L4"],
        programmeActivityId: "LEVEL-2",
        levelActivities: { L2: "LEVEL-2", L3: "LEVEL-3" },
      },
      {
        id: "pump-b",
        name: "Pump B",
        equipmentType: "Pump",
        location: "Site",
        levels: ["L2"],
        programmeActivityId: "GROUP",
      },
    ],
    schedule: ["LEVEL-2", "LEVEL-3", "GROUP", "OLD-TASK", "UNLINKED"].map(
      (key) => ({
        activityId: key,
        name: key,
        finish: "2026-12-05",
        progress: 10,
      }),
    ),
    workingSchedule: {
      sourceSha256: "managed",
      revision: 1,
      receipts: [],
      addedActivities: [],
      addedLinks: [],
      removedLinkIds: [],
      activityPatches: [
        { internalId: "GROUP", assetIds: ["pump-a", "pump-b"] },
      ],
    },
    checksheets: {
      templates: [],
      sheets: [
        sheet(
          "L2",
          l2,
          l2.slice(0, 4).map((doc, n) => response(doc.id, n < 2)),
        ),
        sheet("L3", l3, [response(l3[0].id, true)]),
      ],
      signatorySlots: [],
      worksToGo: [],
    },
  };
  const task: Task = {
    id: "older-task",
    title: "Older task using a retired activity reference",
    description: "",
    projectId: "p",
    companyId: "c",
    createdBy: "u",
    status: "pending",
    discipline: "Mechanical",
    location: "Site",
    source: "manual",
    version: 1,
    createdAt: now,
    updatedAt: now,
    cx: {
      kind: "tag",
      assetId: "pump-a",
      level: "L2",
      activityId: "OLD-TASK",
      result: "untested",
    },
  };
  const steps = buildActivityStepProgress(state, [task]);
  const documents = buildScheduleDocumentProgress(state, [task]);
  // The earlier fallback and Original projection use the stored step scope.
  assert.deepEqual(steps("managed:LEVEL-2").assetIds, ["pump-a"]);
  assert.equal(steps("managed:LEVEL-2").scope[0]?.level, undefined);
  assert.equal(steps("managed:OLD-TASK").scope[0]?.level, "L2");
  const l2progress = documents("managed:LEVEL-2");
  assert.equal(l2progress?.percent, 43);
  assert.equal(l2progress?.required, 7);
  assert.equal(l2progress?.submitted, 4);
  assert.equal(l2progress?.inReview, 2);
  assert.equal(l2progress?.approved, 2);
  assert.deepEqual(l2progress?.tag, { assetId: "pump-a", level: "L2" });
  assert.equal(documents("managed:LEVEL-3")?.percent, 100);
  const group = documents("managed:GROUP");
  assert.equal(group?.tagCount, 3);
  assert.equal(group?.required, 15);
  assert.equal(group?.approved, 3);
  assert.equal(group?.inReview, 2);
  assert.equal(group?.percent, 27);
  assert.equal(group?.tag, undefined);
  assert.equal(documents("managed:OLD-TASK"), undefined);
  assert.equal(documents("managed:UNLINKED"), undefined);
  const patch = state.workingSchedule!.activityPatches[0];
  const groupDocuments = () =>
    buildScheduleDocumentProgress(state, [task])("managed:GROUP");
  patch.assetIds = ["pump-a"];
  assert.equal(
    groupDocuments()?.required,
    8,
    "Replacing the working link removes pump B's saved primary mapping",
  );
  assert.equal(groupDocuments()?.percent, 50);
  patch.assetIds = [];
  assert.equal(
    groupDocuments(),
    undefined,
    "An empty replacement clears the saved primary link",
  );
  state.assets[1].levelActivities = { L2: "GROUP" };
  assert.equal(
    groupDocuments()?.required,
    7,
    "An independent L2 mapping survives a cleared primary link",
  );
  assert.equal(groupDocuments()?.percent, 0);
  assert(state.schedule.every((row) => row.progress === 10));
});
