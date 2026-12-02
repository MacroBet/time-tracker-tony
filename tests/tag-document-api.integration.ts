import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import type { ChecksheetCommand } from "../src/lib/checksheets";
import { commissioning, LEVELS } from "../src/lib/commissioning";
import type { Attachment, Bootstrap, Project } from "../src/lib/domain";
import type { ScheduleActivityProgress } from "../src/lib/schedule-document-progress";
import {
  buildTagDocumentIndex,
  tagWorkDocumentStepId,
} from "../src/lib/tag-document-progress";
import { tagWorkOptions, type TagWorkPreview } from "../src/lib/tag-work";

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

async function verifyDocumentEvidence(level: "L2" | "L6") {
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
      name: `Synthetic ${level} document evidence API`,
      location: "Local equipment only",
    }),
    201,
  );
  const getState = async () =>
    commissioning((await load()).projects.find(({ id }) => id === project.id));
  const baseProject = `/api/projects/${project.id}`;
  const apply = async <T = unknown>(data: object) =>
    decode<T>(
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
  const assetId = "pump-a";
  const activityId = "install-pump";
  await apply({
    action: "import",
    data: {
      assets: [
        {
          id: assetId,
          equipmentType: "Pump",
          name: "Pump A",
          location: "East",
          levels: [],
          programmeActivityId: activityId,
        },
      ],
      schedule: [{ activityId, name: "Install pump" }],
    },
  });
  const assignment = {
    action: "assign-tag-work",
    data: {
      assignments: [{ assetId, levels: [level] }],
      checklists: [],
    },
  };
  const unconfigured = await getState();
  if (level === "L6") {
    assert.deepEqual(LEVELS.slice(-2), ["L5", "L6"]);
    assert(!unconfigured.config.levels.includes(level));
    assert.deepEqual(tagWorkOptions(unconfigured, level), {
      steps: [],
      documents: [],
      revision: null,
    });
    const disabled = await apply<TagWorkPreview>({
      ...assignment,
      preview: true,
    });
    assert.equal(disabled.createdTasks, 0);
    assert.deepEqual(disabled.blockers, [
      { assetId, level, message: "Enable L6 in project setup first." },
    ]);
    assert.deepEqual(await getState(), unconfigured);
  }
  await apply({
    action: "configure",
    config: {
      ...unconfigured.config,
      levels: [level],
      documentRequirements: { [level]: [calibration, optional] },
    },
  });
  const assigned = await apply<TagWorkPreview>(assignment);
  assert.equal(assigned.createdTasks, 1);
  assert.equal(assigned.addedLevels, 1);
  assert.deepEqual(assigned.blockers, []);
  const getTracking = async () =>
    buildTagDocumentIndex(await getState()).forTag(assetId, level)!;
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
    assetId,
    level,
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
  assert.equal(task.cx?.level, level);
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

  if (level === "L6") {
    const custom = { id: randomUUID(), title: "Verify synthetic handover" };
    const extended = await apply<TagWorkPreview>({
      ...assignment,
      data: {
        ...assignment.data,
        checklists: [
          { level, stepIds: [], documentIds: [], customSteps: [custom] },
        ],
      },
    });
    assert.equal(extended.createdTasks, 0);
    assert.equal(extended.addedItems, 1);
    const expanded = (await getState()).checksheets!.sheets.find((sheet) =>
      sheet.requirements.some((step) => step.id === custom.id),
    );
    assert.equal(expanded?.level, level);
    assert.deepEqual(expanded?.requirements, [
      {
        id: custom.id,
        requirement: custom.title,
        required: true,
        customTagAddon: true,
      },
    ]);
    assert.deepEqual(await getTracking(), complete);
    const schedule = await decode<{
      activityProgress: Record<string, ScheduleActivityProgress>;
    }>(await request(`${baseProject}/schedule-working?view=working`, admin));
    const activityDocuments = Object.values(schedule.activityProgress)[0]
      ?.documents;
    assert.deepEqual(activityDocuments?.tag, { assetId, level });
    assert.deepEqual(
      [
        activityDocuments?.percent,
        activityDocuments?.required,
        activityDocuments?.approved,
        activityDocuments?.tagCount,
      ],
      [100, 1, 1, 1],
    );
  }
}

test("document preparation, evidence and acceptance flow through scoped versioned project APIs", async () => {
  await verifyDocumentEvidence("L2");
});

test("opt-in L6 supports tag tasks, custom checklist items and document progress in Schedule", async () => {
  await verifyDocumentEvidence("L6");
});
