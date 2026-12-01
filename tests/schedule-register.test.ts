import assert from "node:assert/strict";
import test from "node:test";
import { commissioning } from "../src/lib/commissioning";
import {
  indexSourceProgramme,
  matchingScheduleActivities,
  querySourceProgrammeIndex,
  scheduleAttention,
} from "../src/lib/programme-source";
import { projectProgressPopulation } from "../src/lib/project-progress";
import {
  scheduleRegister,
  scheduleL3Counts,
} from "../src/lib/schedule-register";
import { mergeRegister } from "../src/lib/commissioning-import";
import {
  areaFromOption,
  readScheduleArea,
  scheduleAreaOption,
  scheduleAreaQuery,
} from "../src/lib/schedule-area";

test("named areas, missing mappings and all areas round-trip without changing historic area URLs", () => {
  const areas = [
    undefined,
    null,
    "__missing__",
    "=__missing__",
    "==北 / A",
    "Hall",
  ];
  assert.equal(new Set(areas.map(scheduleAreaOption)).size, areas.length);
  for (const area of areas) {
    assert.equal(areaFromOption(scheduleAreaOption(area)), area);
    const filter = scheduleAreaQuery(area);
    assert.equal(readScheduleArea(filter.area, filter.areaMatch), area);
  }
  assert.equal(readScheduleArea("__missing__"), null);
  assert.equal(readScheduleArea("=__missing__"), "=__missing__");
  assert.deepEqual(scheduleAreaQuery("Hall"), { area: "Hall" });
});

const sha = "b".repeat(64);
const source = indexSourceProgramme({
  format: "p6-xer-v1",
  source: {
    fileName: "fixture.xer",
    sha256: sha,
    header: "",
    encoding: "utf-8",
  },
  tables: {
    TASK: {
      fields: [
        "task_id",
        "task_code",
        "task_name",
        "status_code",
        "act_end_date",
      ],
      rows: [
        ["p6-1", "SHARED", "Original activity", "TK_Complete", "2025-01-01"],
      ],
      lines: [12],
    },
  },
});
test("P6 working, mixed and original projections preserve record identities and exact filter counts", () => {
  const state = commissioning();
  state.sourceProgrammeSummary = source.summary;
  assert.deepEqual(
    scheduleRegister(state, source).activities.map((a) => a.activityId),
    ["SHARED"],
  );
  state.schedule = [
    {
      activityId: "SHARED",
      name: "Different activity",
      finish: "2025-02-01",
      progress: 20,
      worksheet: { sheet: "Register", row: 2, l3SignedOff: "no" },
    },
    {
      activityId: "FT2",
      name: "Working addition",
      finish: "2025-02-03",
      worksheet: { sheet: "Register", row: 3, l3SignedOff: "yes" },
    },
  ];
  state.workingSchedule = {
    sourceSha256: sha,
    revision: 1,
    activityPatches: [],
    addedActivities: [
      {
        internalId: "new-2",
        activityId: "FT2",
        name: "Working addition",
        assetId: "AS1",
        taskId: "T2",
        finish: "2025-02-03",
        createdBy: "A",
        createdAt: "2025-01-01T00:00:00.000Z",
      },
    ],
    addedLinks: [],
    removedLinkIds: [],
    receipts: [],
  };
  state.assets = [
    {
      id: "AS1",
      name: "Equipment",
      equipmentType: "Unit",
      levels: [],
      location: "",
      area: "Hall",
    },
    {
      id: "AS2",
      name: "Unresolved",
      equipmentType: "Unit",
      levels: [],
      location: "",
      area: "Other",
      programmeActivityId: "SHARED",
    },
  ];
  const index = scheduleRegister(state, source);
  assert.deepEqual(
    index.activities.map((a) => a.internalId),
    ["p6-1", "new-2", "managed:SHARED"],
  );
  assert.deepEqual(scheduleL3Counts(index.activities), {
    yes: 1,
    no: 1,
    unknown: 1,
  });
  assert.deepEqual(
    matchingScheduleActivities(index, { area: "Hall" }).map(
      (x) => x.internalId,
    ),
    ["new-2"],
  );
  assert.equal(matchingScheduleActivities(index, { area: "Other" }).length, 0);
  assert.equal(
    matchingScheduleActivities(index, { area: "__missing__" }).length,
    2,
  );
  assert.deepEqual(
    matchingScheduleActivities(index, {
      l3: "no",
      attention: "late",
      asOf: "2025-02-02",
    }).map((x) => x.internalId),
    ["managed:SHARED"],
  );
  assert.equal(
    querySourceProgrammeIndex(index, { attention: "completed" }).total,
    1,
  );
  const original = scheduleRegister(state, source, "source");
  assert.deepEqual(
    original.activities.map((a) => a.internalId),
    ["p6-1"],
  );
  assert.equal(
    matchingScheduleActivities(original, { area: "Other" }).length,
    0,
  );
  assert.equal(original.resolveReference("SHARED"), undefined);
  assert.equal(index.resolveReference("SHARED"), undefined);
  assert.equal(index.resolveReference("managed:SHARED"), "managed:SHARED");
  assert.equal(original.resolveReference("managed:SHARED"), undefined);
  assert.equal(original.resolveReference("source:" + sha + ":p6-1"), "p6-1");
  assert.equal(source.activities.length, 1);
});

