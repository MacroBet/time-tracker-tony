import test from "node:test";
import assert from "node:assert/strict";
import { dashboardDelivery } from "../src/lib/dashboard-delivery";
import { commissioning } from "../src/lib/commissioning";
import type { Bootstrap } from "../src/lib/domain";

const origin = process.env.TEST_BASE_URL || "http://127.0.0.1:3107";
test("dashboard bootstrap contains one project's actual task dates and tag counts, validates its own refresh and promotes only that project for details", async () => {
  assert(
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname),
  );
  const login = async (userId: string) => {
    const auth = await fetch(origin + "/api/auth/login", {
      method: "POST",
      headers: { Origin: origin, "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    assert.equal(auth.status, 200);
    return auth.headers.get("set-cookie")!.split(";")[0];
  };
  assert.equal(
    (await (await fetch(origin + "/api/auth/session")).json()).mode,
    "demo",
  );
  const cookie = await login("u4"),
    scoped = "/api/bootstrap?scope=overview&projectId=p-demo-rich";
  const get = (url: string, tag?: string, actor = cookie) =>
    fetch(origin + url, {
      headers: { Cookie: actor, ...(tag ? { "If-None-Match": tag } : {}) },
    });
  const full = (await (await get("/api/bootstrap")).json()) as Bootstrap;
  const initial = await get(scoped);
  assert.equal(initial.status, 200);
  const projected = (await initial.json()) as Bootstrap,
    id = projected.overview!.projectId;
  assert.equal(id, "p-demo-rich");
  const selected = projected.projects.find((p) => p.id === id)!,
    saved = full.projects.find((p) => p.id === id)!;
  assert.equal(
    projected.overview?.managedActivities,
    commissioning(saved).schedule.length,
  );
  assert.deepEqual(commissioning(selected).schedule, []);
  assert.deepEqual(
    projected.projects.map((p) => p.id).sort(),
    full.projects.map((p) => p.id).sort(),
  );
  assert(
    projected.projects
      .filter((p) => p.id !== id)
      .every((p) => !p.commissioning),
  );
  assert.deepEqual(
    projected.tasks,
    full.tasks.filter((t) => t.projectId === id),
  );
  for (const key of [
    "shifts",
    "attachments",
    "activities",
    "feedback",
  ] as const)
    assert.deepEqual(projected[key], []);
  const leanDelivery = dashboardDelivery(selected, projected.tasks);
  const fullDelivery = dashboardDelivery(saved, full.tasks);
  assert.deepEqual(leanDelivery.counts, fullDelivery.counts);
  assert.deepEqual(
    leanDelivery.checklistProgress,
    fullDelivery.checklistProgress,
  );
  const tag = initial.headers.get("etag")!;
  assert.match(initial.headers.get("cache-control")!, /private, no-store/);
  const repeat = await get(scoped, tag);
  assert.equal(repeat.status, 304);
  assert.equal(await repeat.text(), "");
  const detail = await get(scoped + "&detail=1", tag);
  assert.equal(detail.status, 200);
  const complete = (await detail.json()) as Bootstrap;
  assert(complete.overview?.detailed);
  assert.deepEqual(
    complete.projects.find((p) => p.id === id)?.commissioning,
    saved.commissioning,
  );
  assert(
    complete.projects.filter((p) => p.id !== id).every((p) => !p.commissioning),
  );
  const wrong = (await (
    await get("/api/bootstrap?scope=overview&projectId=unavailable-project")
  ).json()) as Bootstrap;
  assert.equal(wrong.overview?.projectId, null);
  assert.deepEqual(wrong.tasks, []);
  assert(wrong.projects.every((p) => !p.commissioning));
  assert.equal((await get(scoped, tag, await login("u1"))).status, 403);
  assert.equal((await get(scoped, tag, "")).status, 401);
});
