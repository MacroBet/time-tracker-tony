import { test } from "node:test";
import assert from "node:assert/strict";
import type { Bootstrap } from "../src/lib/domain";
import { commissioning } from "../src/lib/commissioning";

test("BIM report edits are project scoped, versioned and independent of individual asset records", async () => {
  const base = process.env.TEST_BASE_URL ?? "http://127.0.0.1:3107";
  assert.ok(
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname),
  );
  const request = (path: string, cookie = "", method = "GET", body?: unknown) =>
    fetch(base + path, {
      method,
      headers: {
        Origin: base,
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  assert.equal(
    (await (await request("/api/auth/session")).json()).mode,
    "demo",
  );
  const login = async (userId: string) => {
    const response = await request("/api/auth/login", "", "POST", { userId });
    assert.equal(response.status, 200);
    return response.headers.get("set-cookie")!.split(";")[0];
  };
  const admin = await login("u-admin"),
    worker = await login("u1");
  const bootstrap = async () =>
    (await (await request("/api/bootstrap", admin)).json()) as Bootstrap;
  const companyId = (await bootstrap()).currentUser.companyId;
  const response = await request("/api/projects", admin, "POST", {
    name: "BIM scope fixture",
    location: "Synthetic training site",
    companyId,
    requestId: crypto.randomUUID(),
  });
  assert.equal(response.status, 201);
  const { id } = await response.json();
  const state = async () =>
    commissioning((await bootstrap()).projects.find((p) => p.id === id));
  const endpoint = "/api/projects/" + id + "/commissioning",
    initial = await state();
  const snapshot = {
    asOf: "2026-01-01",
    source: "Training.xlsx",
    rows: [
      {
        type: "Core",
        group: "Mechanical",
        classification: "Pump",
        total: 5,
        notStarted: 1,
        inReview: 1,
        approved: 1,
        rejected: 0,
      },
    ],
  };
  const edit = {
    action: "bim",
    data: { kind: "snapshot", snapshot },
    version: initial.version,
    reason: "Record group progress from the training workbook.",
  };
  assert.equal((await request(endpoint, "", "PATCH", edit)).status, 401);
  assert.equal((await request(endpoint, worker, "PATCH", edit)).status, 403);
  assert.equal(
    (
      await request(
        "/api/projects/unknown-bim-project/commissioning",
        admin,
        "PATCH",
        edit,
      )
    ).status,
    404,
  );
  assert.equal((await request(endpoint, admin, "PATCH", edit)).status, 200);
  assert.equal((await request(endpoint, admin, "PATCH", edit)).status, 409);
  const next = await state();
  assert.equal(next.version, initial.version + 1);
  assert.deepEqual(next.bimProgress?.snapshot, snapshot);
  assert.deepEqual(next.bimProgress?.attributes, []);
  assert.equal(
    (
      await (
        await request(endpoint, admin, "PATCH", {
          ...edit,
          version: next.version,
        })
      ).json()
    ).updated,
    false,
  );
  const bad = {
    ...edit,
    version: next.version,
    data: {
      kind: "attribute",
      attribute: {
        id: crypto.randomUUID(),
        assetId: "out-of-project-asset",
        name: "Serial",
        type: "Core",
        group: "Mechanical",
        classification: "Pump",
        status: "approved",
      },
    },
  };
  assert.equal((await request(endpoint, admin, "PATCH", bad)).status, 400);
  assert.equal((await state()).version, next.version);
});