test("100% physical progress alone does not close an active P6 activity", () => {
  const indexed = indexSourceProgramme({
    format: "p6-xer-v1",
    source: {
      fileName: "progress.xer",
      sha256: sha,
      header: "",
      encoding: "utf-8",
    },
    tables: {
      TASK: {
        fields: [
          "task_id",
          "task_code",
          "task_name",
          "status_code",
          "early_end_date",
          "phys_complete_pct",
          "act_end_date",
        ],
        rows: [
          [
            "A",
            "P1",
            "Physical work complete",
            "TK_Active",
            "2026-01-15",
            "100",
            "",
          ],
          [
            "B",
            "P2",
            "Recorded complete",
            "TK_Complete",
            "2026-01-15",
            "80",
            "",
          ],
          [
            "C",
            "P3",
            "Actual recorded",
            "TK_Active",
            "2026-01-15",
            "",
            "2026-01-14",
          ],
        ],
        lines: [4, 5, 6],
      },
    },
  });
  const state = commissioning();
  const index = scheduleRegister(state, indexed);
  assert.deepEqual(
    index.activities.map((r) => scheduleAttention(r, "2026-01-16")),
    ["late", "completed", "completed"],
  );
  assert.deepEqual(
    projectProgressPopulation(state, indexed).rows.map((r) => r.completed),
    [false, true, true],
  );
});

test("Saved workbook dates, sign-off states and IDs survive repeat import; matching precedes paging", () => {
  const state = commissioning();
  const schedule = Array.from({ length: 61 }, (_, i) => ({
    activityId: i === 0 ? "A2" : "Activity-" + i,
    name: "Item " + i,
    finish: "2026-10-10",
    progress: i === 1 ? 100 : 0,
    worksheet: {
      row: i + 2,
      sheet: "Programme",
      l3SignedOff: i < 50 ? ("no" as const) : ("yes" as const),
    },
  }));
  const result = mergeRegister(state, { schedule, assets: [] });
  assert.deepEqual(result.errors, []);
  state.schedule = result.schedule;
  assert.equal(state.schedule[0].baselineFinish, undefined);
  assert.equal(state.schedule[1].actualFinish, undefined);
  assert.equal(
    mergeRegister(state, { schedule, assets: [] }).changes.length,
    0,
  );
  const index = scheduleRegister(state);
  assert.equal(
    querySourceProgrammeIndex(index, { page: 1 }).activities.length,
    11,
  );
  assert.equal(querySourceProgrammeIndex(index, { l3: "no" }).total, 50);
  assert.equal(querySourceProgrammeIndex(index, { l3: "unknown" }).total, 0);
  assert.equal(
    matchingScheduleActivities(index, { attention: "late", asOf: "2026-10-11" })
      .length,
    60,
  );
  assert.equal(
    matchingScheduleActivities(index, { attention: "completed" }).length,
    1,
  );
});

test("a stale mirror that collides with another source identity never consumes an independent managed activity", () => {
  const state = commissioning();
  state.sourceProgrammeSummary = source.summary;
  state.schedule = [{ activityId: "LEGACY", name: "Legacy independent" }];
  state.workingSchedule = {
    sourceSha256: sha,
    revision: 1,
    activityPatches: [],
    addedActivities: [
      {
        internalId: "p6-1",
        activityId: "LEGACY",
        name: "Legacy independent",
        assetId: "A",
        taskId: "T",
        finish: "2025-03-03",
        createdBy: "U",
        createdAt: "2025-01-01T00:00:00.000Z",
      },
    ],
    addedLinks: [],
    removedLinkIds: [],
    receipts: [],
  };
  assert.deepEqual(
    scheduleRegister(state, source).activities.map((r) => r.activityId),
    ["SHARED", "LEGACY"],
  );
  state.workingSchedule.sourceSha256 = "d".repeat(64);
  assert.throws(
    () => scheduleRegister(state, source),
    /source schedule changed/,
  );
  assert.deepEqual(
    scheduleRegister(state, source, "source").activities.map(
      (row) => row.internalId,
    ),
    ["p6-1"],
  );
});
