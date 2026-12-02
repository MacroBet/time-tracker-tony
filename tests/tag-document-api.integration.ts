import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import type { ChecksheetCommand } from "../src/lib/checksheets";
import { commissioning } from "../src/lib/commissioning";
import type { Attachment, Bootstrap, Project } from "../src/lib/domain";
import {
  buildTagDocumentIndex,
  tagWorkDocumentStepId,
} from "../src/lib/tag-document-progress";

const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3107";
const reason = "Verify document evidence reviews on synthetic local equipment";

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

test("document preparation, evidence and acceptance flow through scoped versioned project APIs", async () => {
  assert(["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname));
  assert.equal(
    (await decode<{ mode: string }>(await request("/api/auth/session"))).mode,
    "demo",
  );
  const [admin, nonmember] = await Promise.all([login("u-admin"), login("u3")]);
  const load = async () =>
    decode<Bootstrap>(await request("/api/bootstrap", admin));
  const project = await decode<Project>(
    await request("/api/projects", admin, "POST", {
      requestId: randomUUID(),
      companyId: (await load()).currentUser.companyId,
      name: "Synthetic document evidence API",
      location: "Local equipment only",
    }),
    201,
  );
  const getState = async () =>
    commissioning((await load()).projects.find(({ id }) => id === project.id));
  const baseProject = `/api/projects/${project.id}`;
  const apply = async (data: object) =>
    decode(
      await request(`${baseProject}/commissioning`, admin, "PATCH", {
        version: (await getState()).version,
        reason,
        ...data,
      }),
    );
  const calibration = {
    id: randomUUID(),
    title: "Synthetic document certificate",
    required: true,
  };
  const optional = {
    id: randomUUID(),
    title: "Optional record",
    required: false,
  };
  await apply({
    action: "configure",
    config: {
      ...(await getState()).config,
      levels: ["L2"],
      documentRequirements: { L2: [calibration, optional] },
    },
  });
  await apply({
    action: "import",
    data: {
      assets: [
        {
          id: "pump-a",
          equipmentType: "Pump",
          name: "Pump A",
          location: "East",
          levels: ["L2"],
        },
      ],
      schedule: [],
    },
  });
  await apply({
    action: "assign-tag-work",
    data: {
      assignments: [{ assetId: "pump-a", levels: ["L2"] }],
      checklists: [],
    },
  });
  const getTracking = async () =>
    buildTagDocumentIndex(await getState()).forTag("pump-a", "L2")!;
  const execute = async (
    command: ChecksheetCommand,
    cookie = admin,
    version?: number,
  ) =>
    request(`${baseProject}/checksheets`, cookie, "PATCH", {
      version: version ?? (await getState()).version,
      reason,
      command,
    });
  const prep = {
    kind: "prepare-document-checklist",
    id: randomUUID(),
    assetId: "pump-a",
    level: "L2",
  } as const;
  assert.equal((await getTracking()).percent, 0);
  const version = (await getState()).version;
  assert.equal((await execute(prep, "")).status, 401);
  assert.equal((await execute(prep, nonmember)).status, 404);
  const prepared = await decode<{ updated: boolean; sheetId: string }>(
    await execute(prep),
  );
  assert.equal(prepared.updated, true);
  assert.equal(prepared.sheetId, prep.id);
  assert.equal((await execute(prep, admin, version)).status, 409);
  const repeat = await decode<{ updated: boolean; sheetId: string }>(
    await execute({ ...prep, id: randomUUID() }),
  );
  assert.deepEqual(repeat, {
    updated: false,
    sheetId: prep.id,
    version: version + 1,
  });
  assert.equal((await getState()).checksheets?.sheets.length, 1);
  const task = (await load()).tasks.find(
    (task) => task.projectId === project.id && task.cx?.kind === "tag",
  )!;
  const upload = await fetch(`${base}/api/tasks/${task.id}/attachments`, {
    method: "POST",
    headers: {
      Cookie: admin,
      Origin: base,
      "Content-Type": "image/png",
      "X-File-Name": "synthetic-certificate.png",
    },
    body: Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX1EAAAAASUVORK5CYII=",
      "base64",
    ),
  });
  const file = await decode<Attachment>(upload, 201);
  const submission = {
    kind: "save-response",
    sheetId: prep.id,
    stepId: tagWorkDocumentStepId(calibration.id),
    answer: "Synthetic certificate uploaded",
  } as const;
  assert.equal((await execute(submission)).status, 400);
  await decode(await execute({ ...submission, evidenceId: file.id }));
  const pending = await getTracking();
  assert.deepEqual(
    [
      pending.percent,
      pending.submitted,
      pending.inReview,
      pending.approved,
      pending.optional,
    ],
    [50, 1, 1, 0, 1],
  );
  const review = {
    kind: "review-response",
    sheetId: prep.id,
    stepId: submission.stepId,
    decision: "accepted",
    note: "",
  } as const;
  await decode(await execute(review));
  const complete = await getTracking();
  assert.deepEqual(
    [
      complete.percent,
      complete.submitted,
      complete.inReview,
      complete.approved,
    ],
    [100, 1, 0, 1],
  );
  const stillPending = (await load()).tasks.find(({ id }) => id === task.id);
  assert.equal(stillPending?.status, "pending");
  assert.equal(stillPending?.cx?.tagReview, undefined);
  assert.deepEqual((await getState()).checksheets!.sheets[0].signatures, []);
});
