import test from "node:test";
import assert from "node:assert/strict";
import { commissioning, type ScheduleActivity } from "../src/lib/commissioning";
import {
  indexSourceProgramme,
  matchingScheduleActivities,
} from "../src/lib/programme-source";
import { scheduleRegister } from "../src/lib/schedule-register";
import { scheduleImpactReport } from "../src/lib/schedule-impact";

function activity(id: string, date: string, pred?: string): ScheduleActivity {
  return {
    activityId: id,
    name: id,
    start: date,
    finish: date,
    durationDays: 1,
    ...(pred ? { predecessors: [{ activityId: pred, lagDays: 0 }] } : {}),
  };
}
function fixture() {
  const state = commissioning();
  state.schedule = [
    activity("Delivery", "2026-12-04"),
    activity("Install", "2026-12-07", "Delivery"),
    activity("Test", "2026-12-08", "Install"),
    activity("Permit", "2026-12-09"),
  ];
  state.assets = [
    {
      id: "ahu",
      name: "AHU-01",
      location: "",
      equipmentType: "Air handler",
      levels: [],
      deliveryActivityId: "Delivery",
    },
  ];
  state.config.levelMilestones = {
    L2A: { start: "Delivery" },
    L5: { finish: "Test" },
  };
  return state;
}
const preview = (state: ReturnType<typeof fixture>, days = 2) =>
  scheduleImpactReport(scheduleRegister(state), state, [], {
    asset: "ahu",
    page: 0,
    days,
  }).scenario!;

test("a delivery delayed over a weekend consumes slack, changes the driving path and moves the pinned finish only", () => {
  const state = fixture(),
    before = structuredClone(state);
  const result = preview(state);
  assert.equal(result.kind, "forecast");
  assert.deepEqual(result.finish, {
    before: "2026-12-09",
    after: "2026-12-10",
    delay: 1,
  });
  assert.deepEqual(result.critical, { before: 1, after: 3 });
  assert.equal(result.changed, 3);
  assert.equal(result.milestones, 1);
  assert.deepEqual(
    result.rows.map((row) => [
      row.code,
      row.after,
      row.criticalBefore,
      row.criticalAfter,
    ]),
    [
      ["Delivery", "2026-12-08", false, true],
      ["Install", "2026-12-09", false, true],
      ["Test", "2026-12-10", false, true],
      ["Permit", "2026-12-09", true, false],
    ],
  );
  assert.deepEqual(state, before);
});

test("saved gaps and lag absorb a delay, tied finishing paths are retained", () => {
  const state = fixture();
  state.schedule[1] = {
    ...activity("Install", "2026-12-09", "Delivery"),
    predecessors: [{ activityId: "Delivery", lagDays: 1 }],
  };
  state.schedule[2] = activity("Test", "2026-12-10", "Install");
  state.schedule[3] = activity("Permit", "2026-12-10");
  const result = preview(state, 1);
  assert.equal(result.finish?.delay, 0);
  assert.equal(result.changed, 1);
  assert.equal(
    result.rows.find((row) => row.code === "Delivery")?.criticalAfter,
    true,
  );
  assert.equal(result.milestones, 0);
});

test("unknown project dates retain local effects without a project finish; fixed actuals never move", () => {
  const state = fixture();
  state.schedule.push({ activityId: "TBD", name: "Undated" });
  assert.equal(preview(state).finish, undefined);
  assert.equal(preview(state).changed, 3);
  state.schedule[2].actualFinish = state.schedule[2].finish;
  assert.equal(preview(state).kind, "links");
  delete state.schedule[2].actualFinish;
  state.schedule[1].progress = 10;
  assert.equal(preview(state).kind, "links");
  state.schedule[1].progress = 0;
  state.schedule[0].predecessors = [{ activityId: "MISSING", lagDays: 0 }];
  assert.match(preview(state).note, /missing from the working schedule/);
  state.schedule[0] = {
    activityId: "Delivery",
    name: "Long legacy row",
    start: "1900-01-01",
    finish: "2026-12-04",
  };
  assert.equal(preview(state).kind, "links");
});

