import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { commissioning } from "../src/lib/commissioning";
import type { Bootstrap, Project } from "../src/lib/domain";
import type { TagWorkCommand, TagWorkPreview } from "../src/lib/tag-work";

const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3107";
const reason = "Verify the complete tag checklist in a synthetic project";
function request(path: string, cookie = "", method = "GET", body?: unknown) {
  return fetch(base + path, {
    method,
    headers: {
      Cookie: cookie,
      Origin: base,
      "Content-Type": "application/json",
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}
async function decode<T>(response: Response, status = 200): Promise<T> {
  const body = await response.text();
  assert.equal(response.status, status, body);
  return JSON.parse(body) as T;
}
async function login(userId: string) {
  const response = await request("/api/auth/login", "", "POST", { userId });
  await decode(response);
  const cookie = response.headers.get("set-cookie");
  assert(cookie);
  return cookie.split(";")[0];
}

test("scoped tag assignment previews without writing and saves one real task per asset/level", async () => {
  assert(["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname));
  assert.equal(
    (await decode<{ mode: string }>(await request("/api/auth/session"))).mode,
    "demo",
  );
  const [admin, worker, supervisor] = await Promise.all([
    login("u-admin"),
    login("u1"),
    login("u3"),
  ]);
  const load = async () =>
    decode<Bootstrap>(await request("/api/bootstrap", admin));
  const { currentUser } = await load();
  const project = await decode<Project>(
    await request("/api/projects", admin, "POST", {
      requestId: randomUUID(),
      companyId: currentUser.companyId,
      name: "Tag assignment API - synthetic",
      location: "Local only",
    }),
    201,
  );
  const endpoint = `/api/projects/${project.id}/commissioning`;
  const getState = async () =>
    commissioning(
      (await load()).projects.find((item) => item.id === project.id),
    );
  const initial = await getState();
  await decode(
    await request(endpoint, admin, "PATCH", {
      action: "configure",
      version: initial.version,
      reason,
      config: { ...initial.config, levels: ["L2"] },
    }),
  );
  const assets = ["A", "B"].map((id) => ({
    id,
    name: `Synthetic pump ${id}`,
    location: "East",
    equipmentType: "Pump",
    levels: [],
  }));
  await decode(
    await request(endpoint, admin, "PATCH", {
      action: "import",
      version: (await getState()).version,
      reason,
      data: { assets, schedule: [] },
    }),
  );
  const version = (await getState()).version;
  const command: TagWorkCommand = {
    assignments: assets.map(({ id }) => ({ assetId: id, levels: ["L2"] })),
    checklists: [
      {
        level: "L2",
        stepIds: ["l2-step-2"],
        documentIds: [],
        customSteps: [{ id: randomUUID(), title: "Synthetic isolation check" }],
      },
    ],
  };
  const run = (
    version: number,
    preview = false,
    cookie = admin,
    data = command,
  ) =>
    request(endpoint, cookie, "PATCH", {
      action: "assign-tag-work",
      reason,
      version,
      data,
      preview,
    });
  assert.equal((await run(version, false, "")).status, 401);
  assert.equal((await run(version, false, worker)).status, 403);
  assert.equal((await run(version, false, supervisor)).status, 404);
  const preview = await decode<TagWorkPreview>(await run(version, true));
  assert.equal(preview.createdTasks, 2);
  assert.equal(preview.addedChecklists, 2);
  assert.equal(preview.addedItems, 4);
  assert.deepEqual(
    (await getState()).assets.map((item) => item.levels),
    [[], []],
  );
  assert.equal(
    (await load()).tasks.filter((task) => task.projectId === project.id).length,
    0,
  );

  const imposter = {
    ...command,
    assignments: [
      ...command.assignments,
      { assetId: "outside-project", levels: ["L2" as const] },
    ],
  };
  assert.deepEqual(
    (
      await decode<TagWorkPreview>(await run(version, true, admin, imposter))
    ).blockers.map((item) => item.assetId),
    ["outside-project"],
  );
  assert.equal((await run(version, false, admin, imposter)).status, 409);
  assert.equal((await getState()).version, version);

  const concurrent = await Promise.all([run(version), run(version)]);
  const accepted = concurrent.find((response) => response.ok);
  assert(accepted);
  assert.deepEqual(
    concurrent.map((response) => response.status).sort(),
    [200, 409],
  );
  assert.equal((await decode<TagWorkPreview>(accepted)).createdTasks, 2);
  const after = await load();
  const found = after.projects.find((item) => item.id === project.id);
  assert(found);
  const saved = commissioning(found);
  const tasks = after.tasks.filter((task) => task.projectId === project.id);
  assert.deepEqual(
    tasks
      .map((task) => [
        task.cx?.assetId,
        task.cx?.level,
        task.cx?.kind,
        task.status,
        task.assignedTo,
      ])
      .sort(),
    [
      ["A", "L2", "tag", "pending", undefined],
      ["B", "L2", "tag", "pending", undefined],
    ],
  );
  assert.equal(
    after.activities.filter((item) =>
      tasks.some((task) => task.id === item.taskId),
    ).length,
    2,
  );
  assert.deepEqual(
    saved.checksheets?.sheets.map((sheet) => [
      sheet.assetId,
      sheet.requirements.length,
      sheet.responses,
      sheet.signatures,
    ]),
    [
      ["A", 2, [], []],
      ["B", 2, [], []],
    ],
  );
  const repeat = await decode<TagWorkPreview>(await run(saved.version));
  assert.equal(repeat.updated, false);
  assert.equal(repeat.version, saved.version);
  assert.equal(repeat.existingTasks, 2);
  assert.equal(repeat.existingItems, 4);
  const legacy = await decode<{ created: number }>(
    await request(endpoint, admin, "PATCH", {
      action: "generate-tags",
      version: saved.version,
      reason,
    }),
  );
  assert.equal(legacy.created, 0);
  assert.equal(
    (await load()).tasks.filter((task) => task.projectId === project.id).length,
    2,
  );
});
