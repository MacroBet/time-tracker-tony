import assert from "node:assert/strict";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import { dashboardScheduleQuery } from "../src/server/db/dashboard-schedule";

test("one dashboard schedule read projects only permitted project data and counts task references on demand", async () => {
  const pg = new PGlite();
  const dialect = new PgDialect();
  async function read(id: string, user: string, areas = true, tasks = false) {
    const q = dialect.sqlToQuery(
      dashboardScheduleQuery(id, user, areas, tasks),
    );
    return (await pg.query<Record<string, unknown>>(q.sql, q.params)).rows;
  }
  try {
    await pg.exec(`
      CREATE TABLE projects(id text PRIMARY KEY, commissioning jsonb);
      CREATE TABLE project_memberships(project_id text,user_id text,PRIMARY KEY(user_id,project_id));
      CREATE TABLE tasks(project_id text,cx jsonb);
      INSERT INTO project_memberships VALUES ('one','manager'), ('empty','manager'),('two','other');
      INSERT INTO projects VALUES ('empty',NULL),('two','{}');
      INSERT INTO tasks VALUES ('one','{"activityId":"T-01"}'),('one','{"activityId":"T-01"}'),('two','{"activityId":"T-02"}')
    `);
    const state = {
      version: 4,
      programmeId: "recorded",
      assets: [
        {
          id: "unit",
          name: "private asset name",
          area: "Plant",
          programmeActivityId: "T-01",
          levelActivities: { L2: "A" },
        },
        { id: "unmapped", area: " " },
      ],
      schedule: [{ activityId: "T-01", name: "Test", progress: null }],
      workingSchedule: {
        sourceSha256: "managed",
        receipts: [{ idempotencyKey: "private request token" }],
      },
      checksheets: { tagDrafts: ["private draft"] },
      sourceProgramme: { tables: { OPAQUE: {} } },
      sourceProgrammeSummary: { sha256: "test" },
      sourceProgrammeContentHash: "digest",
    };
    await pg.query("INSERT INTO projects VALUES ('one',$1)", [
      JSON.stringify(state),
    ]);
    const [summary] = await read("one", "manager");
    assert.equal(summary.version, 4);
    assert.equal(summary.sourceProgrammeContentHash, "digest");
    assert.deepEqual(
      summary.sourceProgrammeSummary,
      state.sourceProgrammeSummary,
    );
    assert.deepEqual(summary.schedule, [{ activityId: "T-01", name: "Test" }]);
    assert.deepEqual(summary.assets, [
      {
        id: "unit",
        area: "Plant",
        programmeActivityId: "T-01",
        levelActivities: { L2: "A" },
      },
    ]);
    assert.deepEqual(summary.workingSchedule, {
      sourceSha256: "managed",
      receipts: [],
    });
    assert.equal(summary.taskCounts, null);
    assert.doesNotMatch(JSON.stringify(summary), /private |OPAQUE/);
    const [report] = await read("one", "manager", true, true);
    assert.deepEqual(report.taskCounts, { "T-01": 2 });
    assert.deepEqual((await read("one", "manager", false))[0].assets, []);
    assert.deepEqual(await read("two", "manager"), []);
    assert.deepEqual(await read("one", "other"), []);
    const [empty] = await read("empty", "manager");
    assert.equal(empty.version, 0);
    assert.deepEqual(empty.schedule, []);
    await pg.exec("DELETE FROM project_memberships WHERE project_id='one'");
    assert.deepEqual(await read("one", "manager"), []);
  } finally {
    await pg.close();
  }
});
