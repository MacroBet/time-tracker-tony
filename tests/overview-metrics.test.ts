import assert from "node:assert/strict";
import test from "node:test";
import { commissioning } from "../src/lib/commissioning";
import { type User } from "../src/lib/domain";
import { defaultWorkspaceProject } from "../src/lib/recent-project";
import {
  currentOverviewMetrics,
  overviewViewer,
} from "../src/lib/overview-metrics";
import {
  buildProjectProgress,
  projectProgressPopulation,
} from "../src/lib/project-progress";

test("the first Overview read is specific to its account, company, role and module access", () => {
  const user: User = {
    id: "manager",
    name: "",
    email: "",
    companyId: "company",
    role: "manager",
    modules: ["dashboard", "reports"],
  };
  const original = overviewViewer(user);
  assert.equal(
    overviewViewer({ ...user, modules: ["reports", "dashboard"] }),
    original,
  );
  for (const change of [
    { id: "another" },
    { companyId: "other" },
    { role: "supervisor" as const },
    { modules: ["dashboard" as const] },
  ]) {
    assert.notEqual(overviewViewer({ ...user, ...change }), original);
  }
  assert.deepEqual(user.modules, ["dashboard", "reports"]);
});

test("both panels have to agree with the selected revision and local project day", () => {
  const day = "2026-12-01",
    version = 8;
  const state = { ...commissioning(), version };
  const progress = buildProjectProgress(projectProgressPopulation(state), day);
  const summary = {
    version,
    asOf: day,
    completed: 0,
    late: 0,
    areas: [],
    total: 0,
    matching: 0,
    l3: { yes: 0, no: 0, unknown: 0 },
    hasOriginal: false,
    milestones: {},
  };
  assert.equal(
    currentOverviewMetrics({ summary, progress }, version, day),
    true,
  );
  assert.equal(
    currentOverviewMetrics({ summary, progress }, version + 1, day),
    false,
  );
  assert.equal(
    currentOverviewMetrics({ summary, progress }, version, "2026-12-02"),
    false,
  );
  assert.equal(
    currentOverviewMetrics(
      {
        summary,
        progress: {
          ...progress,
          revision: { ...progress.revision, register: version - 1 },
        },
      },
      version,
      day,
    ),
    false,
  );
  assert.equal(
    currentOverviewMetrics(
      { summary: { ...summary, asOf: "2026-11-30" }, progress },
      version,
      day,
    ),
    false,
  );
});

test("server and browser select the same default within the supplied projects", () => {
  const empty = { id: "empty", name: "Empty", location: "", companyId: "demo" };
  const rich = { ...empty, id: "p-demo-rich" };
  assert.equal(defaultWorkspaceProject([empty, rich], "demo"), rich);
  assert.equal(defaultWorkspaceProject([empty, rich], "neon"), empty);
  assert.equal(defaultWorkspaceProject([empty], "demo"), empty);
  assert.equal(defaultWorkspaceProject([], "demo"), undefined);
});
