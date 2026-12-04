import assert from "node:assert/strict";
import test from "node:test";
import {
  commissioning,
  type Asset,
  type Commissioning,
  type CommissioningTask,
} from "../src/lib/commissioning";
import {
  emptyChecksheetState,
  type ChecksheetInstance,
  type ChecksheetResponse,
} from "../src/lib/checksheets";
import { summarizeChecksheet } from "../src/lib/checksheet-summaries";
import {
  tagDocumentChecklistId,
  tagWorkDocumentStepId,
} from "../src/lib/tag-document-progress";
import { tagTemplateId } from "../src/lib/tag-requirements";
import type { Project, Task } from "../src/lib/domain";
import {
  dashboardDelivery,
  deliveryLabels,
  matchingDeliveryRecords,
  type DeliveryMetric,
} from "../src/lib/dashboard-delivery";
import {
  dashboardMilestones,
  daysToMilestone,
} from "../src/lib/dashboard-milestones";
import { scheduleRegister } from "../src/lib/schedule-register";
import { scopeData } from "../src/lib/permissions";
import { createDemoData } from "../src/lib/demo-data";
import {
  filterIssues,
  issueFiltersFromParams,
  issueViewHref,
  projectIssues,
} from "../src/lib/dashboard-issues";

const state = (): Commissioning => ({
  ...commissioning(),
  config: { levels: ["L2", "L3"] as Asset["levels"], priorities: [] },
});
const asset = (
  id: string,
  area: string,
  levels: Asset["levels"] = ["L2"],
): Asset => ({
  id,
  name: id,
  equipmentType: "Pump",
  location: "Plant",
  area,
  levels,
});
const project = (saved = state()): Project => ({
  id: "demo",
  name: "Demo",
  companyId: "C",
  location: "North",
  commissioning: saved,
});
function task(
  id: string,
  status: Task["status"],
  cx: Partial<CommissioningTask> = {},
): Task {
  return {
    id,
    title: id,
    createdAt: "2026-01-03T10:00:00Z",
    updatedAt: "2026-01-05T15:00:00Z",
    createdBy: "Person",
    version: 1,
    projectId: "demo",
    companyId: "C",
    source: "manual",
    status,
    description: "",
    discipline: "",
    location: "",
    cx: { kind: "tag", assetId: id, level: "L2", result: "untested", ...cx },
  };
}
test("the manager table reconciles each drilldown, counted approval and separate test result under asset filters", () => {
  const saved = state();
  saved.assets = [
    asset("A", "North", ["L2", "L3"]),
    asset("B", "North"),
    asset("C", "South"),
    asset("D", "North"),
    asset("NA", "North"),
    asset("NoLevels", "North", []),
  ];
  const tasks = [
    task("A", "completed", { result: "passed", tagReview: "issued" }),
    task("B", "pending"),
    task("C", "completed", { tagReview: "approved" }),
    task("NA", "not-applicable"),
    { ...task("D", "completed"), projectId: "other" },
  ];
  const north = dashboardDelivery(project(saved), tasks, { area: "North" });
  assert.equal(north.scopedAssets.length, 5);
  assert.deepEqual(
    north.withoutLevels.map((a) => a.id),
    ["NoLevels"],
  );
  assert.deepEqual(
    north.notApplicable.map((r) => r.asset.id),
    ["NA"],
  );
  assert.deepEqual(north.counts.get("L2"), {
    required: 3,
    unrecorded: 1,
    notStarted: 1,
    underway: 1,
    approved: 0,
    passed: 1,
  });
  assert.equal(north.counts.get("L3")?.unrecorded, 1);
  for (const [level, counts] of north.counts)
    for (const metric of Object.keys(deliveryLabels) as DeliveryMetric[])
      assert.equal(
        matchingDeliveryRecords(north.records, level, metric).length,
        counts[metric],
      );
  assert.deepEqual(
    matchingDeliveryRecords(north.records, "L2", "unrecorded").map(
      (r) => r.asset.id,
    ),
    ["D"],
  );
  assert.equal(
    dashboardDelivery(project(saved), tasks, { area: "South" }).counts.get("L2")
      ?.approved,
    1,
  );
  assert.equal(
    dashboardDelivery(project(saved), tasks, { area: "Missing" }).records
      .length,
    0,
  );
});

