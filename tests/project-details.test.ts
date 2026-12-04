import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import { PgDialect } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import type { User } from "../src/lib/domain";
import { commissioning } from "../src/lib/commissioning";
import type { ProjectDetailsRecord } from "../src/lib/project-details";
import {
  applyProjectDetails,
  currencyChangeNeedsConfirmation,
  initialProjectBrief,
  projectDetailsInput,
  projectDetailsEvent,
} from "../src/server/project-details-input";
import {
  projectDetailsQuery,
  saveProjectDetailsQuery,
} from "../src/server/db/project-details";
import { commissioningWithAudit } from "../src/server/db/project-audit";
import { overviewWorkspaceQuery } from "../src/server/db/overview-workspace";
import { copilotSnapshotQuery } from "../src/server/db/copilot-snapshot";
import { workspaceBootstrapQuery } from "../src/server/db/workspace-bootstrap";

const admin: User = {
  id: "admin",
  name: "Site administrator",
  companyId: "c",
  email: "admin@example.test",
  role: "admin",
};
const empty: ProjectDetailsRecord = {
  id: "p",
  name: "Energy centre",
  location: "North campus",
  companyId: "c",
  version: 0,
  details: {},
  canEdit: true,
  canReadFinancials: true,
};

test("project brief and financial inputs distinguish incomplete snapshots, zero and dates", () => {
  assert.equal(
    initialProjectBrief.safeParse({
      proposedStart: "2026-03-04",
      targetCompletion: "2026-02-28",
    }).success,
    false,
  );
  const parse = (values: unknown) =>
    projectDetailsInput.safeParse({
      section: "financials",
      requestId: randomUUID(),
      expectedVersion: 0,
      values,
    });
  assert.equal(parse({}).success, true);
  assert.equal(parse({ approvedBudget: 0 }).success, false);
  assert.equal(parse({ approvedBudget: 0, currency: "n/a" }).success, false);
  assert.equal(
    parse({
      currency: "EUR",
      cumulativeRevenue: 0,
      financialAsOf: "2026-12-03",
    }).success,
    false,
  );
  assert.equal(
    parse({
      currency: "EUR",
      cumulativeRevenue: 0,
      cumulativeCost: 0,
      financialAsOf: "2026-02-30",
    }).success,
    false,
  );
  const financials = {
    currency: "eur",
    approvedBudget: 0,
    cumulativeRevenue: 0,
    cumulativeCost: 0,
    financialAsOf: "2026-12-03",
  };
  const value = parse(financials);
  assert.ok(value.success);
  const saved = applyProjectDetails(
    { ...empty, details: { scope: "Testing" } },
    value.data,
  ).details;
  assert.equal(saved.currency, "EUR");
  assert.equal(saved.cumulativeCost, 0);
  assert.equal(saved.scope, "Testing");
  assert.equal(
    currencyChangeNeedsConfirmation(saved, { ...saved, currency: "GBP" }),
    true,
  );
  assert.equal(
    currencyChangeNeedsConfirmation(saved, { currency: "GBP" }),
    false,
  );
  assert.equal(
    projectDetailsInput.safeParse({
      section: "governance",
      requestId: randomUUID(),
      expectedVersion: 1,
      values: {
        kind: "decision",
        id: randomUUID(),
        title: "Power cut",
        status: "open",
        impact: "High",
      },
    }).success,
    false,
  );
});

