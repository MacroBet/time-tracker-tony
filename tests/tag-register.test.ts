import assert from "node:assert/strict";
import test from "node:test";
import {
  commissioning,
  type Asset,
  type CommissioningTask,
} from "../src/lib/commissioning";
import { emptyChecksheetState } from "../src/lib/checksheets";
import type { Project, Task, User } from "../src/lib/domain";
import {
  buildTagRegister,
  configuredTagColours,
  canReadTagRegister,
  matchesTagColour,
  tagColourName,
  tagRegisterFilters,
  tagRegisterHref,
  unassignedTagOwner,
  unconfiguredTagColour,
} from "../src/lib/tag-register";

const asset = (id: string, levels: Asset["levels"] = ["L2"]): Asset => ({
  id,
  name: id,
  location: "North",
  vendor: "Mercury",
  area: "Hall 1",
  equipmentType: "Pump",
  owner: "Equipment company",
  levels,
});
const project = (assets: Asset[]): Project => ({
  id: "p",
  name: "Demo",
  location: "Site",
  companyId: "c",
  commissioning: {
    ...commissioning(),
    assets,
    config: {
      priorities: [],
      levels: ["L2", "L3", "L4"],
      phasePresentation: {
        L2: { label: "Delivery", color: "#E4C820" },
        L3: { label: "Install", color: "#e4c820" },
      },
    },
  },
});
function tag(
  id: string,
  status: Task["status"],
  cx: Partial<CommissioningTask> = {},
): Task {
  return {
    id: `tag-${id}`,
    projectId: "p",
    companyId: "c",
    title: id,
    description: "",
    source: "manual",
    discipline: "",
    location: "",
    createdBy: "admin",
    assignedTo: "worker",
    createdAt: "2026-01-01",
    updatedAt: "2026-01-01",
    version: 1,
    status,
    cx: { kind: "tag", assetId: id, level: "L2", result: "untested", ...cx },
  };
}
test("one applicable asset tag per workflow status, with a retained unconfirmed population", () => {
  const p = project(
    [
      "todo",
      "started",
      "progress",
      "test",
      "signed",
      "legacy",
      "returned",
      "blocked",
      "missing",
      "NA",
    ].map((id) => asset(id)),
  );
  const tasks = [
    tag("todo", "pending"),
    tag("started", "in-progress"),
    tag("progress", "pending", { progress: 23 }),
    tag("test", "pending", { result: "passed" }),
    tag("signed", "completed", { tagReview: "approved" }),
    tag("legacy", "completed"),
    tag("returned", "completed", { tagReview: "approved-comments" }),
    tag("blocked", "blocked"),
    tag("NA", "not-applicable"),
    { ...tag("missing", "completed"), projectId: "other" },
  ];
  const full = buildTagRegister(p, tasks);
  assert.deepEqual(full.counts, {
    total: 9,
    open: 7,
    "not-started": 1,
    started: 1,
    "in-progress": 3,
    approved: 2,
    missing: 2,
  });
  assert.deepEqual(full.owners, [
    { id: "worker", count: 8, open: 6 },
    { id: unassignedTagOwner, count: 1, open: 1 },
  ]);
  assert.deepEqual(
    buildTagRegister(p, tasks, { status: "started" }).rows.map(
      (r) => r.asset.id,
    ),
    ["started"],
  );
  assert.deepEqual(
    buildTagRegister(p, tasks, {
      owner: unassignedTagOwner,
      status: "open",
    }).rows.map((r) => r.asset.id),
    ["missing"],
  );
  assert.equal(
    buildTagRegister(p, tasks, { owner: "Mercury" }).counts.total,
    0,
  );
  assert.equal(
    buildTagRegister(p, tasks, { owner: "Equipment company" }).counts.total,
    0,
  );
  assert.equal(
    buildTagRegister(p, tasks, { status: "nonexistent" }).counts.total,
    0,
  );
  assert.equal(
    buildTagRegister(p, tasks, { status: "open" }).scopeCounts.total,
    9,
  );
});

