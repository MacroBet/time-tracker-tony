import test from "node:test";
import assert from "node:assert/strict";
import { projectFinancialTotals } from "../src/lib/project-financials";

test("financials use the dated cumulative statement and preserve missing figures and zero", () => {
  const budget = { currency: "EUR", approvedBudget: 100 };
  assert.deepEqual(projectFinancialTotals(budget), {
    profitLoss: null,
    budgetUsed: null,
  });
  const atDate = {
    ...budget,
    financialAsOf: "2026-12-03",
    cumulativeCost: 0,
    cumulativeRevenue: 0,
  };
  assert.deepEqual(projectFinancialTotals(atDate), {
    profitLoss: 0,
    budgetUsed: 0,
  });
  assert.deepEqual(
    projectFinancialTotals({
      ...atDate,
      cumulativeCost: 120,
      cumulativeRevenue: 80,
    }),
    { profitLoss: -40, budgetUsed: 120 },
  );
  assert.deepEqual(
    projectFinancialTotals({
      ...atDate,
      approvedBudget: 0,
      cumulativeRevenue: 25,
    }),
    { profitLoss: 25, budgetUsed: null },
  );
  assert.deepEqual(
    projectFinancialTotals({
      ...atDate,
      cumulativeCost: 50,
      cumulativeRevenue: undefined,
    }),
    { profitLoss: null, budgetUsed: 50 },
  );
});