test("the assigned RACI revision governs sign-off and passing checks, even with a legacy approved task or unrelated sheet", () => {
  const saved = state();
  saved.assets = [asset("A", "North")];
  const sheet = {
    id: "sheet",
    assetId: "A",
    level: "L2" as const,
    total: 3,
    required: 3,
    notApplicable: 1,
    passed: 2,
    answered: 3,
    requiredAnswered: 3,
    activeSignatures: 0,
    latestOutcome: undefined,
  };
  saved.checksheets = {
    ...emptyChecksheetState(),
    summaries: [
      {
        ...sheet,
        raci: { sheetId: "sheet", started: true, approvedAt: undefined },
      },
      { ...sheet, id: "old", passed: 0, notApplicable: 0 },
    ],
  };
  const tags = [
    task("A", "completed", { result: "passed", tagReview: "approved" }),
  ];
  const before = dashboardDelivery(project(saved), tags).records[0];
  assert.equal(before.state, "underway");
  assert.equal(before.passed, true);
  assert.deepEqual(before.sheetIds, ["sheet"]);
  saved.checksheets.summaries![0].raci!.approvedAt = "2026-04-04T11:00:00Z";
  assert.equal(
    dashboardDelivery(project(saved), tags).records[0].state,
    "approved",
  );
});

const sheetDate = "2026-04-04T11:00:00Z";

function reviewResponse(
  stepId: string,
  decision?: "accepted" | "returned",
  result: ChecksheetResponse["result"] = "passed",
): ChecksheetResponse {
  return {
    stepId,
    answer: "Recorded answer",
    result,
    updatedBy: "Person",
    updatedAt: sheetDate,
    ...(decision && {
      review: { decision, by: "Verifier", at: sheetDate, note: "" },
    }),
  };
}

function checksheet(
  overrides: Partial<ChecksheetInstance>,
): ChecksheetInstance {
  return {
    id: "test-sheet",
    assetId: "A",
    level: "L2",
    templateId: tagTemplateId("L2"),
    templateName: "Test checklist",
    templateRevision: "1",
    configuredForTag: true,
    requirements: [],
    responses: [],
    signatures: [],
    createdBy: "Person",
    createdAt: sheetDate,
    ...overrides,
  };
}

test("checklist progress combines equally weighted required reviews, custom items and configured documents under the same level and asset filters", () => {
  const saved = state();
  saved.config.levels.push("L6");
  saved.assets = [
    { ...asset("A", "North", ["L2", "L6"]), phase: "FR1" },
    { ...asset("B", "South"), phase: "FR2" },
    { ...asset("NA", "North"), phase: "FR1" },
  ];
  const documents = Array.from({ length: 6 }, (_, index) => ({
    id: `00000000-0000-4000-8000-00000000000${index}`,
    title: `Document ${index}`,
    required: index !== 3,
    phase: index === 4 ? "FR2" : "FR1",
  }));
  saved.config.documentRequirements = { L2: documents };
  const documentSteps = documents.map(({ id, title, required }) => ({
    id: tagWorkDocumentStepId(id),
    requirement: title,
    required,
    evidenceRequired: true,
  }));
  const firstSheet = checksheet({
    requirements: [
      {
        id: "accepted",
        requirement: "Accepted test",
        required: true,
        verifierId: "Verifier",
      },
      {
        id: "pending",
        requirement: "Submitted custom check",
        required: true,
        customTagAddon: true,
        verifierId: "Verifier",
      },
      { id: "passed", requirement: "Test pass without review", required: true },
      {
        id: "returned",
        requirement: "Returned test",
        required: true,
        verifierId: "Verifier",
      },
      {
        id: "optional",
        requirement: "Optional test",
        required: false,
        verifierId: "Verifier",
      },
      {
        id: "waived",
        requirement: "Accepted waiver",
        required: true,
        verifierId: "Verifier",
      },
      ...documentSteps,
    ],
    responses: [
      reviewResponse("accepted", "accepted"),
      reviewResponse("pending"),
      reviewResponse("passed"),
      reviewResponse("returned", "returned"),
      reviewResponse("optional", "accepted"),
      reviewResponse("waived", "accepted", "not-applicable"),
      { ...reviewResponse(documentSteps[0].id), evidenceId: "evidence" },
      { ...reviewResponse(documentSteps[1].id), evidenceId: "evidence" },
      {
        ...reviewResponse(documentSteps[3].id, "accepted"),
        evidenceId: "evidence",
      },
      reviewResponse(documentSteps[5].id, "accepted", "not-applicable"),
    ],
  });
  const dedicatedSheet = checksheet({
    id: "documents",
    templateId: tagDocumentChecklistId("L2"),
    documentEvidence: true,
    requirements: [documentSteps[0]],
    responses: [
      {
        ...reviewResponse(documentSteps[0].id, "accepted"),
        evidenceId: "evidence",
      },
    ],
  });
  const southRaciSheet = checksheet({
    id: "south-raci",
    assetId: "B",
    templateId: "equipment-raci:L2",
    raciAssignment: { mode: "custom", equipmentType: "Pump" },
    requirements: [
      {
        id: "raci-step",
        requirement: "Reviewed RACI check",
        required: true,
        assigneeId: "Person",
        verifierId: "Verifier",
      },
    ],
    responses: [reviewResponse("raci-step", "accepted")],
  });
  saved.checksheets = {
    ...emptyChecksheetState(),
    sheets: [firstSheet, dedicatedSheet, southRaciSheet],
  };
  const tasks = [
    task("A", "completed", { tagReview: "approved" }),
    task("NA", "not-applicable"),
  ];
  const totals = (source: Commissioning, area: string) =>
    dashboardDelivery(project(source), tasks, { area }).checklistProgress;
  assert.deepEqual(totals(saved, "North").get("L2"), {
    required: 7,
    approved: 2,
    inReview: 2,
    percent: 43,
  });
  assert.deepEqual(totals(saved, "South").get("L2"), {
    required: 2,
    approved: 1,
    inReview: 0,
    percent: 50,
  });
  assert.deepEqual(
    dashboardDelivery(project(saved), tasks).checklistProgress.get("L2"),
    { required: 9, approved: 3, inReview: 2, percent: 45 },
  );
  assert.deepEqual(totals(saved, "North").get("L6"), {
    required: 0,
    approved: 0,
    inReview: 0,
    percent: null,
  });
  assert.deepEqual(
    totals(
      {
        ...saved,
        checksheets: {
          ...emptyChecksheetState(),
          summaries: saved.checksheets.sheets.map(summarizeChecksheet),
        },
      },
      "North",
    ),
    totals(saved, "North"),
  );
});

