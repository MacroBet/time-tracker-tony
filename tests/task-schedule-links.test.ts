import assert from "node:assert/strict";
import test from "node:test";
import { commissioning } from "../src/lib/commissioning";
import type { Task } from "../src/lib/domain";
import {
  indexSourceProgramme,
  matchingScheduleActivities,
} from "../src/lib/programme-source";
import { scheduleRegister } from "../src/lib/schedule-register";
import { taskListFields } from "../src/lib/task-board";
import {
  taskScheduleHref,
  taskScheduleLinks,
  taskScheduleTarget,
} from "../src/lib/task-schedule-links";

const hash = "a".repeat(64);
const source = indexSourceProgramme({
  format: "p6-xer-v1",
  source: { fileName: "test.xer", sha256: hash, header: "", encoding: "utf-8" },
  tables: {
    TASK: {
      fields: ["task_id", "task_code", "task_name", "early_end_date"],
      rows: [
        ["p6:1", "A/1", "Witness test", "2026-12-01"],
        ["p6:2", "A/1", "Witness test", "2026-12-05"],
        ["p6:3", "A/10", "Witness test 2", "2026-12-01"],
      ],
      lines: [4, 5, 6],
    },
  },
});
const state = commissioning();
state.schedule = [{ activityId: "A/1", name: "Witness test" }];
const register = scheduleRegister(state, source);
const task = (ref?: string, id = "t"): Task => ({
  id,
  projectId: "project x",
  title: "Witness test",
  description: "",
  companyId: "c",
  createdBy: "u",
  status: "pending",
  discipline: "Mechanical",
  location: "North",
  source: "manual",
  createdAt: "",
  updatedAt: "",
  version: 1,
  cx: { kind: "task", activityId: ref, result: "untested" },
});
test("exact Gantt links use the project and canonical working record, irrespective of matching codes, titles, prefixes or pagination", () => {
  const identity = "source:" + hash + ":p6:2";
  const refs = [
    "A/1",
    "managed:A/1",
    identity,
    "A/10",
    "source:" + "b".repeat(64) + ":p6:2",
    "Absent",
  ];
  const links = taskScheduleLinks(register, refs);
  assert.equal(links.references["A/1"].status, "ambiguous");
  assert.equal(links.references[refs[4]].status, "missing");
  assert.equal(links.references.Absent.status, "missing");
  assert.equal(
    taskScheduleTarget({ ...task(), externalId: "A/10" }, links).status,
    "unlinked",
  );
  assert.equal(taskScheduleTarget(task("toString"), links).status, "missing");
  for (const [ref, id, basis] of [
    ["managed:A/1", "managed:A/1", "Managed"],
    [identity, "p6:2", "P6"],
    ["A/10", "p6:3", "P6"],
  ]) {
    const target = taskScheduleTarget(task(ref), links);
    assert(target.status === "linked");
    assert.equal(target.basis, basis);
    const url = new URL(
      taskScheduleHref("project x", target.identity),
      "https://test.invalid",
    );
    assert.equal(url.searchParams.get("projectId"), "project x");
    assert.deepEqual(
      matchingScheduleActivities(register, {
        focus: url.searchParams.get("focus")!,
      }).map((row) => row.internalId),
      [id],
    );
  }
  assert.deepEqual(
    matchingScheduleActivities(register, {
      focus: "source:" + "b".repeat(64) + ":p6:2",
    }),
    [],
  );
});
test("a working addition links through its explicitly recorded task ID, preserving missing or conflicting mappings", () => {
  const current = commissioning();
  current.schedule = [{ activityId: "FT1", name: "Fan test" }];
  current.workingSchedule = {
    sourceSha256: "managed",
    revision: 1,
    activityPatches: [],
    addedLinks: [],
    removedLinkIds: [],
    receipts: [],
    addedActivities: [
      {
        taskId: "created",
        activityId: "FT1",
        internalId: "added-id",
        name: "Fan test",
        assetId: "fan",
        finish: "2026-12-01",
        createdAt: "2026-11-30T00:00:00.000Z",
        createdBy: "u",
      },
    ],
  };
  const links = taskScheduleLinks(
    scheduleRegister(current),
    ["FT1", "changed"],
    current.workingSchedule.addedActivities,
  );
  const linked = taskScheduleTarget(task(undefined, "created"), links);
  assert(linked.status === "linked");
  assert.equal(linked.identity, "managed:FT1");
  assert.equal(
    taskScheduleTarget(task("changed", "created"), links).status,
    "ambiguous",
  );
  assert.equal(
    taskScheduleTarget(task(undefined, "other"), links).status,
    "unlinked",
  );
  current.schedule.push({ ...current.schedule[0] });
  const duplicate = taskScheduleLinks(scheduleRegister(current), [
    "managed:FT1",
    "FT1",
  ]);
  assert.equal(duplicate.references["managed:FT1"].status, "ambiguous");
  assert.equal(duplicate.references.FT1.status, "ambiguous");
});
test("task types and trade follow source values, with discipline and workflow kind as labelled fallbacks", () => {
  const row = task();
  assert.deepEqual(taskListFields(row), { type: "Task", trade: "Mechanical" });
  row.importData = {
    file: "sample",
    row: 1,
    status: "",
    assignee: "",
    assigneeType: "User",
    importedAt: "",
    fields: { " Task Type ": " Commissioning ", TRADE: " HVAC " },
  };
  assert.deepEqual(taskListFields(row), {
    type: "Commissioning",
    trade: "HVAC",
  });
});
