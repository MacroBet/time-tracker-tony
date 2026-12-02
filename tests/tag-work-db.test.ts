import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import {
  assignTagWorkQuery,
  guardedTagTasksQuery,
  tagWorkSnapshotQuery,
} from "../src/server/db/inventory-restore";
import { commissioning, type Commissioning } from "../src/lib/commissioning";
import { planTagWork, tagWorkSchema } from "../src/lib/tag-work";

test("PostgreSQL atomically commits tag scope, checksheet, task and audit with current role, membership and versions", async () => {
  const pg = new PGlite();
  const dialect = new PgDialect();
  const actor = { id: "local-user", name: "Local planner" };
  const project = { id: "local-project", companyId: "local-company" };
  const stamp = "2026-12-02T09:00:00.000Z";
  const sourceProgramme = { privateSource: "preserved" };
  const audit = [{ id: "previous-audit" }];
  const state: Commissioning = {
    ...commissioning(),
    version: 5,
    config: { levels: ["L2"], priorities: ["P1"] },
    checksheets: {
      templates: [],
      sheets: [],
      signatorySlots: [],
      worksToGo: [],
      tagDrafts: [
        {
          level: "L2",
          baseRevision: null,
          draftVersion: 1,
          requirements: [
            { id: "draft", requirement: "Draft only", required: true },
          ],
        },
      ],
    },
    assets: [
      {
        id: "local-asset",
        name: "Synthetic pump",
        location: "East",
        equipmentType: "Pump",
        levels: [],
        clientSupplied: null,
      },
    ],
  };
  const command = tagWorkSchema.parse({
    assignments: [{ assetId: "local-asset", levels: ["L2"] }],
    checklists: [
      { level: "L2", stepIds: ["l2-step-2"], documentIds: [], customSteps: [] },
    ],
  });
  let sequence = 0;
  const context = {
    project,
    actor,
    now: stamp,
    reason: "Local database transaction check",
    newId: () => `test-${++sequence}`,
  };
  let { next, tasks, checkedTasks } = planTagWork(state, command, {
    ...context,
    tasks: [],
  });
  const execute = async (...args: Parameters<typeof assignTagWorkQuery>) => {
    const query = dialect.sqlToQuery(assignTagWorkQuery(...args));
    return (await pg.query(query.sql, query.params)).rows[0];
  };
  const saved = async () =>
    (
      await pg.query<{
        commissioning: Commissioning & { _audit: typeof audit };
      }>("SELECT commissioning FROM projects WHERE id=$1", [project.id])
    ).rows[0].commissioning;
  const expectEmpty = { projects: 0, tasks: 0, events: 0 };

  try {
    const journal = JSON.parse(
      await readFile("drizzle/meta/_journal.json", "utf8"),
    );
    for (const entry of journal.entries)
      await pg.exec(await readFile(`drizzle/${entry.tag}.sql`, "utf8"));
    await pg.exec(`
      INSERT INTO companies (id,name) VALUES ('local-company','Local company');
      INSERT INTO users (id,name,email,role,company_id) VALUES ('local-user','Local planner','planner@offline.test','supervisor','local-company');
      INSERT INTO projects (id,name,location,company_id) VALUES ('local-project','Local project','','local-company');
    `);
    await pg.query("UPDATE projects SET commissioning=$1::jsonb WHERE id=$2", [
      JSON.stringify({ ...state, sourceProgramme, _audit: audit }),
      project.id,
    ]);
    assert.deepEqual(
      await execute(project.id, actor, next, 5, tasks, checkedTasks),
      expectEmpty,
    );
    await pg.exec(
      "INSERT INTO project_memberships (user_id,project_id) VALUES ('local-user','local-project'); UPDATE users SET modules='[\"tasks\"]'::jsonb;",
    );
    assert.deepEqual(
      await execute(project.id, actor, next, 5, tasks, checkedTasks),
      expectEmpty,
    );
    await pg.exec("UPDATE users SET role='worker', modules=NULL;");
    assert.deepEqual(
      await execute(project.id, actor, next, 5, tasks, checkedTasks),
      expectEmpty,
    );
    assert.equal((await saved()).version, 5);
    await pg.exec("UPDATE users SET role='supervisor';");
    await assert.rejects(
      execute(
        project.id,
        actor,
        next,
        5,
        [{ ...tasks[0], companyId: "missing-company" }],
        checkedTasks,
      ),
      /foreign key/,
    );
    assert.equal((await saved()).version, 5);
    assert.deepEqual((await pg.query("SELECT id FROM tasks")).rows, []);
    const snapshotQuery = dialect.sqlToQuery(
      tagWorkSnapshotQuery(project.id, actor.id),
    );
    const snapshot = (
      await pg.query<{ state: Commissioning }>(
        snapshotQuery.sql,
        snapshotQuery.params,
      )
    ).rows[0];
    assert.equal(snapshot.state.assets[0].clientSupplied, null);
    assert.equal(snapshot.state.checksheets?.tagDrafts?.[0].baseRevision, null);
    ({ next, tasks, checkedTasks } = planTagWork(snapshot.state, command, {
      ...context,
      tasks: [],
    }));
    assert.deepEqual(
      await execute(project.id, actor, next, 5, tasks, checkedTasks),
      { projects: 1, tasks: 1, events: 1 },
    );
    assert.deepEqual(
      await execute(project.id, actor, next, 5, tasks, checkedTasks),
      expectEmpty,
    );
    assert.equal((await saved()).version, 6);
    assert.equal((await saved()).assets[0].clientSupplied, null);
    assert.equal(
      (await saved()).checksheets?.tagDrafts?.[0].baseRevision,
      null,
    );
    assert.equal((await saved()).checksheets?.sheets[0].configuredForTag, true);
    assert.deepEqual((await saved()).sourceProgramme, sourceProgramme);
    assert.deepEqual((await saved())._audit, audit);
    assert.deepEqual(
      (await pg.query("SELECT task_id FROM task_activities")).rows,
      [{ task_id: tasks[0].id }],
    );

    // Both write paths see the same unique pair. The old one skips it, while
    // a stale duplicate in the new statement fails and rolls back its project row.
    const duplicate = { ...tasks[0], id: "legacy-generator-task" };
    const legacy = dialect.sqlToQuery(guardedTagTasksQuery([duplicate]));
    assert.deepEqual((await pg.query(legacy.sql, legacy.params)).rows, []);
    await assert.rejects(
      execute(project.id, actor, { ...next, version: 7 }, 6, [duplicate], []),
      { code: "23505" },
    );
    assert.equal((await saved()).version, 6);
    assert.deepEqual((await pg.query("SELECT id FROM tasks")).rows, [
      { id: tasks[0].id },
    ]);

    const expanded = planTagWork(
      next,
      {
        ...command,
        checklists: [{ ...command.checklists[0], stepIds: ["l2-step-3"] }],
      },
      { ...context, tasks },
    );
    await pg.exec(
      'UPDATE tasks SET version=version+1, cx=cx || \'{"tagReview":"approved"}\'::jsonb;',
    );
    assert.deepEqual(
      await execute(
        project.id,
        actor,
        expanded.next,
        6,
        expanded.tasks,
        expanded.checkedTasks,
      ),
      expectEmpty,
    );
    assert.equal((await saved()).version, 6);
    assert.deepEqual(
      (await saved()).checksheets?.sheets[0].requirements.map(
        (step) => step.id,
      ),
      ["l2-step-2"],
    );
  } finally {
    await pg.close();
  }
});
