import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import { commissioning } from "../src/lib/commissioning";
import { dashboardMilestones } from "../src/lib/dashboard-milestones";
import {
  indexSourceProgramme,
  scheduleAttention,
  sourceProgrammeSchema,
  sourceProgrammeSummary,
  type SourceProgramme,
} from "../src/lib/programme-source";
import {
  buildProjectProgress,
  projectProgressPopulation,
} from "../src/lib/project-progress";
import {
  scheduleL3Counts,
  scheduleRegister,
  type ScheduleAreaAsset,
} from "../src/lib/schedule-register";
import { resolveWorkingSourceIndex } from "../src/lib/schedule-working";
import { dashboardSourceProjectionQuery } from "../src/server/db/dashboard-source-projection";
import { programmeSourceProjectionQuery } from "../src/server/db/programme-source-read";

const sha = "a".repeat(64);
const original: SourceProgramme = {
  format: "p6-xer-v1",
  source: {
    fileName: "synthetic.xer",
    header: "ERMHDR",
    encoding: "utf-8",
    sha256: sha,
  },
  tables: {
    TASK: {
      // Real exports supply their own column order.
      fields: [
        "unused",
        "task_name",
        "act_end_date",
        "task_code",
        "reend_date",
        "target_end_date",
        "status_code",
        "early_end_date",
        "task_id",
        "proj_id",
        "total_float_hr_cnt",
        "phys_complete_pct",
        "act_start_date",
        "restart_date",
        "early_start_date",
        "target_start_date",
      ],
      rows: [
        [
          "secret field",
          "Acceptance",
          "2026-03-01 09:00",
          "DUP",
          "",
          "2026-02-28",
          "TK_Complete",
          "",
          "30",
          "P6",
          "0",
          "100",
          "2026-02-28",
          "",
          "",
          "",
        ],
        [
          "unused",
          "Load test",
          "",
          "LOAD",
          "2026-03-05",
          "2026-01-31",
          "TK_Active",
          "",
          "2",
          "P6",
          "24",
          "100",
          "",
          "2026-01-10",
          "",
          "",
        ],
        [
          "unused",
          "Energise",
          "",
          "DUP",
          "",
          "",
          "TK_NotStart",
          "2026-03-02",
          "1",
          "P6",
          "",
          "",
          "",
          "",
          "2026-02-20",
          "",
        ],
      ],
      lines: [12, 46, 73],
    },
    PROJECT: {
      fields: [
        "ignored",
        "critical_drtn_hr_cnt",
        "proj_id",
        "critical_path_type",
      ],
      rows: [["unused", "0", "P6", "CT_TotFloat"]],
      lines: [5],
    },
    CALENDAR: { fields: ["clndr_id"], rows: [["common"]], lines: [9] },
    TASKPRED: {
      fields: ["task_id", "pred_task_id", "pred_type", "lag_hr_cnt"],
      rows: [["2", "30", "PR_FS", "0"]],
      lines: [100],
    },
  },
};

function dashboardEvidence(programme: SourceProgramme) {
  const state = commissioning();
  state.sourceProgrammeSummary = sourceProgrammeSummary(original);
  state.schedule = [
    {
      activityId: "FT-1",
      name: "Managed addition",
      finish: "2026-03-02",
      baselineFinish: "2026-02-27",
      worksheet: { sheet: "Register", row: 3, l3SignedOff: "yes" },
    },
    {
      activityId: "DUP",
      name: "Independent managed activity",
      finish: "2026-03-11",
      progress: 10,
    },
  ];
  state.workingSchedule = {
    sourceSha256: sha,
    revision: 1,
    activityPatches: [{ internalId: "1", finish: "2026-03-10" }],
    addedActivities: [
      {
        internalId: "new-1",
        activityId: "FT-1",
        assetId: "B",
        name: "Managed addition",
        finish: "2026-03-02",
        taskId: "T1",
        createdBy: "M",
        createdAt: "2026-02-24T00:00:00Z",
      },
    ],
    removedLinkIds: [100],
    addedLinks: [],
    receipts: [],
  };
  const assets: ScheduleAreaAsset[] = [
    {
      id: "A",
      area: "North",
      programmeActivityId: "LOAD",
      levels: ["L3"],
      levelActivities: { L3: "LOAD" },
    },
    {
      id: "B",
      area: "South",
      programmeActivityId: "LOAD",
      levels: ["L4"],
      levelActivities: { L4: "FT-1" },
    },
  ];
  const source = indexSourceProgramme(programme, state.sourceProgrammeSummary);
  const register = scheduleRegister({ ...state, assets }, source);
  const pins = { L2A: { finish: `source:${sha}:1` }, L2B: { start: "DUP" } };
  const population = projectProgressPopulation(
    state,
    resolveWorkingSourceIndex(source, state.workingSchedule),
  );
  return {
    rows: register.activities.map((row) => [
      row.internalId,
      row.areas,
      scheduleAttention(row, "2026-03-06"),
    ]),
    l3: scheduleL3Counts(register.activities),
    milestones: dashboardMilestones(register, assets, pins, "P", true),
    restrictedMilestones: dashboardMilestones(
      register,
      assets,
      pins,
      "P",
      false,
    ),
    january: buildProjectProgress(population, "2026-01-31"),
    march: buildProjectProgress(population, "2026-03-06"),
  };
}

