import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { MODULES } from "../src/lib/module-access";
import type { Bootstrap } from "../src/lib/domain";
const origin = process.env.TEST_BASE_URL || "http://127.0.0.1:3107";
test("conditional workspace reads honour project grants, account changes, module revocation and logout", async () => {
  assert(
    ["127.0.0.1", "localhost", "[::1]"].includes(new URL(origin).hostname),
  );
  const call = (
    path: string,
    cookie = "",
    method = "GET",
    data?: unknown,
    tag?: string,
  ) =>
    fetch(origin + path, {
      method,
      headers: {
        Origin: origin,
        Cookie: cookie,
        "Content-Type": "application/json",
        ...(tag ? { "If-None-Match": tag } : {}),
      },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    });
  async function body<T>(response: Response, status = 200): Promise<T> {
    const value = await response.json();
    assert.equal(response.status, status, JSON.stringify(value).slice(0, 200));
    return value;
  }
  async function login(id: string) {
    const result = await call("/api/auth/login", "", "POST", { userId: id });
    await body(result);
    return result.headers.get("set-cookie")!.split(";")[0];
  }
  assert.equal(
    (await body<{ mode: string }>(await call("/api/auth/session"))).mode,
    "demo",
  );
  const admin = await login("u-admin"),
    adminRead = await call("/api/bootstrap", admin);
  const adminTag = adminRead.headers.get("etag")!,
    initial = await body<Bootstrap>(adminRead);
  const project = await body<{ id: string }>(
    await call("/api/projects", admin, "POST", {
      name: "Synthetic private validator",
      companyId: initial.currentUser.companyId,
      location: "Local only",
      requestId: randomUUID(),
    }),
    201,
  );
  const gained = await call(
    "/api/bootstrap",
    admin,
    "GET",
    undefined,
    adminTag,
  );
  assert.notEqual(gained.headers.get("etag"), adminTag);
  assert(
    (await body<Bootstrap>(gained)).memberships.some(
      (m) => m.projectId === project.id && m.userId === "u-admin",
    ),
  );
  const cookie = await login("u3");
  const read = await call("/api/bootstrap", cookie, "GET", undefined, adminTag);
  const tag = read.headers.get("etag")!;
  assert.notEqual(tag, adminTag);
  assert.match(read.headers.get("cache-control") ?? "", /no-store/);
  const asSupervisor = await body<Bootstrap>(read);
  assert(!asSupervisor.projects.some((p) => p.id === project.id));
  const unchanged = await call("/api/bootstrap", cookie, "GET", undefined, tag);
  assert.equal(unchanged.status, 304);
  assert.equal(await unchanged.text(), "");
  const modules = asSupervisor.currentUser.modules ?? [...MODULES];
  try {
    await body(
      await call("/api/team/u3/modules", admin, "PATCH", {
        modules: modules.filter((m) => m !== "reports"),
      }),
    );
    const restricted = await call(
      "/api/bootstrap",
      cookie,
      "GET",
      undefined,
      tag,
    );
    assert.notEqual(restricted.headers.get("etag"), tag);
    assert(
      !(await body<Bootstrap>(restricted)).currentUser.modules?.includes(
        "reports",
      ),
    );
  } finally {
    await body(await call("/api/team/u3/modules", admin, "PATCH", { modules }));
  }
  await body(await call("/api/auth/logout", cookie, "POST", {}));
  assert.equal(
    (await call("/api/bootstrap", cookie, "GET", undefined, tag)).status,
    401,
  );
});
