import assert from "node:assert/strict";
import test from "node:test";
import type { Task } from "../src/lib/domain";
import type {
  ProjectDetailsRecord,
  ProjectGovernanceEntry,
} from "../src/lib/project-details";
import { dashboardPriorities } from "../src/lib/dashboard-priorities";

const risk = (
  id: string,
  fields: Partial<ProjectGovernanceEntry> = {},
): ProjectGovernanceEntry => ({
  id,
  kind: "risk",
  title: id,
  status: "open",
  ...fields,
});
const profile = (entries: ProjectGovernanceEntry[]): ProjectDetailsRecord => ({
  id: "p",
  name: "Riverside",
  location: "",
  companyId: "company",
  version: 1,
  canEdit: false,
  canReadFinancials: false,
  details: { governance: entries },
});
const issue = (id: string, fields: Partial<Task> = {}): Task => ({
  id,
  projectId: "p",
  companyId: "company",
  title: id,
  description: "",
  discipline: "",
  location: "",
  createdBy: "u",
  status: "pending",
  source: "manual",
  cx: { kind: "issue", result: "untested" },
  createdAt: "",
  updatedAt: "",
  version: 1,
  ...fields,
});

test("top five compare saved risk exposure and issue priority, then recorded deadline, with stable drilldowns", () => {
  const risks = profile([
    risk("high/a", {
      impact: "High",
      probability: "Medium",
      due: "2026-12-05",
    }),
    risk("medium", { impact: "High", probability: "Low", due: "2026-12-02" }),
    risk("invalid-day", {
      impact: "High",
      probability: "Low",
      due: "2026-02-31",
    }),
    risk("only-impact", { impact: "High", due: "2026-12-01" }),
  ]);
  const issues = [
    issue("repair/valve", {
      priority: "P1",
      scheduleDueDate: "2026-12-04",
      dueDate: "2026-12-07",
    }),
    issue("design", { priority: "P2" }),
    issue("touch-up", { priority: "P4" }),
  ];
  const result = dashboardPriorities("p", risks, issues);
  assert.equal(result.total, 7);
  assert.deepEqual(
    result.rows.map((row) => [row.id, row.rating]),
    [
      ["repair/valve", "P1"],
      ["high/a", "High"],
      ["design", "P2"],
      ["medium", "Medium"],
      ["invalid-day", "Medium"],
    ],
  );
  assert.equal(result.rows[0].due, "2026-12-04");
  assert.equal(result.rows[0].href, "/tasks/repair%2Fvalve?projectId=p");
  const target = new URL(result.rows[1].href, "https://localhost");
  assert.deepEqual(Object.fromEntries(target.searchParams), {
    projectId: "p",
    panel: "governance",
    register: "risk",
    entry: "high/a",
  });
  assert.equal(target.hash, "#governance");
  assert.equal(result.rows[4].due, undefined);
  assert.deepEqual(
    dashboardPriorities(
      "p",
      {
        ...risks,
        details: { governance: [...risks.details.governance!].reverse() },
      },
      [...issues].reverse(),
    ),
    result,
  );
});

test("only open in-scope risks and operational issues count; unrated, closed, decisions and unavailable sources stay distinct", () => {
  const risks = profile([
    risk("Open"),
    risk("Closed", { status: "closed" }),
    risk("Decision", { kind: "decision" }),
  ]);
  const issues = [
    issue("Recorded", { source: "bim360", cx: undefined }),
    issue("Closed", { status: "completed" }),
    issue("Not applicable", { status: "not-applicable" }),
    issue("Other project", { projectId: "q" }),
    issue("Plain on-site task", { cx: undefined }),
  ];
  const result = dashboardPriorities("p", risks, issues);
  assert.deepEqual(
    result.rows.map((row) => [row.title, row.kind, row.rating]),
    [
      ["Open", "Risk", "Unrated"],
      ["Recorded", "Issue", "Unrated"],
    ],
  );
  assert.deepEqual(dashboardPriorities("q", risks), { total: 0, rows: [] });
  assert.deepEqual(dashboardPriorities("p", null, []), { total: 0, rows: [] });
});
