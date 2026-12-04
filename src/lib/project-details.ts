import type { Project, User } from "./domain";
import { canManage, hasModule } from "./module-access";

export const projectStatuses = [
  "Proposed",
  "Active",
  "On hold",
  "Completed",
  "Cancelled",
] as const;
export const projectPriorities = ["Low", "Normal", "High", "Critical"] as const;

export interface ProjectBrief {
  client?: string;
  sponsor?: string;
  projectManager?: string;
  description?: string;
  status?: (typeof projectStatuses)[number];
  priority?: (typeof projectPriorities)[number];
  proposedStart?: string;
  targetCompletion?: string;
}
export interface ProjectScope {
  objectives?: string;
  scope?: string;
  deliverables?: string;
  acceptanceCriteria?: string;
  requirements?: string;
  exclusions?: string;
  assumptions?: string;
  constraints?: string;
  reportingRequirements?: string;
}
export interface ProjectFinancials {
  approvedBudget?: number;
  currency?: string;
  cumulativeRevenue?: number;
  cumulativeCost?: number;
  financialAsOf?: string;
}
export type ProjectDetails = ProjectBrief &
  ProjectScope &
  ProjectFinancials & { governance?: ProjectGovernanceEntry[] };
export type ProjectDetailsRecord = Pick<
  Project,
  "id" | "name" | "location" | "companyId"
> & {
  version: number;
  details: ProjectDetails;
  canEdit: boolean;
  canReadFinancials: boolean;
};
export const canReadProjectDetails = (user: User) =>
  canManage(user) &&
  (hasModule(user, "dashboard") ||
    hasModule(user, "commissioning") ||
    hasModule(user, "reports"));
export const canReadProjectFinancials = (user: User) =>
  canReadProjectDetails(user) &&
  (user.role === "manager" || user.role === "admin");

export const projectFinancialKeys = [
  "approvedBudget",
  "currency",
  "cumulativeRevenue",
  "cumulativeCost",
  "financialAsOf",
] as const;

export const riskRatings = ["Low", "Medium", "High"] as const;
export type ProjectGovernanceEntry = {
  id: string;
  kind: "risk" | "decision";
  title: string;
  status: "open" | "closed";
  owner?: string;
  due?: string;
  response?: string;
  probability?: (typeof riskRatings)[number];
  impact?: (typeof riskRatings)[number];
};
