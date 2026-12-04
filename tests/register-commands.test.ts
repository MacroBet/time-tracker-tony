import assert from "node:assert/strict";
import test from "node:test";
import { createDemoData } from "../src/lib/demo-data";
import { canFollowAssistantLink } from "../src/lib/assistant-link-access";
import { commissioning } from "../src/lib/commissioning";
import { parseRegisterCommand } from "../src/lib/register-commands";
import { registerCommandResult } from "../src/lib/register-command-results";
import type { Task } from "../src/lib/domain";

function fixture() {
  const data = createDemoData(new Date("2026-12-04T12:00:00Z"));
  const project = data.projects[0],
    state = commissioning(project);
  project.commissioning = {
    ...state,
    config: {
      ...state.config,
      levels: ["L2", "L3"],
      phasePresentation: {
        L2: { label: "Delivery", color: "#f9d400" },
        L3: { label: "Install", color: "#154f72" },
      },
    },
    assets: [
      {
        id: "P1",
        name: "North pump",
        equipmentType: "Pump",
        location: "A",
        levels: ["L2", "L3"],
      },
      {
        id: "P2",
        name: "South pump",
        equipmentType: "Pump",
        location: "B",
        levels: ["L2"],
      },
    ],
  };
  const worker = data.users.find((u) => u.id === "u1")!,
    manager = data.users.find((u) => u.id === "u4")!;
  const task: Task = {
    ...data.tasks[0],
    id: "assigned-tag",
    projectId: project.id,
    assignedTo: worker.id,
    status: "in-progress",
    cx: { kind: "tag", assetId: "P1", level: "L2", result: "untested" },
  };
  data.tasks = [task];
  const request = (text: string, user = manager) => {
    const intent = parseRegisterCommand(text);
    assert(intent, text);
    return registerCommandResult(intent, project.id, user, data);
  };
  return { data, manager, project, worker, request };
}

test("native register questions and navigation keep the same colour, status, level and assignee as Tags", () => {
  const { worker, project, request } = fixture();
  const count = request("How many yellow tags?");
  assert.match(count.text, /2 tags match/);
  assert.equal(count.href, undefined);
  const owner = request(`How many open tags does ${worker.name} have?`);
  assert.match(owner.text, /1 tag matches/);
  assert.match(owner.text, /owner=u1&status=open/);
  assert.match(request("Count Mr Rossi's open tags").text, /1 tag matches/);
  const open = request(`Open yellow L2 tags assigned to ${worker.name}`);
  const url = new URL(open.href!, "https://local.invalid");
  assert.equal(url.pathname, "/tags");
  assert.equal(url.searchParams.get("projectId"), project.id);
  assert.equal(url.searchParams.get("colour"), "yellow");
  assert.equal(url.searchParams.get("owner"), worker.id);
  assert.equal(url.searchParams.get("level"), "L2");
  assert.match(
    request("How many open tags are unassigned?").text,
    /2 tags match/,
  );
  assert.match(request("Count purple tags").text, /0 tags match/);
  assert.match(request("Open L3 tag details").href!, /level=L3/);
  assert.match(request("Open Project Details").href!, /^\/project-details\?/);
  assert.match(request("Open resources").href!, /^\/resources\?projectId=/);
});

test("register resolution preserves grants, handles ambiguous people, scoped types, and unknown records", () => {
  const { worker, manager, data, project, request } = fixture();
  data.users.push({ ...worker, id: "other-member" });
  data.memberships.push({ userId: "other-member", projectId: project.id });
  assert.match(
    request(`Show open tags for ${worker.name}`).text,
    /Choose a project member/,
  );
  assert.equal(request("Open tags", worker).href, undefined);
  assert.equal(request("Open project resources", worker).href, undefined);
  assert.equal(
    request("Open assets", { ...manager, modules: ["tasks"] }).href,
    undefined,
  );
  assert.match(request("Open asset North pump").href!, /asset=P1/);
  assert.match(request("Open pump assets").href!, /type=Pump/);
  assert.match(request("Open asset type pumps").href!, /type=Pump/);
  assert.equal(request("Open asset missing reference").href, undefined);
  assert.match(request("Open chillers").text, /No saved equipment type/);
  assert(
    !canFollowAssistantLink(
      "/tags?projectId=" + project.id,
      worker,
      data.projects,
    ),
  );
  assert(
    !canFollowAssistantLink(
      "/assets?projectId=unavailable",
      manager,
      data.projects,
    ),
  );
  data.memberships = data.memberships.filter((m) => m.userId !== manager.id);
  assert.equal(request("Open tags").href, undefined);
});

test("register commands leave existing supplier reports and compound or mutating messages to their existing handlers", () => {
  for (const text of [
    "Show me tag progress by Mercury",
    "Open schedule",
    "Show my tasks",
    "Open tags then delete the task",
    "Open equipment report",
    "Show tag report",
    "Open L2 and email Tony",
    "Open the risk register",
  ])
    assert.equal(parseRegisterCommand(text), null, text);
});
