import type { ProjectFinancials } from "./project-details";

export function projectFinancialTotals(details: ProjectFinancials) {
  const {
    approvedBudget,
    currency,
    cumulativeRevenue,
    cumulativeCost,
    financialAsOf,
  } = details;
  if (!currency || !financialAsOf || cumulativeCost == null)
    return { profitLoss: null, budgetUsed: null };
  return {
    profitLoss:
      cumulativeRevenue == null ? null : cumulativeRevenue - cumulativeCost,
    budgetUsed:
      approvedBudget != null && approvedBudget > 0
        ? (cumulativeCost / approvedBudget) * 100
        : null,
  };
}
