import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  overviewWorkspaceQuery,
  type OverviewSelection,
} from "../src/server/db/overview-workspace";
import type { AppData, User } from "../src/lib/domain";
import { emptyData } from "../src/lib/domain";
import { scopeData } from "../src/lib/permissions";

test("the overview reads one authorised project, preserves linked task dates and resolves only an accessible recent preference", async () => {
  const pg = new PGlite();
  const dialect = new PgDialect();
  const user: User = {
    id: "mgr",
    name: "Manager",
    role: "manager",
    companyId: "c",
    email: "mgr@example.invalid",
  };
  async function snapshot(
    selection: OverviewSelection,
    detailed = false,
    metrics = false,
    actor = user,
  ) {
    const q = dialect.sqlToQuery(
      overviewWorkspaceQuery(actor, selection, detailed, metrics),
    );
    return (
      await pg.query<
        Pick<
          AppData,
          "projects" | "tasks" | "memberships" | "users" | "companies"
        > & { projectId: string | null; managed: number }
      >(q.sql, q.params)
    ).rows[0];
  }
  try {
    const { entries } = JSON.parse(
      await readFile("drizzle/meta/_journal.json", "utf8"),
    );
    for (const { tag } of entries)
      await pg.exec(await readFile(`drizzle/${tag}.sql`, "utf8"));
    await pg.exec(`
      INSERT INTO companies(id,name) VALUES ('c','Training');
      INSERT INTO users(id,name,email,role,company_id,password_hash) VALUES
        ('mgr','Manager','mgr@example.invalid','manager','c','private'),('other','Other','other@example.invalid','worker','c','private');
      INSERT INTO projects(id,name,location,company_id,commissioning) VALUES
        ('A','First','','c','{"version":1,"config":{"levels":[],"priorities":[]},"assets":[],"revisions":[],"schedule":[{"activityId":"other-project-row"}]}'),
        ('B','Second','','c','{"version":2,"config":{"levels":[],"priorities":[]},"assets":[],"revisions":[],"schedule":[{"activityId":"B1","name":"linked","finish":"2026-12-01"},{"activityId":"B1","finish":"2026-12-02"},{"activityId":"B2","name":"unlinked"}],"lessons":[{"id":"detailed-only"}],"sourceProgramme":{"id":"raw-source"},"_audit":{"private":"raw-audit"}}'),
        ('X','Foreign','','c','{"version":1,"config":{"levels":[],"priorities":[]},"assets":[],"revisions":[],"schedule":[]}');
      INSERT INTO project_memberships(user_id,project_id) VALUES ('mgr','A'),('mgr','B'),('other','X');
      INSERT INTO tasks(id,title,description,project_id,company_id,created_by,status,discipline,location,source,cx)
        VALUES ('work','Training','','B','c','mgr','pending','MEP','','manual','{"activityId":"B1"}'),('else','Elsewhere','','A','c','mgr','pending','MEP','','manual','{}');
    `);
    await pg.exec(
      `UPDATE projects SET commissioning = commissioning || '{"_projectDetails":{"version":9,"cumulativeRevenue":1024}}'::jsonb WHERE id='B'`,
    );
    const lean = await snapshot({ recentProject: "B" });
    assert.equal(lean.projectId, "B");
    assert.equal(lean.projects.find((p) => p.id === "B")?.detailsVersion, 9);
    assert.doesNotMatch(
      JSON.stringify(lean),
      /cumulativeRevenue|_projectDetails/,
    );
    assert.equal(lean.managed, 3);
    assert.deepEqual(
      lean.projects.map((p) => [p.id, !!p.commissioning]),
      [
        ["A", false],
        ["B", true],
      ],
    );
    assert.deepEqual(
      lean.tasks.map((t) => t.id),
      ["work"],
    );
    assert.equal(
      scopeData(user, { ...emptyData, ...lean }).tasks[0].scheduleDueDate,
      "2026-12-01",
    );
    assert.doesNotMatch(
      JSON.stringify(lean),
      /raw-audit|raw-source|unlinked|other-project-row|other@example|detailed-only|password/,
    );
    const withMetrics = await snapshot({ projectId: "B" }, false, true);
    assert.equal(withMetrics.projects[1].commissioning?.schedule.length, 3);
    assert(!JSON.stringify(withMetrics).includes("other-project-row"));
    const complete = await snapshot({ projectId: "B" }, true);
    assert.equal(
      complete.projects[1].commissioning?.lessons?.[0].id,
      "detailed-only",
    );
    // Exercise the archived-project query path with an incompressible local placeholder.
    await pg.exec(`
      UPDATE projects SET commissioning=jsonb_set(commissioning,'{sourceProgramme}',
        (SELECT jsonb_build_object('opaque',string_agg(md5(n::text),'')) FROM generate_series(1,38000) n))
      WHERE id='B'
    `);
    const stored = await pg.query<{ bytes: number }>(
      "SELECT pg_column_size(commissioning) AS bytes FROM projects WHERE id='B'",
    );
    assert(stored.rows[0].bytes >= 1048576);
    assert.deepEqual(await snapshot({ projectId: "B" }), lean);
    assert.deepEqual(
      await snapshot({ projectId: "B" }, false, true),
      withMetrics,
    );
    assert.deepEqual(await snapshot({ projectId: "B" }, true), complete);
    assert.deepEqual((await snapshot({ projectId: "X" })).tasks, []);
    assert.equal((await snapshot({ projectId: "X" })).projectId, null);
    assert.equal((await snapshot({ recentProject: "X" })).projectId, "A");
    assert.equal(
      (await snapshot({ projectId: "A", recentProject: "B" })).projectId,
      "A",
    );
    assert.equal((await snapshot({ resolveRecent: true })).projectId, null);
    assert.deepEqual(
      (
        await snapshot({ projectId: "B" }, false, false, {
          ...user,
          modules: ["dashboard"],
        })
      ).tasks,
      [],
    );
    await pg.exec(
      "DELETE FROM project_memberships WHERE user_id='mgr' AND project_id='B'",
    );
    const revoked = await snapshot({ recentProject: "B" });
    assert.equal(revoked.projectId, "A");
    assert.equal((await snapshot({ resolveRecent: true })).projectId, "A");
    assert(!JSON.stringify(revoked).includes("linked"));
  } finally {
    await pg.close();
  }
});
