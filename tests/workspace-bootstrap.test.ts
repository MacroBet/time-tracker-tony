import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import { scopeData } from "../src/lib/permissions";
import type { AppData, User } from "../src/lib/domain";
import { workspaceResponse } from "../src/server/workspace-validator";
import { workspaceAccessChange } from "../src/lib/workspace-refresh";
import { workspaceBootstrapQuery } from "../src/server/db/workspace-bootstrap";

test("workspace snapshot scopes each collection to the same membership and retains public field names", async () => {
  const pg = new PGlite();
  const dialect = new PgDialect();
  const actor: User = {
    id: "a",
    name: "A",
    role: "admin",
    email: "a@test.invalid",
    companyId: "c",
  };
  async function snapshot(user: User) {
    const q = dialect.sqlToQuery(workspaceBootstrapQuery(user));
    const { rows } = await pg.query<AppData>(q.sql, q.params);
    return rows[0];
  }
  try {
    const { entries } = JSON.parse(
      await readFile("drizzle/meta/_journal.json", "utf8"),
    );
    for (const { tag } of entries)
      await pg.exec(await readFile(`drizzle/${tag}.sql`, "utf8"));
    await pg.exec(`
      SET TIME ZONE 'UTC';
      INSERT INTO companies(id,name) VALUES ('c','Site'),('s','Subcontractor'),('external','External');
      INSERT INTO users(id,name,email,role,company_id,password_hash) VALUES
        ('a','A','a@test.invalid','admin','c','sensitive'),
        ('w','W','w@test.invalid','worker','s','sensitive'),
        ('e','E','e@test.invalid','worker','external','sensitive'),
        ('first','New admin','f@test.invalid','admin','s','sensitive');
      INSERT INTO projects(id,name,location,company_id,commissioning) VALUES
        ('p','Site','','c','{"version":1,"assets":[],"config":{"levels":[],"priorities":[]},"revisions":[],"schedule":[{"activityId":"run","finish":"2026-12-02"}],"sourceProgramme":{"private":"raw"},"_audit":[{"private":"history"}]}'),
        ('other','Other','','external',NULL);
      INSERT INTO project_memberships(user_id,project_id) VALUES ('a','p'),('w','p'),('e','other'),('w','other');
      INSERT INTO tasks(id,title,description,project_id,company_id,assigned_to,created_by,discipline,cx) VALUES
        ('mine','One','','p','c','w','a','test','{"activityId":"run"}'),
        ('unassigned','Two','','p','c',NULL,'a','test',NULL),
        ('hidden','Three','','other','external','e','e','test',NULL);
      INSERT INTO task_activities(id,task_id,actor_id,actor_name,action,note) SELECT id,id,created_by,'Actor','edit','' FROM tasks;
      INSERT INTO attachments(id,task_id,uploaded_by,name,content_type,size,data) SELECT id,id,created_by,'File','text/plain',6,'secret' FROM tasks;
      INSERT INTO feedback(id,user_id,project_id,description,page,screenshot,has_screenshot) VALUES ('fw','w','p','W','/','pixels',true),('fa','a','p','A','/','pixels',true);
      INSERT INTO shifts(id,user_id,project_id,start_time,status) VALUES ('sw','w','p','2026-11-30 08:00Z','completed'),('sa','a','p','2026-11-30 09:00Z','completed');
    `);
    const admin = await snapshot(actor);
    assert.deepEqual(
      admin.projects.map((row) => row.id),
      ["p"],
    );
    assert.deepEqual(admin.tasks.map((row) => row.id).sort(), [
      "mine",
      "unassigned",
    ]);
    assert.deepEqual(admin.users.map((row) => row.id).sort(), ["a", "w"]);
    assert.deepEqual(admin.companies.map((row) => row.id).sort(), ["c", "s"]);
    assert.deepEqual(admin.activities.map((row) => row.taskId).sort(), [
      "mine",
      "unassigned",
    ]);
    assert.deepEqual(admin.attachments.map((row) => row.taskId).sort(), [
      "mine",
      "unassigned",
    ]);
    assert.equal(admin.attachments[0].contentType, "text/plain");
    assert.equal(admin.feedback[0].hasScreenshot, true);
    assert.equal(
      admin.shifts.find((row) => row.id === "sw")?.startTime,
      "2026-11-30 08:00:00+00",
    );
    assert.equal(
      scopeData(actor, admin).tasks.find((row) => row.id === "mine")
        ?.scheduleDueDate,
      "2026-12-02",
    );
    assert.doesNotMatch(
      JSON.stringify(admin),
      /"passwordHash"|"password_hash"|"data"|"screenshot"|"sourceProgramme"|"_audit"|secret|sensitive|pixels/,
    );

    const worker = await snapshot({
      ...actor,
      id: "w",
      role: "worker",
      companyId: "s",
    });
    assert.deepEqual(
      worker.users.map((row) => row.id),
      ["w"],
    );
    assert.deepEqual(
      worker.tasks.map((row) => row.id),
      ["mine"],
    );
    assert.deepEqual(
      worker.attachments.map((row) => row.taskId),
      ["mine"],
    );
    assert.deepEqual(
      worker.activities.map((row) => row.taskId),
      ["mine"],
    );
    assert.deepEqual(
      worker.feedback.map((row) => row.id),
      ["fw"],
    );
    assert.deepEqual(
      worker.shifts.map((row) => row.id),
      ["sw"],
    );
    assert.deepEqual(worker.companies.map((row) => row.id).sort(), ["c", "s"]);

    const limited = await snapshot({
      ...actor,
      role: "manager",
      modules: ["dashboard"],
    });
    assert.deepEqual(
      [limited.tasks, limited.activities, limited.attachments, limited.shifts],
      [[], [], [], []],
    );

    await pg.exec("DELETE FROM project_memberships WHERE user_id='a'");
    const revoked = await snapshot(actor);
    const before = workspaceResponse(
      { ...admin, currentUser: actor, mode: "neon" },
      null,
    );
    const after = workspaceResponse(
      { ...revoked, currentUser: actor, mode: "neon" },
      before.headers.get("etag"),
    );
    assert.equal(after.status, 200);
    assert.notEqual(after.headers.get("etag"), before.headers.get("etag"));
    assert.equal(
      workspaceAccessChange(
        { ...admin, currentUser: actor, mode: "neon" },
        { ...revoked, currentUser: actor, mode: "neon" },
      ),
      "access",
    );
    assert.deepEqual(
      [revoked.projects, revoked.tasks, revoked.feedback],
      [[], [], []],
    );
    assert.deepEqual(
      revoked.companies.map((row) => row.id),
      ["c"],
    );
    const first = await snapshot({ ...actor, id: "first", companyId: "s" });
    assert.deepEqual(first.memberships, []);
    assert.deepEqual(
      first.companies.map((row) => row.id),
      ["s"],
    );
  } finally {
    await pg.close();
  }
});
