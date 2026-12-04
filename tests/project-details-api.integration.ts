import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { ProjectDetailsRecord } from "../src/lib/project-details";

test("project details save once, preserve other sections, validate currency changes and protect management data", async () => {
  const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3107";
  assert(["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname));
  const req = (path: string, cookie = "", method = "GET", input?: unknown) =>
    fetch(base + path, {
      method,
      headers: {
        Origin: base,
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: input ? JSON.stringify(input) : undefined,
    });
  const get = async <T>(response: Response, status = 200): Promise<T> => {
    const json = await response.json();
    assert.equal(response.status, status, JSON.stringify(json));
    return json;
  };
  assert.equal(
    (await get<{ mode: string }>(await req("/api/auth/session"))).mode,
    "demo",
  );
  async function login(userId: string) {
    const res = await req("/api/auth/login", "", "POST", { userId });
    await get(res);
    return res.headers.get("set-cookie")!.split(";")[0];
  }
  const admin = await login("u-admin"),
    manager = await login("u4"),
    worker = await login("u1");
  const input = {
    requestId: randomUUID(),
    name: "Synthetic project brief",
    location: "North campus",
    companyId: "c1",
    details: { client: "Northbank", projectManager: "Morgan Lane" },
  };
  const created = await get<{ id: string }>(
    await req("/api/projects", admin, "POST", input),
    201,
  );
  assert.equal(
    (
      await req("/api/projects", admin, "POST", {
        ...input,
        details: { client: "Changed" },
      })
    ).status,
    409,
  );
  const url = `/api/projects/${created.id}/details`;
  const project = await get<ProjectDetailsRecord>(await req(url, admin));
  assert.equal(project.version, 1);
  assert.deepEqual(project.details, input.details);
  assert.equal((await req(url)).status, 401);
  assert.equal((await req(url, manager)).status, 404);
  assert.equal((await req(url, worker)).status, 403);
  const save = (body: unknown, token = admin) => req(url, token, "PATCH", body);
  const financial = {
    requestId: randomUUID(),
    section: "financials",
    expectedVersion: 1,
    values: {
      currency: "EUR",
      approvedBudget: 0,
      cumulativeRevenue: 123456,
      cumulativeCost: 0,
      financialAsOf: "2026-12-03",
    },
  };
  assert.equal((await save(financial, manager)).status, 403);
  const saved = await get<ProjectDetailsRecord>(await save(financial));
  assert.equal(saved.details.cumulativeCost, 0);
  assert.equal(saved.details.client, "Northbank");
  assert.deepEqual(await get(await save(financial)), saved);
  const change = {
    ...financial,
    expectedVersion: 2,
    requestId: randomUUID(),
    values: { ...financial.values, currency: "GBP" },
  };
  assert.equal((await save(change)).status, 400);
  const converted = await get<ProjectDetailsRecord>(
    await save({ ...change, confirmCurrencyChange: true }),
  );
  assert.equal(converted.details.currency, "GBP");
  assert.equal(
    (await save({ ...financial, requestId: randomUUID() })).status,
    409,
  );
  const future = {
    requestId: randomUUID(),
    section: "scope",
    expectedVersion: 99,
    values: { scope: "Controls" },
  };
  assert.equal((await save(future)).status, 409);
  const gov = {
    section: "governance",
    expectedVersion: 3,
    requestId: randomUUID(),
    values: {
      id: randomUUID(),
      kind: "risk",
      title: "Witness window",
      status: "open",
      owner: "Alex",
      probability: "Medium",
      impact: "High",
    },
  };
  const risk = await get<ProjectDetailsRecord>(await save(gov));
  assert.equal(risk.details.governance?.[0]?.title, "Witness window");
  assert.equal(risk.details.cumulativeRevenue, 123456);
  const closed = await get<ProjectDetailsRecord>(
    await save({
      ...gov,
      expectedVersion: 4,
      requestId: randomUUID(),
      values: {
        ...gov.values,
        status: "closed",
        response: "Second slot approved",
      },
    }),
  );
  assert.equal(closed.details.governance?.length, 1);
  assert.equal(closed.details.governance[0].status, "closed");
  assert.deepEqual(await get(await save(financial)), closed);
  const audit = JSON.stringify(
    await get(await req(`/api/projects/${created.id}/audit?limit=100`, admin)),
  );
  assert(!audit.includes("123456"));
  assert(!audit.includes("requestHash"));
  type Bootstrap = { projects: { id: string; detailsVersion?: number }[] };
  for (const suffix of ["", `?scope=overview&projectId=${created.id}`]) {
    const snapshot = await get<Bootstrap>(
      await req("/api/bootstrap" + suffix, admin),
    );
    assert.equal(
      snapshot.projects.find((p) => p.id === created.id)?.detailsVersion,
      closed.version,
    );
    assert.doesNotMatch(
      JSON.stringify(snapshot),
      /_projectDetails|cumulativeRevenue/,
    );
  }
  const workerSnapshot = await get<Bootstrap>(
    await req("/api/bootstrap", worker),
  );
  assert(workerSnapshot.projects.every((p) => p.detailsVersion === undefined));
  const malformed = await save({
    ...financial,
    expectedVersion: 5,
    requestId: randomUUID(),
    values: { cumulativeCost: 0, currency: "GBP" },
  });
  assert.equal(malformed.status, 400);
  const cleared = await get<ProjectDetailsRecord>(
    await save({
      ...financial,
      expectedVersion: 5,
      requestId: randomUUID(),
      values: {},
    }),
  );
  assert.equal(cleared.details.cumulativeRevenue, undefined);
  assert.equal(cleared.details.governance?.length, 1);
});