test("checklist progress rounds up once and keeps a submitted N/A in review until accepted", () => {
  const saved = state();
  saved.assets = [asset("A", "North")];
  const sheet = checksheet({
    requirements: Array.from({ length: 100 }, (_, index) => ({
      id: `check-${index}`,
      requirement: `Check ${index}`,
      required: true,
      verifierId: "Verifier",
    })),
  });
  sheet.responses = [
    ...sheet.requirements
      .slice(0, 99)
      .map(({ id }) => reviewResponse(id, "accepted")),
    reviewResponse("check-99", undefined, "not-applicable"),
  ];
  saved.checksheets = { ...emptyChecksheetState(), sheets: [sheet] };
  const progress = () =>
    dashboardDelivery(project(saved), []).checklistProgress.get("L2");
  assert.deepEqual(progress(), {
    required: 100,
    approved: 99,
    inReview: 1,
    percent: 100,
  });
  sheet.responses[99] = reviewResponse(
    "check-99",
    "accepted",
    "not-applicable",
  );
  assert.deepEqual(progress(), {
    required: 99,
    approved: 99,
    inReview: 0,
    percent: 100,
  });
});

test("overall tag progress weights the required items across levels before rounding, scoped to the supplier", () => {
  const saved = state();
  saved.assets = [
    { ...asset("A", "North", ["L2", "L3"]), vendor: "Mercury" },
    { ...asset("B", "South", ["L3"]), vendor: "Other supplier" },
  ];
  const requirements = Array.from({ length: 4 }, (_, i) => ({
    id: String(i),
    requirement: "Inspection " + i,
    required: true,
    verifierId: "Verifier",
  }));
  saved.checksheets = {
    ...emptyChecksheetState(),
    sheets: [
      checksheet({
        id: "one",
        requirements: requirements.slice(0, 1),
        responses: [reviewResponse("0", "accepted")],
      }),
      checksheet({
        id: "four",
        level: "L3",
        requirements,
        responses: [reviewResponse("1")],
      }),
      checksheet({
        id: "other",
        assetId: "B",
        level: "L3",
        requirements,
        responses: [],
      }),
    ],
  };
  const totals = (vendor?: string) =>
    dashboardDelivery(project(saved), [], vendor ? { vendor } : {})
      .overallChecklist;
  assert.deepEqual(totals("Mercury"), {
    required: 5,
    approved: 1,
    inReview: 1,
    percent: 30,
  });
  assert.equal(totals().percent, 17);
  assert.equal(totals("Other supplier").percent, 0);
  assert.equal(totals("Unknown").percent, null);
});

