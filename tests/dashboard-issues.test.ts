import assert from "node:assert/strict";
import test from "node:test";
import {
  buildIssueCharts,
  filterIssues,
  groupIssues,
  issueFilterParams,
  issueFiltersFromParams,
  issueRecordsHref,
  issueStatuses,
  projectIssues,
  summarizeIssues,
} from "../src/lib/dashboard-issues";
import { taskListFields } from "../src/lib/task-board";
import { canRequestDashboardView } from "../src/lib/dashboard-view-context";
import type { Task, User } from "../src/lib/domain";

const task: Task = {
  id: "issue",
  title: "Issue",
  description: "",
  projectId: "selected",
  companyId: "unmapped",
  createdBy: "manager",
  status: "pending",
  discipline: "Electrical",
  location: "",
  source: "excel",
  createdAt: "2026-11-01T23:30:00.000Z",
  updatedAt: "2026-11-03T09:00:00.000Z",
  version: 1,
};

function imported(
  assigneeType: "User" | "Company" | "Role",
  assignee: string,
  fields: Record<string, string | null>,
): NonNullable<Task["importData"]> {
  return {
    file: "synthetic.xlsx",
    row: 2,
    status: "Open",
    assignee,
    assigneeType,
    importedAt: task.updatedAt,
    fields,
  };
}

test("the assigned company comes from the current register, source people and firms remain distinct, and the task list shares the issue type", () => {
  const active = {
    ...task,
    companyId: "firm",
    assignedTo: "person",
    importData: imported("Company", "Original source name", {
      " Type ": "Functional",
    }),
  };
  const source = {
    ...task,
    id: "source",
    importData: imported("User", "Supplier specialist\nSupplier firm", {
      "issue type": "Commissioning constraint",
      "Root cause category": "Category only",
    }),
  };
  const role = {
    ...task,
    id: "role",
    importData: imported("Role", "Testing role", {
      "Issue owner": "Issue coordinator",
      "company name": "Company not mapped",
    }),
  };
  const rows = projectIssues(
    [active, source, role],
    [{ id: "firm", name: "Current firm name", logo: "" }],
    "selected",
    "2026-11-03",
    [
      {
        id: "person",
        name: "Current worker",
        companyId: "worker-employer",
        email: "worker@example.invalid",
        role: "worker",
      },
    ],
  );
  const byId = new Map(rows.map((row) => [row.task.id, row]));
  assert.equal(byId.get("issue")!.company, "Current firm name");
  assert.equal(byId.get("issue")!.owner, "Current worker");
  assert.equal(byId.get("source")!.owner, "Supplier specialist");
  assert.equal(byId.get("source")!.company, "Supplier firm");
  assert.equal(byId.get("source")!.cause, "");
  assert.equal(byId.get("role")!.company, "");
  assert.equal(byId.get("role")!.owner, "");
  for (const row of [active, source])
    assert.equal(taskListFields(row).type, byId.get(row.id)!.type);
});

test("issue age and creation groups use project calendar days, including offset-less workbook cells, PostgreSQL timestamps and daylight saving", () => {
  const dates = [
    ["pg", "2026-03-28 23:15:00.123456+00"],
    ["local", "2026-03-29 23:30:00"],
    ["before", "2026-03-30T00:30:00+0530"],
    ["same-day", "2026-03-30"],
    ["future", "2026-04-01"],
    ["invalid", "2026-02-30T12:00:00Z"],
    ["fallback", "no timestamp"],
    ["utc-month", "2026-03-31T22:30:00Z"],
  ];
  const rows = projectIssues(
    dates.map(([id, createdAt]) => ({
      ...task,
      id,
      createdAt,
      ...(id === "fallback"
        ? {
            importData: imported("Company", "", {
              "Created on": "2026-03-25 01:15:00",
            }),
          }
        : {}),
    })),
    [],
    "selected",
    "2026-03-30",
  );
  const byId = new Map(rows.map((row) => [row.task.id, row]));
  assert.deepEqual(
    ["pg", "local", "before"].map((id) => byId.get(id)!.age),
    [1, 1, 1],
  );
  assert.equal(byId.get("same-day")!.age, 0);
  assert.equal(byId.get("future")!.age, null);
  assert.equal(byId.get("invalid")!.month, "");
  assert.equal(byId.get("invalid")!.age, null);
  assert.equal(byId.get("fallback")!.age, 5);
  assert.equal(byId.get("utc-month")!.month, "2026-04");
  assert.equal(summarizeIssues(rows).datedOpen, 5);
  assert.equal(summarizeIssues(rows).average, 2);
});