test("project details in PostgreSQL enforce membership, financial visibility, retries and independent register writes", async () => {
  const pg = new PGlite();
  const dialect = new PgDialect();
  async function rows(q: ReturnType<typeof sql>) {
    const { sql: query, params } = dialect.sqlToQuery(q);
    return (await pg.query<ProjectDetailsRecord>(query, params)).rows;
  }
  async function read(user: string) {
    return (await rows(projectDetailsQuery("p", user)))[0];
  }
  const financial = projectDetailsInput.parse({
    section: "financials",
    requestId: randomUUID(),
    expectedVersion: 0,
    values: {
      approvedBudget: 100000,
      currency: "EUR",
      cumulativeCost: 63000,
      cumulativeRevenue: 75000,
      financialAsOf: "2026-12-03",
    },
  });
  const firstEvent = projectDetailsEvent(admin, empty, financial);
  try {
    const { entries } = JSON.parse(
      await readFile("drizzle/meta/_journal.json", "utf8"),
    );
    for (const { tag } of entries)
      await pg.exec(await readFile(`drizzle/${tag}.sql`, "utf8"));
    await pg.exec(`
      INSERT INTO companies(id,name) VALUES('c','Company');
      INSERT INTO users(id,name,email,role,company_id) VALUES('admin','Admin','a@example.test','admin','c'),
      ('mgr','Manager','m@example.test','manager','c'),('sup','Supervisor','s@example.test','supervisor','c'),
      ('worker','Worker','w@example.test','worker','c'),('external','External','e@example.test','admin','c');
      INSERT INTO projects(id,name,location,company_id) VALUES ('p','Energy centre','North campus','c');
      INSERT INTO project_memberships(project_id,user_id) VALUES ('p','admin'),('p','mgr'),('p','sup'),('p','worker');
    `);
    assert.deepEqual(await read("admin"), empty);
    assert.equal(await read("external"), undefined);
    assert.equal(await read("worker"), undefined);
    const save = (
      actor: string,
      input: typeof financial,
      record = empty,
      event = firstEvent,
    ) =>
      rows(
        saveProjectDetailsQuery(
          "p",
          actor,
          input,
          applyProjectDetails(record, input),
          event,
          commissioning(),
        ),
      );
    assert.deepEqual(await save("mgr", financial), []);
    assert.deepEqual(await save("external", financial), []);
    const [saved] = await save("admin", financial);
    assert.equal(saved.version, 1);
    assert.equal((await read("mgr")).details.approvedBudget, 100000);
    assert.deepEqual((await read("sup")).details, {});
    assert.equal((await read("sup")).canReadFinancials, false);
    const scope = projectDetailsInput.parse({
      section: "scope",
      requestId: randomUUID(),
      expectedVersion: 1,
      values: { scope: "Functional testing" },
    });
    const scopeEvent = projectDetailsEvent(admin, saved, scope);
    const [latest] = await save("admin", scope, saved, scopeEvent);
    assert.equal(latest.version, 2);
    assert.deepEqual((await save("admin", financial))[0], latest);
    const stale = projectDetailsInput.parse({
      ...financial,
      requestId: randomUUID(),
    });
    assert.deepEqual(
      await save(
        "admin",
        stale,
        empty,
        projectDetailsEvent(admin, empty, stale),
      ),
      [],
    );
    const divergent = projectDetailsInput.parse({
      ...financial,
      values: { currency: "USD", approvedBudget: 250 },
    });
    assert.deepEqual(
      await save(
        "admin",
        divergent,
        empty,
        projectDetailsEvent(admin, empty, divergent),
      ),
      [],
    );
    await rows(
      sql`UPDATE projects SET commissioning=${commissioningWithAudit({ ...commissioning(), version: 8 })} WHERE id='p' RETURNING id`,
    );
    assert.deepEqual(await read("admin"), latest);
    assert.deepEqual((await read("sup")).details, {
      scope: "Functional testing",
    });
    const getSnapshot = async (q: ReturnType<typeof sql>) =>
      JSON.stringify(await rows(q));
    for (const q of [
      workspaceBootstrapQuery(admin),
      overviewWorkspaceQuery(admin, { projectId: "p" }, true, true),
      copilotSnapshotQuery("p", "admin", true, false),
    ]) {
      const snapshot = await getSnapshot(q);
      assert(!snapshot.includes("_projectDetails"));
      assert(!snapshot.includes("cumulativeRevenue"));
    }
    await pg.exec("UPDATE users SET modules='[]'::jsonb WHERE id='sup'");
    assert.equal(await read("sup"), undefined);
    await pg.exec("DELETE FROM project_memberships WHERE user_id='admin'");
    assert.deepEqual(await save("admin", financial), []);
  } finally {
    await pg.close();
  }
});