test("the Overview SQL projects the same authorized P6 evidence as the full index", async (t) => {
  const pg = new PGlite(),
    dialect = new PgDialect();
  const save = async (archive: unknown, hash?: string) => {
    await pg.query("UPDATE projects SET commissioning=$1::jsonb WHERE id='P'", [
      JSON.stringify({
        version: 3,
        sourceProgrammeContentHash: hash,
        sourceProgramme: archive,
      }),
    ]);
  };
  const read = async (
    user = "manager",
    version = 3,
    hash?: string,
    full = false,
  ) => {
    const make = full
      ? programmeSourceProjectionQuery
      : dashboardSourceProjectionQuery;
    const query = dialect.sqlToQuery(make("P", user, version, hash));
    return (
      await pg.query<{ source: SourceProgramme }>(query.sql, query.params)
    ).rows;
  };
  try {
    await pg.exec(`
      CREATE TABLE projects (id text PRIMARY KEY, commissioning jsonb);
      CREATE TABLE project_memberships(project_id text, user_id text, PRIMARY KEY(project_id,user_id));
      INSERT INTO projects VALUES ('P', NULL);
      INSERT INTO project_memberships VALUES ('P', 'manager');
    `);
    await t.test(
      "export column order, blanks, source lines, overlays, areas, milestones and monthly curves survive",
      async () => {
        await save(original);
        const { source } = (await read())[0];
        sourceProgrammeSchema.parse(source);
        assert.deepEqual(Object.keys(source.tables).sort(), [
          "PROJECT",
          "TASK",
        ]);
        assert.deepEqual(source.tables.TASK.lines, original.tables.TASK.lines);
        const ids = source.tables.TASK.fields.indexOf("task_id");
        assert.deepEqual(
          source.tables.TASK.rows.map((row) => row[ids]),
          ["30", "2", "1"],
        );
        assert.equal(source.tables.TASK.fields.includes("unused"), false);
        assert.equal(
          source.tables.TASK.fields.includes("free_float_hr_cnt"),
          false,
        );
        const full = (await read("manager", 3, undefined, true))[0].source;
        const expected = dashboardEvidence(full);
        assert.deepEqual(dashboardEvidence(source), expected);
        assert.equal(expected.rows.length, 5);
        assert.equal(expected.milestones.L2A?.finish?.date, "2026-03-10");
        assert.equal(expected.milestones.L2B?.start?.missingActivity, true);
        assert.equal(
          expected.restrictedMilestones.L2A?.finish?.activity,
          undefined,
        );
        assert.equal(expected.march.criticalPath?.workingStale, true);
      },
    );
    await t.test(
      "missing optional tables and explicit JSON nulls do not manufacture data",
      async () => {
        await save({
          ...original,
          tables: { TASK: original.tables.TASK, PROJECT: null },
        });
        const { source } = (await read())[0];
        assert.deepEqual(Object.keys(source.tables), ["TASK"]);
        assert.equal(dashboardEvidence(source).march.criticalPath, null);
        await save({
          ...original,
          tables: {
            TASK: {
              fields: [
                "task_name",
                "target_end_date",
                "task_id",
                "task_code",
                "act_end_date",
              ],
              rows: [["Legacy", null, "7", "OLD", "2026-03-03"]],
              lines: [8],
            },
          },
        });
        const { TASK } = (await read())[0].source.tables;
        assert.equal(TASK.rows[0][TASK.fields.indexOf("target_end_date")], "");
        assert.equal(
          TASK.rows[0][TASK.fields.indexOf("act_end_date")],
          "2026-03-03",
        );
        await save({ ...original, tables: null });
        assert.deepEqual((await read())[0].source.tables, {});
        await save({
          ...original,
          tables: {
            TASK: { rows: null, fields: ["task_id"], lines: null },
            PROJECT: { fields: null, rows: null, lines: null },
          },
        });
        assert.deepEqual((await read())[0].source.tables, {
          TASK: { fields: ["task_id"], rows: [], lines: [] },
        });
      },
    );
    await t.test(
      "membership, register version and content hash are rechecked at projection time",
      async () => {
        await save(original, "saved");
        assert.equal((await read("manager", 3, "saved")).length, 1);
        assert.equal((await read("unknown", 3, "saved")).length, 0);
        assert.equal((await read("manager", 2, "saved")).length, 0);
        assert.equal((await read("manager", 3, "replaced")).length, 0);
        await pg.exec("DELETE FROM project_memberships WHERE project_id='P'");
        assert.equal((await read("manager", 3, "saved")).length, 0);
      },
    );
  } finally {
    await pg.close();
  }
});