test("every chart segment and total round-trips to its exact scoped issue records, including unrecorded fields and encoded names", () => {
  const source = imported("Company", "A & B / C", {
    Type: "P2 + test",
    "Root cause": "A / B",
  });
  const rows = projectIssues(
    [
      { ...task, id: "first", importData: source },
      { ...task, id: "second", status: "completed", importData: source },
      {
        ...task,
        id: "excluded",
        status: "not-applicable",
        createdAt: "invalid",
      },
      { ...task, id: "missing", createdAt: "invalid" },
      {
        ...task,
        id: "different-project",
        projectId: "another",
        importData: source,
      },
      {
        ...task,
        id: "tag",
        cx: { kind: "tag", assetId: "a", level: "L3", result: "untested" },
      },
    ],
    [],
    "selected",
    "2026-12-01",
  );
  for (const filters of [{}, { company: "A & B / C" }, { month: "" }]) {
    const subset = filterIssues(rows, filters);
    const charts = buildIssueCharts(subset);
    assert.equal(charts.total, subset.length);
    for (const dimension of [
      "company",
      "owner",
      "type",
      "cause",
      "month",
    ] as const) {
      assert.equal(
        charts[dimension].reduce((n, g) => n + g.total, 0),
        subset.length,
      );
      for (const group of charts[dimension])
        for (const status of [...issueStatuses, undefined]) {
          const href = new URL(
            issueRecordsHref("selected", {
              ...filters,
              [dimension]: group.value,
              status,
            }),
            "https://example.invalid",
          );
          assert.equal(href.pathname, "/overview");
          assert.equal(href.searchParams.get("projectId"), "selected");
          assert.equal(href.searchParams.get("panel"), "issues");
          assert.equal(href.hash, "#issue-records");
          const match = filterIssues(
            rows,
            issueFiltersFromParams(href.searchParams),
          );
          assert.equal(
            match.length,
            status ? group.counts[status] : group.total,
          );
          assert.deepEqual(
            match.map((row) => row.task.id),
            subset
              .filter(
                (row) =>
                  row[dimension] === group.value &&
                  (!status || row.status === status),
              )
              .map((row) => row.task.id),
          );
        }
    }
  }
  assert.equal(
    issueFilterParams({ company: "", status: undefined }).toString(),
    "issueCompany=",
  );
  assert.equal(filterIssues(rows, { status: undefined }).length, 4);
});

test("issue metrics use scoped records, project dates and recorded import dimensions", () => {
  const rows = projectIssues(
    [
      {
        ...task,
        importData: {
          file: "synthetic.xlsx",
          row: 2,
          status: "Open",
          assignee: "Recorded installer",
          assigneeType: "Company",
          importedAt: task.updatedAt,
          fields: { Type: "Functional", " Root Cause ": "Configuration" },
        },
      },
      { ...task, id: "closed", status: "completed" },
      {
        ...task,
        id: "excluded",
        status: "not-applicable",
        createdAt: "invalid",
      },
      { ...task, id: "undated", createdAt: "invalid" },
      { ...task, id: "another", projectId: "another" },
      { ...task, id: "manual-task", source: "manual" },
    ],
    [{ id: "unmapped", name: "Company not mapped", logo: "" }],
    "selected",
    "2026-11-23",
  );
  assert.deepEqual(summarizeIssues(rows), {
    counts: { open: 2, closed: 1, notApplicable: 1 },
    datedOpen: 1,
    average: 21,
  });
  assert.deepEqual(
    groupIssues(rows, "month").map(({ value, total }) => [value, total]),
    [
      ["2026-11", 2],
      ["", 2],
    ],
  );
  assert.deepEqual(
    filterIssues(rows, {
      company: "Recorded installer",
      type: "Functional",
      cause: "Configuration",
    }).map(({ task }) => task.id),
    ["issue"],
  );
  assert.equal(filterIssues(rows, { company: "", type: "" }).length, 3);
});

test("the Issues view requires permission to read the underlying task records", () => {
  const manager: User = {
    id: "manager",
    companyId: "company",
    name: "Manager",
    email: "demo@example.invalid",
    role: "manager",
    modules: ["dashboard"],
  };
  const view = { kind: "issues" } as const;
  assert.equal(canRequestDashboardView(manager, view), false);
  assert.equal(
    canRequestDashboardView(
      { ...manager, modules: ["reports", "tasks"] },
      view,
    ),
    true,
  );
  assert.equal(
    canRequestDashboardView(
      { ...manager, role: "worker", modules: ["dashboard", "tasks"] },
      view,
    ),
    false,
  );
});
