import assert from "node:assert/strict";
import test from "node:test";
import {
  managerDashboardIndicators,
  projectRiskExposure,
  projectControlStatus,
  projectScheduleDelays,
} from "../src/lib/dashboard-indicators";
import type {
  ProjectFinancials,
  ProjectGovernanceEntry,
} from "../src/lib/project-details";

const date = "2026-12-04";
const inputs = {
  progress: {
    actualToday: 40,
    actualCoveragePartial: false,
    completedWithoutActualDate: 0,
    sourceUnavailable: false,
    total: 10,
    asOf: date,
  },
  members: 8,
  canReadCosts: true,
  profile: {
    canReadFinancials: true,
    details: {
      financialAsOf: "2026-11-30",
      currency: "EUR",
      approvedBudget: 400,
      cumulativeCost: 150,
    },
  },
};
const risk = (
  id: string,
  patch: Partial<ProjectGovernanceEntry> = {},
): ProjectGovernanceEntry => ({
  id,
  kind: "risk",
  title: id,
  status: "open",
  ...patch,
});
test("project control reads four distinct sources and keeps overdue activities scoped to the working schedule", () => {
  const [completion, cost, members, exposure] =
    managerDashboardIndicators(inputs);
  assert.deepEqual(
    [completion.label, cost.label, members.label, exposure.label],
    ["Progress", "Budget", "Resources", "Risks"],
  );
  assert.deepEqual(
    [completion.value, cost.value, members.value, exposure.value],
    ["40%", "37.5%", "8", "0"],
  );
  assert.equal(cost.caption, "30 Nov 2026");
  assert.equal(members.caption, "Project members");
  assert.equal(exposure.caption, "No open risks");
  assert.match(completion.description, /all 10 activities/);
  const delay = projectScheduleDelays({ late: 2, asOf: date });
  assert.equal(delay.value, "2");
  assert.equal(delay.caption, "overdue activities");
  assert.match(delay.description, /before 4 Dec 2026/);
  assert.equal(
    managerDashboardIndicators({ ...inputs, members: 0 })[2].value,
    "0",
  );
  assert.equal(
    managerDashboardIndicators({ ...inputs, members: null })[2].caption,
    "Restricted",
  );
});
test("status follows connectivity, the refresh result and the availability of the visible records", () => {
  assert.equal(projectControlStatus(false, "updating", false, true), "Offline");
  assert.equal(
    projectControlStatus(true, "unavailable", true, false),
    "Unavailable",
  );
  assert.equal(projectControlStatus(true, "ready", true, true), "Unavailable");
  assert.equal(projectControlStatus(true, "updating", true, false), "Updating");
  assert.equal(projectControlStatus(true, "ready", false, false), "Updating");
  assert.equal(projectControlStatus(true, "ready", true, false), "Ready");
});
test("unavailable schedules, missing actual dates, and actual zero stay distinct", () => {
  const unavailable = managerDashboardIndicators({
    ...inputs,
    progress: { ...inputs.progress, sourceUnavailable: true },
  });
  assert.equal(unavailable[0].value, "—");
  assert.equal(projectScheduleDelays({ late: 2, asOf: date }, true).value, "—");
  const incomplete = managerDashboardIndicators({
    ...inputs,
    progress: {
      ...inputs.progress,
      actualToday: null,
      actualCoveragePartial: true,
      completedWithoutActualDate: 2,
    },
  });
  assert.equal(incomplete[0].value, "—");
  assert.equal(incomplete[0].caption, "Partial coverage");
  assert.match(incomplete[0].description, /2 completed activities/);
  const none = managerDashboardIndicators({
    ...inputs,
    progress: { ...inputs.progress, actualToday: 0 },
  });
  assert.equal(none[0].value, "0%");
  assert.equal(projectScheduleDelays({ late: 0, asOf: date }).value, "0");
});
test("costs distinguish zero, missing data, zero budget, overspend, denied access and read errors", () => {
  const figures = inputs.profile.details;
  const cost = (details: ProjectFinancials, permission = true) =>
    managerDashboardIndicators({
      ...inputs,
      profile: { canReadFinancials: permission, details },
    })[1];
  assert.equal(cost({ ...figures, cumulativeCost: 0 }).value, "0%");
  assert.equal(cost({ ...figures, cumulativeCost: 501 }).value, "125.3%");
  const veryLarge = cost({
    ...figures,
    approvedBudget: 10,
    cumulativeCost: 150_000,
  });
  assert.equal(veryLarge.shortValue?.toUpperCase(), "1.5M%");
  assert.equal(veryLarge.value, "1,500,000%");
  assert.equal(cost({ ...figures, approvedBudget: 0 }).value, "—");
  assert.equal(
    cost({ ...figures, financialAsOf: undefined }).caption,
    "Figures needed",
  );
  assert.equal(cost(figures, false).caption, "Restricted");
  assert.equal(
    managerDashboardIndicators({ ...inputs, canReadCosts: false })[1].value,
    "—",
  );
  const badRead = managerDashboardIndicators({
    ...inputs,
    profileError: "Read failed",
  });
  assert.deepEqual([badRead[1].value, badRead[3].value], ["—", "—"]);
});
test("open risk bands use probability times impact, ignore decisions/closed risks and identify unrated records", () => {
  const levels = ["Low", "Medium", "High"] as const;
  const matrix = [
    ["Low", "Low", "Medium"],
    ["Low", "Medium", "High"],
    ["Medium", "High", "High"],
  ];
  levels.forEach((probability, r) =>
    levels.forEach((impact, c) => {
      assert.equal(
        projectRiskExposure([risk("R", { probability, impact })]).band,
        matrix[r][c],
      );
    }),
  );
  const partial = [
    risk("unrated", { probability: "High" }),
    risk("rated", { probability: "Low", impact: "Medium" }),
    risk("closed", { status: "closed", probability: "High", impact: "High" }),
    risk("D1", { kind: "decision", probability: "High", impact: "High" }),
  ];
  assert.deepEqual(projectRiskExposure(partial), {
    band: "Low",
    rated: 1,
    open: 2,
  });
  const exposure = (governance: ProjectGovernanceEntry[]) =>
    managerDashboardIndicators({
      ...inputs,
      profile: { ...inputs.profile, details: { governance } },
    })[3];
  assert.equal(exposure(partial).caption, "Low · 1/2 rated");
  assert.equal(exposure(partial).value, "2");
  assert.equal(exposure([risk("open")]).value, "1");
  assert.equal(exposure([risk("open")]).caption, "N/A · unrated");
  assert.equal(exposure([]).value, "0");
  assert.equal(
    managerDashboardIndicators({ ...inputs, profile: null })[3].value,
    "—",
  );
});
