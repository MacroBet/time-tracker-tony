import { createHash } from "node:crypto";
import { z } from "zod";
import type { User } from "@/lib/domain";
import {
  projectFinancialKeys,
  projectPriorities,
  projectStatuses,
  riskRatings,
  type ProjectDetails,
  type ProjectDetailsRecord,
} from "@/lib/project-details";
import type { ProjectAuditEvent } from "@/lib/project-audit";

const shortText = z.string().trim().min(1).max(200).optional();
const longText = z.string().trim().min(1).max(2000).optional();
const date = z.iso.date().optional();
export const briefFields = z.strictObject({
  client: shortText,
  sponsor: shortText,
  projectManager: shortText,
  description: longText,
  status: z.enum(projectStatuses).optional(),
  priority: z.enum(projectPriorities).optional(),
  proposedStart: date,
  targetCompletion: date,
});
const validDates = (v: { proposedStart?: string; targetCompletion?: string }) =>
  !v.proposedStart ||
  !v.targetCompletion ||
  v.targetCompletion >= v.proposedStart;
const dateError = {
  path: ["targetCompletion"],
  message: "Target completion must be on or after the proposed start date.",
};
export const initialProjectBrief = briefFields.refine(validDates, dateError);
const scopeFields = z.strictObject({
  objectives: longText,
  scope: longText,
  deliverables: longText,
  acceptanceCriteria: longText,
  requirements: longText,
  exclusions: longText,
  assumptions: longText,
  constraints: longText,
  reportingRequirements: longText,
});
const money = z.number().nonnegative().max(999_999_999_999_999).optional();
const currencyCodes = new Set(Intl.supportedValuesOf("currency"));
const financialFields = z
  .strictObject({
    approvedBudget: money,
    cumulativeRevenue: money,
    cumulativeCost: money,
    financialAsOf: date,
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .refine(
        (code) => currencyCodes.has(code),
        "Enter an ISO reporting currency such as EUR, GBP or USD.",
      )
      .optional(),
  })
  .superRefine((v, ctx) => {
    const hasActual =
      v.cumulativeRevenue !== undefined ||
      v.cumulativeCost !== undefined ||
      v.financialAsOf !== undefined;
    if ((hasActual || v.approvedBudget !== undefined) && !v.currency)
      ctx.addIssue({
        code: "custom",
        path: ["currency"],
        message: "Choose a reporting currency for these amounts.",
      });
    if (
      hasActual &&
      (v.cumulativeRevenue === undefined ||
        v.cumulativeCost === undefined ||
        !v.financialAsOf)
    )
      ctx.addIssue({
        code: "custom",
        path: ["financialAsOf"],
        message:
          "Enter cumulative revenue, cumulative cost and their reporting date together, or clear all three.",
      });
  });
const governanceEntry = z
  .strictObject({
    id: z.uuid(),
    kind: z.enum(["risk", "decision"]),
    status: z.enum(["open", "closed"]),
    title: z.string().trim().min(2).max(200),
    owner: shortText,
    due: date,
    response: longText,
    probability: z.enum(riskRatings).optional(),
    impact: z.enum(riskRatings).optional(),
  })
  .refine(
    (entry) => entry.kind === "risk" || (!entry.probability && !entry.impact),
    "Probability and impact apply to risks.",
  );
const requestFields = {
  expectedVersion: z.number().int().min(0).max(2_147_483_646),
  requestId: z.uuid(),
};
export const projectDetailsInput = z
  .discriminatedUnion("section", [
    z.strictObject({
      ...requestFields,
      section: z.literal("project"),
      expectedName: z.string().min(1).max(150),
      renameReason: z.string().trim().min(10).max(1000).optional(),
      values: briefFields
        .extend({
          name: z.string().trim().min(3).max(150),
          location: z.string().trim().min(2).max(200),
        })
        .refine(validDates, dateError),
    }),
    z.strictObject({
      ...requestFields,
      section: z.literal("scope"),
      values: scopeFields,
    }),
    z.strictObject({
      ...requestFields,
      section: z.literal("governance"),
      values: governanceEntry,
    }),
    z.strictObject({
      ...requestFields,
      section: z.literal("financials"),
      confirmCurrencyChange: z.boolean().optional(),
      values: financialFields,
    }),
  ])
  .refine(
    (v) =>
      v.section !== "project" ||
      v.values.name === v.expectedName ||
      Boolean(v.renameReason),
    {
      path: ["renameReason"],
      message: "Record the reason for changing the FieldTrack project name.",
    },
  );
export type ProjectDetailsInput = z.infer<typeof projectDetailsInput>;
export type StoredDetails = { version: number; details: ProjectDetails };
export type ProfileAudit = ProjectAuditEvent & { requestHash?: string };

export const profileHash = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

export function projectDetailsEvent(
  user: User,
  project: ProjectDetailsRecord,
  input: ProjectDetailsInput,
): ProfileAudit {
  const sectionName = {
    project: "Project brief",
    scope: "Scope and deliverables",
    financials: "Financials",
    governance: "Risks and decisions",
  }[input.section];
  const note =
    input.section === "project" && input.values.name !== input.expectedName
      ? ` FieldTrack name changed from ${input.expectedName} to ${input.values.name}. Reason: ${input.renameReason}`
      : input.section === "governance"
        ? ` ${input.values.kind === "risk" ? "Risk" : "Decision"}: ${input.values.title} (${input.values.status}).`
        : "";
  return {
    id: `project:details:${user.id}:${input.requestId}`,
    at: new Date().toISOString(),
    actor: user.name,
    action: "edit",
    label: "Project details updated",
    object: project.name,
    detail: `${sectionName} confirmed in Project Details. Revision ${input.expectedVersion + 1}.${note}`,
    requestHash: profileHash(input),
  };
}

/** Replace the edited section, retaining values belonging to the other sections. */
export function applyProjectDetails(
  current: ProjectDetailsRecord,
  input: ProjectDetailsInput,
): StoredDetails {
  const details = { ...current.details };
  if (input.section === "project") {
    for (const key of briefFields.keyof().options) delete details[key];
    Object.assign(details, briefFields.strip().parse(input.values));
  } else if (input.section === "scope") {
    for (const key of scopeFields.keyof().options) delete details[key];
    Object.assign(details, input.values);
  } else if (input.section === "governance") {
    const entries = current.details.governance ?? [];
    details.governance = entries.some((e) => e.id === input.values.id)
      ? entries.map((e) => (e.id === input.values.id ? input.values : e))
      : [...entries, input.values];
  } else {
    for (const key of projectFinancialKeys) delete details[key];
    Object.assign(details, input.values);
  }
  return { version: input.expectedVersion + 1, details };
}
export function currencyChangeNeedsConfirmation(
  current: ProjectDetails,
  next: ProjectDetails,
) {
  return (
    !!current.currency &&
    !!next.currency &&
    current.currency !== next.currency &&
    [
      current.approvedBudget,
      current.cumulativeRevenue,
      current.cumulativeCost,
    ].some((v) => v !== undefined) &&
    [next.approvedBudget, next.cumulativeRevenue, next.cumulativeCost].some(
      (v) => v !== undefined,
    )
  );
}
