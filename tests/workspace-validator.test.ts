import assert from "node:assert/strict";
import test from "node:test";
import { emptyData, type Bootstrap } from "../src/lib/domain";
import {
  workspaceResponse,
  workspaceValidator,
} from "../src/server/workspace-validator";

const data: Bootstrap = {
  ...emptyData,
  mode: "demo",
  currentUser: {
    id: "u",
    name: "Manager",
    email: "u@example.test",
    role: "manager",
    companyId: "c",
  },
  memberships: [{ projectId: "project", userId: "u" }],
};
test("a bootstrap validator represents the complete authorised response and stores nothing between requests", async () => {
  const initial = workspaceResponse(data, null),
    token = initial.headers.get("etag")!;
  assert.equal(token, workspaceValidator(JSON.stringify(data)));
  assert.equal(initial.headers.get("cache-control"), "private, no-store");
  assert.equal(initial.headers.get("vary"), "Cookie");
  assert.deepEqual(await initial.json(), data);
  const same = workspaceResponse(structuredClone(data), token);
  assert.equal(same.status, 304);
  assert.equal(await same.text(), "");
  for (const updated of [
    { ...data, currentUser: { ...data.currentUser, id: "other" } },
    { ...data, currentUser: { ...data.currentUser, modules: [] } },
    { ...data, memberships: [] },
    { ...data, mode: "neon" as const },
  ]) {
    const response = workspaceResponse(updated, token);
    assert.equal(response.status, 200);
    assert.notEqual(response.headers.get("etag"), token);
    assert.deepEqual(await response.json(), updated);
  }
});