test("equipment spans and pinned milestones use separate explicit bindings and never guess from text or stale references", () => {
  const saved = state();
  saved.assets = [
    { ...asset("one", ""), levelActivities: { L2: "A", L3: "unneeded" } },
    { ...asset("two", ""), levelActivities: { L2: "B" } },
    asset("ignored", "", []),
  ];
  saved.schedule = [
    {
      activityId: "A",
      name: "Start",
      start: "2026-04-01",
      finish: "2026-04-05",
    },
    {
      activityId: "B",
      name: "Finish",
      start: "2026-04-03",
      finish: "2026-04-11",
    },
    {
      activityId: "unneeded",
      name: "L3 guaranteed? no",
      start: "2025-01-01",
      finish: "2030-01-01",
    },
    { activityId: "GATE", name: "Project gate", finish: "2026-04-13" },
  ];
  const index = scheduleRegister(saved);
  const span = dashboardMilestones(index, saved.assets, undefined, "p", true);
  assert.deepEqual(
    [span.L2?.start?.date, span.L2?.finish?.date],
    ["2026-04-01", "2026-04-11"],
  );
  assert.equal(
    span.L2?.finish?.activity?.href,
    "/schedule?projectId=p&focus=managed%3AB",
  );
  assert.equal(span.L3, undefined);
  const pins = dashboardMilestones(
    index,
    saved.assets,
    { L2: { finish: "managed:GATE" }, L3: { start: "source:old:stale" } },
    "p",
    false,
  );
  assert.deepEqual(pins.L2?.finish, { basis: "milestone", date: "2026-04-13" });
  assert.deepEqual(pins.L3?.start, {
    basis: "milestone",
    missingActivity: true,
  });
  assert.equal(daysToMilestone("2026-03-29", "2026-03-28"), "In 1d");
  assert.equal(daysToMilestone("2026-04-11", "2026-04-11"), "Today");
  assert.equal(daysToMilestone("2026-04-01", "2026-04-11"), "10d ago");
});

test("dashboard-only and worker bootstrap projections withhold the activity identifiers in milestone settings", () => {
  const data = createDemoData(new Date("2026-12-01T10:00:00Z"));
  const base = data.users.find((u) => u.role === "admin")!;
  const p = data.projects[0];
  p.commissioning!.config.levelMilestones = {
    L3: { start: "source:private:activity" },
  };
  assert.equal(
    scopeData(base, data).projects.find((x) => x.id === p.id)?.commissioning
      ?.config.levelMilestones?.L3?.start,
    "source:private:activity",
  );
  const dashboardOnly = {
    ...base,
    role: "manager" as const,
    modules: ["dashboard" as const],
  };
  assert.equal(
    scopeData(dashboardOnly, data).projects.find((x) => x.id === p.id)
      ?.commissioning?.config.levelMilestones,
    undefined,
  );
  assert.equal(
    scopeData({ ...base, role: "worker" }, data).projects.find(
      (x) => x.id === p.id,
    )?.commissioning?.config.levelMilestones,
    undefined,
  );
});

test("Issues KPI links preserve the records included in the average and the saved assignee breakdown", () => {
  const user = {
    id: "User",
    name: "Saved owner",
    email: "sample@example.invalid",
    role: "manager" as const,
    companyId: "C",
  };
  const rows = projectIssues(
    [
      {
        ...task("assigned", "pending", { kind: "issue" }),
        assignedTo: user.id,
      },
      {
        ...task("future", "in-progress", { kind: "issue" }),
        createdAt: "2027-01-01T09:00:00Z",
      },
      { ...task("closed", "completed", { kind: "issue" }) },
    ],
    [],
    "demo",
    "2026-12-01",
    [user],
  );
  const url = new URL(
    issueViewHref("demo", { status: "open", datedOpen: "yes" }),
    "http://localhost",
  );
  assert.deepEqual(
    filterIssues(rows, issueFiltersFromParams(url.searchParams)).map(
      (r) => r.task.id,
    ),
    ["assigned"],
  );
  assert.equal(
    filterIssues(rows, { owner: "Saved owner" })[0].task.id,
    "assigned",
  );
});
