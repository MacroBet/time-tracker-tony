import test from "node:test";
import assert from "node:assert/strict";
import type { Bootstrap, Project } from "../src/lib/domain";
import { commissioning } from "../src/lib/commissioning";

const origin = process.env.TEST_BASE_URL || "http://127.0.0.1:3107";
function request(path: string, cookie = "", method = "GET", body?: unknown) {
  return fetch(origin + path, {
    method,
    redirect: "manual",
    headers: {
      origin,
      cookie,
      "content-type": "application/json",
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}
async function login(userId: string) {
  const result = await request("/api/auth/login", "", "POST", { userId });
  assert.equal(result.status, 200);
  return result.headers.get("set-cookie")!.split(";")[0];
}
test("guided setup previews one schedule activity, resumes the same project and protects AI drafts by role and membership", async () => {
  assert(
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname),
  );
  assert.equal(
    (await (await request("/api/auth/session")).json()).mode,
    "demo",
  );
  const admin = await login("u-admin");
  const worker = await login("u1");
  const bootstrap = async () =>
    (await (await request("/api/bootstrap", admin)).json()) as Bootstrap;
  const { currentUser } = await bootstrap();
  const input = {
    requestId: crypto.randomUUID(),
    companyId: currentUser.companyId,
    name: "Synthetic guided setup",
    location: "Test site",
  };
  const created = await request("/api/projects", admin, "POST", input);
  assert.equal(created.status, 201);
  const { id } = (await created.json()) as Project;
  const project = async () =>
    commissioning((await bootstrap()).projects.find((row) => row.id === id));
  const base = "/api/projects/" + id;
  const brief = { brief: "Inspect the first air handling unit." };
  assert.equal(
    (await request(base + "/setup-draft", "", "POST", brief)).status,
    401,
  );
  assert.equal(
    (await request(base + "/setup-draft", worker, "POST", brief)).status,
    403,
  );
  assert.equal(
    (
      await request(
        "/api/projects/missing-setup-project/setup-draft",
        admin,
        "POST",
        brief,
      )
    ).status,
    404,
  );
  const status = await (await request(base + "/copilot", admin)).json();
  if (status.configuration.state !== "ready") {
    assert.equal(
      (await request(base + "/setup-draft", admin, "POST", brief)).status,
      503,
    );
  }
  const state = await project();
  const activityId = "CX-0010a";
  const payload = {
    action: "schedule",
    createOnly: true,
    version: state.version,
    activity: {
      activityId: `  ${activityId}  `,
      name: "Inspect first air handling unit",
    },
  };
  const preview = await request(base + "/commissioning", admin, "PATCH", {
    ...payload,
    preview: true,
  });
  assert.equal(preview.status, 200);
  const proposal = await preview.json();
  assert.deepEqual(proposal.errors, []);
  assert.equal(proposal.activities[0].activityId, activityId);
  assert.deepEqual(await project(), state);
  const saved = await request(base + "/commissioning", admin, "PATCH", payload);
  assert.equal(saved.status, 200);
  assert.equal(
    (await request(base + "/commissioning", admin, "PATCH", payload)).status,
    409,
  );
  const afterSave = await project();
  assert.deepEqual(
    afterSave.schedule.map((row) => [row.activityId, row.name]),
    [[activityId, payload.activity.name]],
  );
  const creation = afterSave.revisions.at(-1);
  assert.equal(creation?.actor, currentUser.name);
  assert.equal(creation?.reason, "Schedule activity created.");
  assert.deepEqual(creation?.changes, [`${activityId}: schedule added`]);
  const duplicate = {
    ...payload,
    version: afterSave.version,
    activity: { activityId: activityId.toLowerCase(), name: "Unexpected edit" },
  };
  const duplicatePreview = await request(
    base + "/commissioning",
    admin,
    "PATCH",
    {
      ...duplicate,
      preview: true,
    },
  );
  assert.equal(duplicatePreview.status, 200);
  const blocked = await duplicatePreview.json();
  assert.match(blocked.errors.join(" "), /activity id already exists/i);
  assert.deepEqual(blocked.changes, []);
  assert.equal(
    (await request(base + "/commissioning", admin, "PATCH", duplicate)).status,
    409,
  );
  assert.deepEqual(await project(), afterSave);
  const existingEdit = {
    action: "schedule",
    version: afterSave.version,
    activity: { activityId, name: "Attempted change without a note" },
  };
  for (const reason of [undefined, "Short"]) {
    assert.equal(
      (
        await request(base + "/commissioning", admin, "PATCH", {
          ...existingEdit,
          reason,
        })
      ).status,
      400,
    );
  }
  assert.deepEqual(await project(), afterSave);
  const second = {
    ...payload,
    version: afterSave.version,
    activity: {
      activityId: "CX-0020",
      name: "Check the supply fan",
      notBefore: "2026-12-02",
      durationDays: 3,
    },
    reason: "  Plan  ",
  };
  assert.equal(
    (await request(base + "/commissioning", admin, "PATCH", second)).status,
    200,
  );
  const afterSecond = await project();
  const added = afterSecond.schedule.find(
    (row) => row.activityId === second.activity.activityId,
  );
  assert.equal(added?.finish, "2026-12-04");
  assert.equal(afterSecond.revisions.at(-1)?.reason, "Plan");
  assert.equal(
    (await (await request("/api/projects", admin, "POST", input)).json()).id,
    id,
  );
  assert.equal(
    (await request("/setup?projectId=" + encodeURIComponent(id), admin)).status,
    200,
  );
  const denied = await request("/setup", worker);
  if (denied.status === 200) {
    const streamed = await denied.text();
    assert.match(streamed, /NEXT_REDIRECT/);
    assert(streamed.includes(";/my-tasks;"));
  } else {
    assert.equal(denied.status, 307);
    assert.equal(
      new URL(denied.headers.get("location")!, origin).pathname,
      "/my-tasks",
    );
  }
});
