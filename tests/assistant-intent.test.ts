import test from "node:test";
import assert from "node:assert/strict";
import {
  dashboardBriefingFragment,
  dashboardBriefingIntent,
  readDashboardBriefingFragment,
} from "../src/lib/assistant-entry";
import type { User } from "../src/lib/domain";
import {
  assistantIntentScope,
  initialAssistantIntent,
  reduceAssistantIntent,
} from "../src/lib/assistant-intent";
const voice = { projectId: "A", input: "voice" as const, sourceView: true };
test("the native briefing link carries the scoped gesture across hydration and accepts only its own fragment", () => {
  const fragment = dashboardBriefingFragment("a/b", "area?North|%", 7);
  assert.deepEqual(readDashboardBriefingFragment(fragment), {
    actor: "a/b",
    project: "area?North|%",
    revision: "7",
  });
  for (const other of [
    "",
    "#main-content",
    "#project-briefing/a/b",
    "#project-briefing/a/%zz/7",
  ])
    assert.equal(readDashboardBriefingFragment(other), null);
});
test("a briefing activated before hydration is accepted only for its viewer, current project, readable modules and valid revision", () => {
  const viewer: User = {
    id: "manager",
    name: "Manager",
    email: "",
    role: "manager",
    companyId: "co",
  };
  const data = { actor: viewer.id, project: "A", revision: "0" };
  assert.deepEqual(dashboardBriefingIntent(data, viewer, "A", ["A", "B"]), {
    projectId: "A",
    input: "text",
    sourceView: false,
    briefingVersion: 0,
  });
  assert.equal(
    dashboardBriefingIntent(data, { ...viewer, id: "other" }, "A", ["A"]),
    null,
  );
  assert.equal(dashboardBriefingIntent(data, viewer, "B", ["A", "B"]), null);
  assert.equal(dashboardBriefingIntent(data, viewer, "A", ["B"]), null);
  for (const modules of [
    ["tasks", "commissioning"],
    ["dashboard", "commissioning"],
    ["dashboard", "tasks"],
  ] as const)
    assert.equal(
      dashboardBriefingIntent(data, { ...viewer, modules: [...modules] }, "A", [
        "A",
      ]),
      null,
    );
  for (const revision of [undefined, "", "-1", "3.5", "9007199254740992"])
    assert.equal(
      dashboardBriefingIntent({ ...data, revision }, viewer, "A", ["A"]),
      null,
    );
});
test("A voice gesture is consumed when leaving a project, so A to B to A stays closed until a new gesture", () => {
  let state = initialAssistantIntent("A");
  state = reduceAssistantIntent(state, {
    type: "open",
    scope: "A",
    request: voice,
  });
  assert.equal(state.request?.input, "voice");
  state = reduceAssistantIntent(state, { type: "scope", scope: "B" });
  state = reduceAssistantIntent(state, { type: "scope", scope: "A" });
  assert.equal(state.request, null);
  state = reduceAssistantIntent(state, {
    type: "open",
    scope: "A",
    request: { ...voice, input: "text" },
  });
  assert.equal(state.request?.input, "text");
  assert.equal(state.sequence, 2);
});
test("stale events cannot reopen a replaced identity/access scope and closing never replays an intent", () => {
  let state = initialAssistantIntent("A");
  state = reduceAssistantIntent(state, {
    type: "scope",
    scope: "changed-user",
  });
  assert.equal(
    reduceAssistantIntent(state, { type: "open", scope: "A", request: voice }),
    state,
  );
  state = reduceAssistantIntent(state, {
    type: "open",
    scope: "changed-user",
    request: voice,
  });
  state = reduceAssistantIntent(state, { type: "close" });
  assert.equal(state.request, null);
  assert.equal(state.sequence, 1);
});
test("project, user, role, module and membership changes each invalidate gesture scope; array order alone does not", () => {
  const user = {
      id: "u",
      role: "manager",
      modules: ["tasks", "commissioning"],
    },
    a = assistantIntentScope(user, "A", ["A", "B"]);
  assert.equal(
    assistantIntentScope(
      { ...user, modules: ["commissioning", "tasks"] },
      "A",
      ["B", "A"],
    ),
    a,
  );
  for (const changed of [
    assistantIntentScope(user, "B", ["A", "B"]),
    assistantIntentScope({ ...user, id: "other" }, "A", ["A", "B"]),
    assistantIntentScope({ ...user, role: "worker" }, "A", ["A", "B"]),
    assistantIntentScope({ ...user, modules: ["tasks"] }, "A", ["A", "B"]),
    assistantIntentScope(user, "A", ["A"]),
  ])
    assert.notEqual(changed, a);
});
