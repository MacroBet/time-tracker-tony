import assert from "node:assert/strict";
import test from "node:test";
import { createDemoData } from "../src/lib/demo-data";
import { projectResourceRoster } from "../src/lib/project-resources";

test("the resource count matches unique visible project members across companies, even without tasks", () => {
  const { users } = createDemoData(new Date("2026-12-04T12:00:00Z"));
  const memberships = [
    { projectId: "a", userId: users[0].id },
    { projectId: "a", userId: users[0].id },
    { projectId: "a", userId: users[1].id },
    { projectId: "a", userId: "unavailable-account" },
    { projectId: "b", userId: users[2].id },
  ];
  assert.deepEqual(
    new Set(projectResourceRoster("a", memberships, users).map((u) => u.id)),
    new Set([users[0].id, users[1].id]),
  );
  assert.deepEqual(projectResourceRoster("c", memberships, users), []);
});
