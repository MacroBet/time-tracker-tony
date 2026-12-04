import assert from "node:assert/strict";
import test from "node:test";
import { commissioning } from "../src/lib/commissioning";
import { programmeBreakdown } from "../src/lib/programme-breakdown";
import { indexSourceProgramme } from "../src/lib/programme-source";
import { scheduleRegister } from "../src/lib/schedule-register";

const sha = "b".repeat(64),
  asOf = "2026-12-04";
function mixed() {
  const state = commissioning();
  state.config.levels = ["L2A", "L5"];
  state.config.levelMilestones = {
    L2A: { start: "source:" + sha + ":1", finish: "source:" + sha + ":1" },
    L5: { start: "managed:ROW", finish: "missing" },
  };
  state.schedule = [
    {
      activityId: "ROW",
      name: "Managed row",
      worksheet: { sheet: "Sheet", row: 2, phase: "Electrical" },
      start: "2026-12-03",
      finish: "2026-12-04",
      baselineStart: "2026-12-01",
      progress: 30,
    },
    { activityId: "NO-PHASE", name: "Unclassified managed row" },
  ];
  const source = indexSourceProgramme({
    format: "p6-xer-v1",
    source: {
      fileName: "test.xer",
      encoding: "utf-8",
      header: "",
      sha256: sha,
    },
    tables: {
      PROJWBS: {
        fields: ["wbs_id", "parent_wbs_id", "wbs_short_name"],
        rows: [
          ["root", "", "Campus"],
          ["a", "root", "Electrical"],
        ],
        lines: [1, 2],
      },
      TASK: {
        fields: [
          "task_id",
          "task_code",
          "task_name",
          "wbs_id",
          "task_type",
          "status_code",
          "target_start_date",
          "target_end_date",
          "early_start_date",
          "early_end_date",
          "act_start_date",
          "act_end_date",
          "phys_complete_pct",
        ],
        rows: [
          [
            "1",
            "ROW",
            "Approval to energise",
            "a",
            "TT_FinMile",
            "TK_NotStart",
            "2026-12-01",
            "2026-12-02",
            "2026-12-03",
            "2026-12-07",
            "",
            "",
            "100",
          ],
          [
            "2",
            "CLOSED",
            "Inspection complete",
            "a",
            "TT_Task",
            "TK_Complete",
            "2026-12-01",
            "2026-12-04",
            "2026-12-01",
            "2026-12-04",
            "2026-12-01",
            "2026-12-02",
            "100",
          ],
          [
            "3",
            "START",
            "Mobilise",
            "root",
            "TT_Mile",
            "TK_Active",
            "2026-12-01",
            "2027-01-01",
            "2026-12-01",
            "2027-01-01",
            "2026-11-30",
            "",
            "25",
          ],
          [
            "4",
            "UNK",
            "Unknown status",
            "",
            "TT_FinMile",
            "",
            "",
            "2026-11-30",
            "",
            "2026-12-01",
            "",
            "",
            "",
          ],
          [
            "5",
            "OPEN",
            "Late handover",
            "root",
            "TT_FinMile",
            "TK_NotStart",
            "",
            "2026-11-30",
            "",
            "2026-12-01",
            "",
            "",
            "0",
          ],
        ],
        lines: [11, 12, 13, 14, 15],
      },
    },
  });
  const index = scheduleRegister(state, source);
  return { state, index };
}

