import test from "node:test";
import assert from "node:assert/strict";
import { gzipSync } from "node:zlib";
import { randomUUID } from "node:crypto";
import { parseP6Xer } from "../src/lib/p6-xer";
import { scheduleAreaQuery } from "../src/lib/schedule-area";

test("Working activity IDs agree across report, timeline, CSV and Dashboard in an isolated mixed programme", async () => {
  const base = process.env.TEST_BASE_URL || "http://127.0.0.1:3107";
  assert(["localhost", "127.0.0.1", "[::1]"].includes(new URL(base).hostname));
  const request = (path: string, cookie = "", method = "GET", body?: unknown) =>
    fetch(base + path, {
      method,
      headers: {
        Origin: base,
        Cookie: cookie,
        "Content-Type": "application/json",
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  async function read(response: Response, status = 200) {
    const text = await response.text();
    assert.equal(response.status, status, text);
    return JSON.parse(text);
  }
  assert.equal((await read(await request("/api/auth/session"))).mode, "demo");
  async function login(userId: string) {
    const result = await request("/api/auth/login", "", "POST", { userId });
    await read(result);
    return result.headers.get("set-cookie")!.split(";")[0];
  }
  const admin = await login("u-admin"),
    worker = await login("u1"),
    outsider = await login("u4");
  const user = (await read(await request("/api/bootstrap", admin))).currentUser;
  const project = await read(
    await request("/api/projects", admin, "POST", {
      name: "Synthetic mixed programme",
      location: "QA",
      companyId: user.companyId,
      requestId: randomUUID(),
    }),
    201,
  );
  const path = "/api/projects/" + project.id;
  assert.equal((await request(path + "/task-schedule-links")).status, 401);
  assert.equal(
    (await request(path + "/task-schedule-links?search=code", worker)).status,
    403,
  );
  assert.equal(
    (await request(path + "/task-schedule-links", outsider)).status,
    404,
  );
  assert.equal((await request(path + "/dashboard-metrics")).status, 401);
  assert.equal(
    (await request(path + "/dashboard-metrics", worker)).status,
    403,
  );
  assert.equal(
    (await request(path + "/dashboard-metrics", outsider)).status,
    404,
  );
  const metrics = async () => {
    const [combined, summary, progress] = await Promise.all(
      ["/dashboard-metrics", "/schedule-records?mode=summary", "/progress"].map(
        async (route) => read(await request(path + route, admin)),
      ),
    );
    assert.deepEqual(combined, { summary, progress });
    return combined;
  };
  assert.equal((await metrics()).summary.total, 0);
  assert.equal((await request(path + "/schedule-records")).status, 401);
  assert.equal((await request(path + "/schedule-records", worker)).status, 403);
  assert.equal(
    (await request(path + "/schedule-records", outsider)).status,
    404,
  );
  const xer = [
    "ERMHDR\t15.2\t2026-11-16\tSynthetic schedule",
    "%T\tPROJECT",
    "%F\tproj_id\tproj_short_name",
    "%R\tp\tFixture",
    "%T\tTASK",
    "%F\ttask_id\ttask_code\ttask_name\tstatus_code\tearly_end_date",
    "%R\tsource-one\tCODE1\tSource item\tTK_Complete\t2025-01-03",
    "%E",
    "",
  ].join("\r\n");
  const src = await parseP6Xer(
    new TextEncoder().encode(xer),
    "synthetic-schedule.xer",
  );
  const params = new URLSearchParams({
    preview: "false",
    version: "0",
    reason: "Confirm isolated synthetic programme fixture",
  });
  await read(
    await fetch(base + path + "/programme-source?" + params, {
      method: "POST",
      headers: {
        Cookie: admin,
        Origin: base,
        "Content-Type": "application/gzip",
      },
      body: new Uint8Array(gzipSync(JSON.stringify(src))),
    }),
  );
  const original = await read(await request(path + "/schedule-records", admin));
  assert.equal(original.total, 1);
  const managed = {
    activityId: "CODE1",
    name: "Distinct local activity",
    start: "2025-01-02",
    finish: "2025-01-03",
    progress: 20,
    worksheet: { row: 2, sheet: "Programme", l3SignedOff: "no" },
  };
  const save = await read(
    await request(path + "/commissioning", admin, "PATCH", {
      action: "import",
      version: original.version,
      reason: "Add an independent managed activity for the reconciliation",
      data: { schedule: [managed] },
    }),
  );
  const get = (route: string) => request(path + route, admin);
  const choices = await read(await get("/task-schedule-links?search=CODE1"));
  assert.equal(choices.total, 2);
  assert.deepEqual(
    new Set(choices.rows.map((r: { basis: string }) => r.basis)),
    new Set(["Managed", "P6"]),
  );
  for (const choice of choices.rows) {
    const exact = await read(
      await get(
        "/schedule-working?" + new URLSearchParams({ focus: choice.identity }),
      ),
    );
    assert.deepEqual(
      exact.activities.map((r: { internalId: string }) => r.internalId),
      [choice.internalId],
    );
  }
  for (const [filters, expected] of [
    ["", 2],
    ["l3=no", 1],
    ["attention=late", 1],
    ["attention=completed", 1],
    ["l3=yes", 0],
  ] as const) {
    const records = await read(await get("/schedule-records?" + filters));
    const timeline = await read(await get("/schedule-working?" + filters));
    assert.equal(records.matching, expected);
    assert.deepEqual(
      records.rows.map((row: { internalId: string }) => row.internalId),
      timeline.activities.map((row: { internalId: string }) => row.internalId),
    );
    const reportCsv = await get(
      "/schedule-records?mode=csv&version=" + save.version + "&" + filters,
    );
    const ganttCsv = await get(
      "/schedule-working?view=working&format=csv&version=" +
        save.version +
        "&" +
        filters,
    );
    assert.equal(reportCsv.headers.get("x-report-total"), String(expected));
    assert.equal(ganttCsv.headers.get("x-schedule-total"), String(expected));
    assert.equal(
      (await reportCsv.text()).trim().split(/\r?\n/).length,
      expected + 1,
    );
    assert.equal(
      (await ganttCsv.text()).trim().split(/\r?\n/).length,
      expected + 1,
    );
  }
  const { summary } = await metrics();
  assert.equal(summary.total, 2);
  assert.deepEqual(summary.areaCounts, [
    {
      area: null,
      matching: 2,
      completed: 1,
      late: 1,
      l3: { yes: 0, no: 1, unknown: 1 },
    },
  ]);
  assert.deepEqual(summary.l3, { yes: 0, no: 1, unknown: 1 });
  assert(!("rows" in summary));
  assert.equal(summary.late, 1);
  assert.deepEqual(summary.overdueByArea, [{ area: null, count: 1 }]);
  assert.equal(summary.overdueInMultipleAreas, 0);
  assert.equal(summary.completed, 1);
  const missing = await read(
    await get("/schedule-records?mode=summary&area=__missing__"),
  );
  assert.equal(missing.matching, 2);
  const other = await read(
    await get("/schedule-records?mode=summary&area=Unmapped"),
  );
  assert.equal(other.matching, 0);
  assert.equal(other.total, 2);
  assert.equal(other.completed, 0);
  assert.equal(other.late, 0);
  assert.deepEqual(other.overdueByArea, []);
  assert.deepEqual(other.l3, { yes: 0, no: 0, unknown: 0 });
  const copilot = await read(
    await request(path + "/copilot", admin, "POST", {
      message: "How many Schedule activities are L3 not signed off?",
    }),
  );
  assert.equal(copilot.mode, "saved-data");
  assert.match(
    copilot.text,
    /1 matching activities in the complete 2-activity working Schedule/,
  );

  assert.equal(
    (await read(await get("/schedule-records?projection=source"))).total,
    1,
  );
  assert.equal((await get("/schedule-records?mode=csv&version=0")).status, 409);

  const config = await read(
    await request(path + "/commissioning", admin, "PATCH", {
      action: "configure",
      version: save.version,
      reason: "Enable the synthetic milestone level",
      config: { levels: ["L3"], priorities: ["P1"] },
    }),
  );
  const milestone = {
    action: "link-level-milestone",
    version: config.version,
    level: "L3",
    edge: "finish",
    reference: original.rows[0].id,
    reason: "Link the source record as this synthetic level gate",
  };
  const edit = (change: object, cookie = admin) =>
    request(path + "/commissioning", cookie, "PATCH", {
      ...milestone,
      ...change,
    });
  assert.equal((await edit({}, worker)).status, 403);
  assert.equal((await edit({}, outsider)).status, 404);
  assert.equal((await edit({ level: "L2" })).status, 409);
  assert.equal(
    (await edit({ reference: "CODE1" })).status,
    409,
    "Ambiguous P6 / managed display codes are rejected",
  );
  assert.equal(
    (await edit({ reference: "source:obsolete:other" })).status,
    409,
  );
  const bound = await read(await edit({}));
  const shown = (await metrics()).summary.milestones.L3.finish;
  assert.equal(shown.basis, "milestone");
  assert.equal(shown.date, "2025-01-03");
  assert.equal(
    new URL(shown.activity.href, base).searchParams.get("focus"),
    original.rows[0].id,
  );
  assert.equal(
    (await edit({ reference: null })).status,
    409,
    "Another revision cannot overwrite this binding",
  );
  const released = await read(
    await edit({ version: bound.version, reference: null }),
  );
  assert.deepEqual((await metrics()).summary.milestones, {});
  const sharedAreas = ["__missing__", "North hall", "South hall"];
  const sharedCode = "SHARED-PLANT-TEST";
  await read(
    await request(path + "/commissioning", admin, "PATCH", {
      action: "import",
      version: released.version,
      reason: "Verify area drilldowns and shared programme work",
      data: {
        schedule: [
          {
            activityId: sharedCode,
            name: "Synthetic shared test",
            start: "2025-01-02",
            finish: "2025-01-03",
            progress: 10,
          },
        ],
        assets: [...sharedAreas, sharedAreas[0]].map((area, i) => ({
          id: "QA-AREA-" + i,
          name: "Synthetic plant " + i,
          equipmentType: "Pump",
          location: "Test",
          area,
          levels: [],
          programmeActivityId: sharedCode,
        })),
      },
    }),
  );
  const grouped = (await metrics()).summary;
  assert.equal(grouped.late, 2);
  assert.equal(grouped.overdueInMultipleAreas, 1);
  assert.deepEqual(
    grouped.overdueByArea,
    [...sharedAreas, null].map((area) => ({ area, count: 1 })),
  );
  for (const { area, count } of grouped.overdueByArea) {
    const filter = new URLSearchParams({
      ...scheduleAreaQuery(area),
      attention: "late",
    });
    const records = await read(await get("/schedule-records?" + filter));
    assert.equal(records.matching, count);
    if (area === "__missing__") assert.equal(filter.get("areaMatch"), "exact");
    if (area === null) {
      assert.equal(filter.get("area"), "__missing__");
      assert.equal(filter.has("areaMatch"), false);
      assert.deepEqual(
        records.rows.map((r: { activityId: string }) => r.activityId),
        ["CODE1"],
      );
    }
    const gantt = await read(await get("/schedule-working?" + filter));
    assert.deepEqual(
      gantt.activities.map((r: { internalId: string }) => r.internalId),
      records.rows.map((r: { internalId: string }) => r.internalId),
    );
    if (area)
      assert.deepEqual(
        records.rows.map((r: { activityId: string }) => r.activityId),
        [sharedCode],
      );
    const scoped = await read(
      await get("/schedule-records?mode=summary&" + filter),
    );
    assert.deepEqual(scoped.overdueByArea, [{ area, count }]);
    assert.equal(scoped.overdueInMultipleAreas, 0);
  }
});
