import test from "node:test";
import assert from "node:assert/strict";
import { commissioning, tagRows } from "../src/lib/commissioning";
import type { Bootstrap, Project } from "../src/lib/domain";
import type { ChecksheetCommand } from "../src/lib/checksheets";

test("equipment RACI HTTP commands persist one asset/checksheet revision, enforce membership and retry safely", async () => {
  const origin = process.env.TEST_BASE_URL || "http://127.0.0.1:3107";
  assert(
    ["localhost", "127.0.0.1", "[::1]"].includes(new URL(origin).hostname),
  );
  const request = (
    path: string,
    cookie = "",
    method = "GET",
    input?: unknown,
  ) =>
    fetch(origin + path, {
      method,
      headers: { cookie, origin, "content-type": "application/json" },
      ...(input === undefined ? {} : { body: JSON.stringify(input) }),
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
  const cookie = await login("u-admin"),
    worker = await login("u1");
  const bootstrap = async () =>
    (await (await request("/api/bootstrap", cookie)).json()) as Bootstrap;
  const { currentUser } = await bootstrap();
  const created = await request("/api/projects", cookie, "POST", {
    requestId: crypto.randomUUID(),
    companyId: currentUser.companyId,
    name: "RACI test plant",
    location: "Synthetic",
  });
  assert.equal(created.status, 201);
  const { id } = (await created.json()) as Project;
  const base = "/api/projects/" + id;
  const project = async () =>
    (await bootstrap()).projects.find((p) => p.id === id)!;
  const initial = commissioning(await project());
  const level = "L3";
  const config = await request(base + "/commissioning", cookie, "PATCH", {
    version: initial.version,
    action: "configure",
    config: { ...initial.config, levels: [level] },
    reason: "Enable the synthetic plant test stage.",
  });
  assert.equal(config.status, 200);
  const saved = await request(base + "/commissioning", cookie, "PATCH", {
    version: commissioning(await project()).version,
    action: "import",
    data: {
      assets: [
        {
          id: "pump",
          name: "Test pump",
          equipmentType: "Pump",
          levels: [],
          location: "Test plant",
        },
      ],
      schedule: [],
    },
    reason: "Add a synthetic asset for the RACI workflow.",
  });
  assert.equal(saved.status, 200);
  const command = (cmd: ChecksheetCommand, version: number, actor = cookie) =>
    request(base + "/checksheets", actor, "PATCH", {
      version,
      reason: "Verify the equipment RACI workflow.",
      command: cmd,
    });
  const first = commissioning(await project()).version;
  const publish: ChecksheetCommand = {
    kind: "publish-equipment-raci",
    profileId: "pumps",
    expectedRevision: 0,
    draft: {
      equipmentType: "Pump",
      tags: [
        {
          level,
          approverId: currentUser.id,
          steps: [
            {
              id: "dial",
              requirement: "Read alignment dial",
              required: true,
              assigneeId: currentUser.id,
            },
          ],
        },
      ],
    },
  };
  assert.equal((await command(publish, first, "")).status, 401);
  assert.equal((await command(publish, first, worker)).status, 404);
  assert.equal((await command(publish, first)).status, 200);
  const apply: ChecksheetCommand = {
    kind: "apply-equipment-raci",
    assetId: "pump",
    plan: { mode: "standard", profile: { profileId: "pumps", revision: 1 } },
  };
  assert.equal((await command(apply, first)).status, 409);
  assert.equal((await command(apply, first + 1)).status, 200);
  const duplicate = await command(apply, first + 2);
  assert.deepEqual(await duplicate.json(), {
    updated: false,
    version: first + 2,
  });
  const after = await project();
  const state = commissioning(after);
  assert.deepEqual(state.assets[0].levels, [level]);
  assert.equal(state.checksheets?.sheets.length, 1);
  const sheetId = state.checksheets!.sheets[0].id;
  assert.equal(
    (await command({ kind: "approve-raci-tag", sheetId }, state.version))
      .status,
    400,
  );
  assert.equal(
    (
      await command(
        {
          kind: "save-response",
          sheetId,
          stepId: "dial",
          answer: "Verified",
          result: "passed",
        },
        state.version,
      )
    ).status,
    200,
  );
  assert.equal(tagRows(await project(), [])[0].approved, false);
  assert.equal(
    (await command({ kind: "approve-raci-tag", sheetId }, state.version + 1))
      .status,
    200,
  );
  assert.equal(tagRows(await project(), [])[0].approved, true);

  // Named workers in the shared synthetic project can review submitted evidence
  // without gaining access to the underlying task or its other attachments.
  const evidenceProjectId = "p-demo-rich",
    evidenceBase = "/api/projects/" + evidenceProjectId;
  const evidenceProject = async () =>
    (await bootstrap()).projects.find((p) => p.id === evidenceProjectId)!;
  const evidenceCommand = (
    cmd: ChecksheetCommand,
    version: number,
    actor = cookie,
  ) =>
    request(evidenceBase + "/checksheets", actor, "PATCH", {
      version,
      reason: "Verify a named review of one submitted file.",
      command: cmd,
    });
  const assetId = "raci-evidence-" + crypto.randomUUID();
  const add = await request(evidenceBase + "/commissioning", cookie, "PATCH", {
    version: commissioning(await evidenceProject()).version,
    action: "import",
    data: {
      assets: [
        {
          id: assetId,
          name: "Evidence pump",
          equipmentType: "Pump",
          levels: [],
          location: "Test plant",
        },
      ],
      schedule: [],
    },
    reason: "Add a separate synthetic pump for scoped evidence review.",
  });
  assert.equal(add.status, 200);
  const assigned = await evidenceCommand(
    {
      kind: "apply-equipment-raci",
      assetId,
      plan: {
        mode: "custom",
        draft: {
          equipmentType: "Pump",
          tags: [
            {
              level,
              approverId: currentUser.id,
              steps: [
                {
                  id: "alignment",
                  requirement: "Read laser alignment",
                  required: true,
                  evidenceRequired: true,
                  assigneeId: currentUser.id,
                  verifierId: "u2",
                },
              ],
            },
          ],
        },
      },
    },
    commissioning(await evidenceProject()).version,
  );
  assert.equal(assigned.status, 200);
  const assignedSheet = commissioning(
    await evidenceProject(),
  ).checksheets!.sheets.find((s) => s.assetId === assetId)!;
  const task = await request("/api/tasks", cookie, "POST", {
    projectId: evidenceProjectId,
    title: "Record pump alignment",
    description: "Synthetic",
    assignedTo: "u1",
    discipline: "Mechanical",
    cx: { kind: "task", assetId, level, result: "untested" },
  });
  assert.equal(task.status, 201, task.ok ? "" : await task.text());
  const taskId = (await task.json()).id;
  async function upload(label: string) {
    const r = await fetch(origin + "/api/tasks/" + taskId + "/attachments", {
      method: "POST",
      headers: {
        origin,
        cookie,
        "content-type": "image/png",
        "x-file-name": label + ".png",
      },
      body: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/eoQAAAAASUVORK5CYII=",
        "base64",
      ),
    });
    assert.equal(r.status, 201);
    return (await r.json()).id as string;
  }
  const submitted = await upload("Test reading"),
    otherFile = await upload("Other local task file");
  assert.equal(
    (
      await evidenceCommand(
        {
          kind: "save-response",
          sheetId: assignedSheet.id,
          stepId: "alignment",
          answer: "0.02 mm",
          result: "passed",
          evidenceId: submitted,
        },
        commissioning(await evidenceProject()).version,
        cookie,
      )
    ).status,
    200,
  );
  const verify = await login("u2"),
    final = await login("u6");
  const fileAddress = "/api/attachments/";
  const params = new URLSearchParams({
    projectId: evidenceProjectId,
    sheet: assignedSheet.id,
    step: "alignment",
  });
  assert.equal(
    (await request(fileAddress + submitted + "?" + params, final)).status,
    404,
  );
  const route = await evidenceCommand(
    {
      kind: "apply-equipment-raci",
      assetId,
      plan: {
        mode: "custom",
        draft: {
          equipmentType: "Pump",
          tags: [
            { level, approverId: "u6", steps: assignedSheet.requirements },
          ],
        },
      },
    },
    commissioning(await evidenceProject()).version,
  );
  assert.equal(route.status, 200, route.ok ? "" : await route.text());
  for (const actor of [verify, final]) {
    const scoped = (await (
      await request("/api/bootstrap", actor)
    ).json()) as Bootstrap;
    assert.ok(!scoped.tasks.some((t) => t.id === taskId));
    assert.ok(
      !scoped.attachments.some((f) => f.id === submitted || f.id === otherFile),
    );
    assert.equal((await request(fileAddress + submitted, actor)).status, 404);
    assert.equal(
      (await request(fileAddress + submitted + "?" + params, actor)).status,
      200,
    );
    assert.equal(
      (await request(fileAddress + otherFile + "?" + params, actor)).status,
      404,
    );
  }
  const wrong = new URLSearchParams(params);
  wrong.set("step", "wrong-step");
  assert.equal(
    (await request(fileAddress + submitted + "?" + wrong, verify)).status,
    404,
  );
  assert.equal(
    (
      await evidenceCommand(
        {
          kind: "review-response",
          sheetId: assignedSheet.id,
          stepId: "alignment",
          decision: "accepted",
          note: "",
        },
        commissioning(await evidenceProject()).version,
        verify,
      )
    ).status,
    200,
  );
  assert.equal(
    (
      await evidenceCommand(
        { kind: "approve-raci-tag", sheetId: assignedSheet.id },
        commissioning(await evidenceProject()).version,
        final,
      )
    ).status,
    200,
  );
});