test("wrong, ambiguous and replaced equipment links never select a similarly named activity", () => {
  const state = fixture();
  const query = { days: 2, page: 0 };
  function report(asset: string, focus?: string) {
    return scheduleImpactReport(scheduleRegister(state), state, [], {
      ...query,
      asset,
      focus,
    });
  }
  assert.equal(report("unknown").matching, 0);
  assert.equal(report("ahu", "managed:Permit").scenario, null);
  state.assets[0].programmeActivityId = "Install";
  assert.equal(report("ahu").scenario, null);
  state.workingSchedule = {
    revision: 1,
    sourceSha256: "managed",
    addedActivities: [],
    removedLinkIds: [],
    addedLinks: [],
    receipts: [],
    activityPatches: [{ internalId: "Install", assetIds: [] }],
  };
  assert.equal(report("ahu").selected?.code, "Delivery");
  state.assets[0].levelActivities = { L3: "Install" };
  assert.equal(report("ahu").matching, 2);
});

test("scenario equipment resolves a single exact name or client ID and requires a human choice on collisions", () => {
  const state = fixture();
  state.assets[0].clientAssetId = "CPH-042";
  const lookup = (asset: string) =>
    scheduleImpactReport(scheduleRegister(state), state, [], {
      asset,
      days: 2,
      page: 0,
    });
  for (const alias of ["  aHu-01 ", " cPh-042 "]) {
    assert.deepEqual(lookup(alias).equipment, {
      status: "resolved",
      id: "ahu",
    });
    assert.equal(lookup(alias).scenario?.changed, 3);
  }
  assert.equal(lookup("CPH").equipment.status, "missing");
  state.assets.push({
    ...state.assets[0],
    id: "secondary",
    clientAssetId: " AHU-01 ",
  });
  assert.deepEqual(lookup("ahu-01").equipment, {
    status: "ambiguous",
    ids: ["ahu", "secondary"],
  });
  assert.equal(lookup("ahu-01").scenario, null);
  assert.equal(lookup("ahu-01").matching, 0);
  state.assets[1].name = "ahu";
  assert.deepEqual(lookup("ahu").equipment, { status: "resolved", id: "ahu" });
});

test("P6 traces the working successor network and preserves saved dates and milestone evidence", () => {
  const state = commissioning(),
    sha = "a".repeat(64);
  const source = indexSourceProgramme({
    format: "p6-xer-v1",
    source: {
      fileName: "synthetic.xer",
      sha256: sha,
      encoding: "utf-8",
      header: "",
    },
    tables: {
      TASK: {
        fields: [
          "task_id",
          "task_code",
          "task_name",
          "task_type",
          "early_start_date",
          "early_end_date",
        ],
        rows: [
          [
            "01",
            "DEL",
            "Air handler delivery",
            "TT_Task",
            "2026-12-04",
            "2026-12-04",
          ],
          ["02", "ACC", "Acceptance", "TT_FinMile", "2026-12-07", "2026-12-07"],
        ],
        lines: [1, 2],
      },
      TASKPRED: {
        fields: ["pred_task_id", "task_id", "pred_type", "lag_hr_cnt"],
        rows: [["01", "02", "PR_SS", "-2"]],
        lines: [3],
      },
    },
  });
  state.sourceProgrammeSummary = source.summary;
  const result = scheduleImpactReport(
    scheduleRegister(state, source),
    state,
    [],
    { focus: "source:" + sha + ":01", days: 2, page: 0 },
  ).scenario!;
  assert.equal(result.kind, "links");
  assert.equal(result.finish, undefined);
  assert.deepEqual(
    result.rows.map((row) => row.code),
    ["DEL", "ACC"],
  );
  assert.equal(result.milestones, 1);
  assert.ok(result.rows.every((row) => row.after === undefined));
});

test("two-week lookahead includes overlapping open work and both boundaries across the full register", () => {
  const state = commissioning();
  state.schedule = [
    { ...activity("Across", "2026-12-02"), finish: "2026-12-30" },
    activity("First", "2026-12-04"),
    activity("Last", "2026-12-17"),
    activity("Past", "2026-12-03"),
    activity("Later", "2026-12-18"),
    { ...activity("Done", "2026-12-08"), progress: 100 },
    { activityId: "Deadline", name: "Finish only", finish: "2026-12-08" },
  ];
  assert.deepEqual(
    matchingScheduleActivities(scheduleRegister(state), {
      lookaheadFrom: "2026-12-04",
    }).map((row) => row.activityId),
    ["Across", "First", "Last"],
  );
});
