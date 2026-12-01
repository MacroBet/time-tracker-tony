import assert from "node:assert/strict";
import test from "node:test";
import {
  commissioning,
  type Asset,
  type CommissioningTask,
} from "../src/lib/commissioning";
import { emptyChecksheetState } from "../src/lib/checksheets";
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

const state = () => ({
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