test("level, shared colour, supplier, area and owner drills reconcile exactly and survive URL transport", () => {
  const p = project([
    asset("A", ["L2", "L3", "L4"]),
    { ...asset("B"), vendor: "Others" },
  ]);
  const tasks = [tag("A", "completed"), tag("B", "pending")];
  assert.deepEqual(configuredTagColours(project([])), [
    { hex: "#e4c820", levels: ["L2", "L3"] },
  ]);
  assert.equal(
    buildTagRegister(p, tasks, { colour: "yellow" }).counts.total,
    3,
  );
  assert.deepEqual(buildTagRegister(p, tasks).colours, [
    { hex: "#e4c820", levels: ["L2", "L3"], count: 3, open: 2 },
  ]);
  assert.equal(
    buildTagRegister(p, tasks, { colour: unconfiguredTagColour }).counts.total,
    1,
  );
  const filters = {
    level: "L3",
    colour: "#E4C820",
    status: "open",
    owner: unassignedTagOwner,
    delivery: { vendor: "Mercury", area: "Hall 1" },
  };
  const url = new URL(tagRegisterHref(p.id, filters), "https://field.invalid");
  assert.equal(url.hash, "");
  assert.deepEqual(tagRegisterFilters(url.searchParams), filters);
  assert.deepEqual(
    buildTagRegister(p, tasks, tagRegisterFilters(url.searchParams)).rows.map(
      (r) => [r.asset.id, r.level],
    ),
    [["A", "L3"]],
  );
  assert.equal(
    tagRegisterFilters(new URLSearchParams("color=yellow&tag-vendor=Mercury"))
      .delivery?.vendor,
    "Mercury",
  );
  assert.equal(tagColourName("#7535ab"), "Purple");
  assert.equal(matchesTagColour("#7535ab", "yellow"), false);
  assert.equal(matchesTagColour(undefined, "red"), false);
});

test("RACI governs sign-off, documents and passing tests keep their own meaning, and task grants redact responsibility", () => {
  const p = project([asset("A"), asset("B"), asset("C")]);
  const base = {
    id: "sheet",
    assetId: "A",
    level: "L2" as const,
    total: 1,
    required: 1,
    notApplicable: 0,
    passed: 0,
    answered: 0,
    requiredAnswered: 0,
    latestOutcome: undefined,
    activeSignatures: 0,
  };
  p.commissioning!.checksheets = {
    ...emptyChecksheetState(),
    summaries: [
      {
        ...base,
        raci: { sheetId: "sheet", started: false, approvedAt: undefined },
      },
      { ...base, id: "other-sheet", answered: 1, passed: 1 },
      {
        ...base,
        assetId: "B",
        id: "document",
        documents: { dedicated: true, protected: false, steps: [] },
        answered: 1,
      },
      { ...base, assetId: "C", id: "c-sheet", answered: 1, passed: 1 },
    ],
  };
  const tasks = [tag("A", "completed", { tagReview: "approved" })];
  const expected = buildTagRegister(p, tasks);
  assert.deepEqual(
    expected.rows.map(({ status }) => status),
    ["not-started", "missing", "in-progress"],
  );
  p.commissioning!.checksheets!.summaries![0].raci!.approvedAt =
    "2026-12-03T08:30:00Z";
  const redacted = buildTagRegister(p, tasks, {}, false);
  assert.deepEqual(redacted.owners, []);
  assert.equal(redacted.counts.approved, 1);
  assert.equal(
    redacted.rows.every((r) => !r.task && !r.owner),
    true,
  );
  assert.equal(
    buildTagRegister(p, tasks, { owner: unassignedTagOwner }, false).counts
      .total,
    0,
  );
  const reader: User = {
    id: "u",
    name: "u",
    email: "",
    companyId: "c",
    role: "manager",
    modules: ["reports"],
  };
  assert.equal(canReadTagRegister(reader), true);
  assert.equal(
    canReadTagRegister({ ...reader, modules: ["commissioning"] }),
    false,
  );
  assert.equal(canReadTagRegister({ ...reader, role: "worker" }), false);
});