test("WBS and managed phases stay separate, include every working row and retain exact drilldown identities", () => {
  const { state, index } = mixed();
  const summary = programmeBreakdown(
    "my project",
    index,
    state,
    { section: "packages", page: 0 },
    asOf,
  );
  assert.equal(summary.kind, "packages");
  assert.equal(summary.activities, 7);
  assert.equal(summary.unassigned, 2);
  assert.deepEqual(
    summary.groups.map((row) => [row.id, row.completed, row.total]),
    [
      ["wbs:root", 0, 2],
      ["wbs:a", 1, 2],
      ["phase:Electrical", 0, 1],
      ["unassigned", 0, 2],
    ],
  );
  const group = programmeBreakdown(
    "my project",
    index,
    state,
    { section: "packages", group: "wbs:a", page: 0 },
    asOf,
  );
  assert.equal(group.kind, "activities");
  assert.deepEqual(
    group.rows.map((row) => row.status),
    ["Open", "Complete"],
  );
  assert.equal(
    new URL(group.rows[0].href, "http://local").searchParams.get("focus"),
    "source:" + sha + ":1",
  );
  const phase = programmeBreakdown(
    "p",
    index,
    state,
    { section: "packages", group: "phase:Electrical", page: 0 },
    asOf,
  );
  assert.equal(phase.kind, "activities");
  assert.equal(
    new URL(phase.rows[0].href, "http://local").searchParams.get("focus"),
    "managed:ROW",
  );
});

test("alerts compare the correct edge, merge duplicate pins and expose missing dates and links", () => {
  const { state, index } = mixed();
  const report = programmeBreakdown(
    "p",
    index,
    state,
    { section: "milestones", page: 0 },
    asOf,
  );
  assert.equal(report.kind, "milestones");
  assert.equal(report.milestones, 7);
  assert.equal(report.alerts, 3);
  const finish = report.rows.find(
    (row) => row.name === "Approval to energise" && row.edge === "finish",
  )!;
  assert.equal(finish.status, "Forecast later");
  assert.equal(finish.difference, 5);
  assert.match(finish.origin, /P6 milestone · L2A/);
  const start = report.rows.find(
    (row) => row.name === "Approval to energise" && row.edge === "start",
  )!;
  assert.equal(start.status, "Overdue");
  assert.equal(start.planned, "2026-12-01");
  assert.equal(start.difference, 2);
  const actual = report.rows.find((row) => row.name === "Mobilise")!;
  assert.equal(actual.edge, "start");
  assert.equal(actual.dateBasis, "Actual");
  assert.equal(actual.difference, -1);
  const historical = report.rows.find((row) => row.name === "Managed row")!;
  assert.equal(historical.status, "Actual date missing");
  assert.equal(historical.date, undefined);
  assert.equal(historical.difference, undefined);
  assert.equal(
    report.rows.find((row) => row.name === "Unknown status")?.alert,
    false,
  );
  assert.equal(report.missingLinks, 1);
  assert.equal(
    report.rows.find((row) => row.status === "Link missing")?.href,
    undefined,
  );
  const only = programmeBreakdown(
    "p",
    index,
    state,
    { section: "milestones", page: 0, alertsOnly: true },
    asOf,
  );
  assert.equal(only.kind, "milestones");
  assert.equal(only.total, 3);
  assert.ok(only.rows.every((row) => row.alert));
});

test("group and record pagination follow complete counts and preserve a legitimate empty programme", () => {
  const state = commissioning();
  const empty = programmeBreakdown(
    "p",
    scheduleRegister(state),
    state,
    { section: "packages", page: 100 },
    asOf,
  );
  assert.equal(empty.kind, "packages");
  assert.equal(empty.groups.length, 0);
  assert.equal(empty.page, 0);
  state.schedule = Array.from({ length: 45 }, (_, i) => ({
    activityId: "A" + i,
    name: "Activity " + i,
    progress: i < 5 ? 100 : 10,
    worksheet: { sheet: "Phase", row: 2 + i, phase: "Testing" },
  }));
  const group = programmeBreakdown(
    "p",
    scheduleRegister(state),
    state,
    { section: "packages", group: "phase:Testing", page: 99 },
    asOf,
  );
  assert.equal(group.kind, "activities");
  assert.equal(group.group?.completed, 5);
  assert.equal(group.total, 45);
  assert.equal(group.pages, 3);
  assert.equal(group.rows.length, 5);
  assert.equal(group.rows[0].code, "A40");
});
