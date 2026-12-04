"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { projectFinancialTotals } from "@/lib/project-financials";
import {
  canReadProjectDetails,
  canReadProjectFinancials,
} from "@/lib/project-details";
import { ProjectGovernance } from "./ProjectGovernance";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";
import { useProjectDetailsRecord } from "./useProjectDetailsRecord";
import { ProjectFinancialEditor } from "./ProjectFinancialEditor";
import WorkspaceLink from "./WorkspaceLink";

export function DashboardProjectRecord({
  projectId,
  version,
  section,
}: {
  projectId: string;
  version: number;
  section: "financials" | "governance";
}) {
  const { currentUser, isOnline } = useApp();
  const allowed =
    section === "governance"
      ? canReadProjectDetails(currentUser)
      : canReadProjectFinancials(currentUser);
  const { profile, error, reload, onSaved } = useProjectDetailsRecord(
    projectId,
    allowed,
    version,
  );
  const [editing, setEditing] = useState(false);
  if (error)
    return (
      <p role="alert">
        {error}{" "}
        <Button variant="link" onClick={reload}>
          Try again
        </Button>
      </p>
    );
  if (!profile) return <p role="status">Loading project records…</p>;
  if (section === "governance")
    return <ProjectGovernance profile={profile} onSaved={onSaved} />;
  if (!profile.canReadFinancials)
    return <p role="alert">Financials are unavailable for this account.</p>;
  const { details } = profile;
  const { profitLoss, budgetUsed } = projectFinancialTotals(details);
  const money = (value: number | null | undefined) =>
    value == null || !details.currency
      ? "—"
      : new Intl.NumberFormat("en-GB", {
          style: "currency",
          currency: details.currency,
          currencyDisplay: "code",
        }).format(value);
  return (
    <section aria-label="Project financials" className="max-w-3xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h2 className="text-xl font-semibold">Profit and loss to date</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {details.financialAsOf
              ? `Reported through ${details.financialAsOf}`
              : "No financial statement recorded"}
          </p>
        </div>
        {!editing && (
          <Button
            variant="outline"
            disabled={!profile.canEdit || !isOnline}
            onClick={() => setEditing(true)}
          >
            <Pencil size={15} aria-hidden />
            Edit figures
          </Button>
        )}
      </header>
      {editing && profile.canEdit ? (
        <ProjectFinancialEditor
          profile={profile}
          onCancel={() => setEditing(false)}
          onSaved={(result) => {
            onSaved(result);
            setEditing(false);
          }}
        />
      ) : (
        <>
          <dl className="divide-y divide-border">
            {[
              ["Revenue to date", money(details.cumulativeRevenue)],
              ["Costs to date", money(details.cumulativeCost)],
              ["Profit / loss", money(profitLoss)],
              ["Approved budget", money(details.approvedBudget)],
              [
                "Budget used",
                budgetUsed === null
                  ? "—"
                  : `${budgetUsed.toLocaleString("en-GB", { maximumFractionDigits: 1 })}%`,
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className={`flex flex-wrap items-baseline justify-between gap-x-3 py-3 ${label === "Profit / loss" ? "text-lg font-semibold" : "text-sm"}`}
              >
                <dt>{label}</dt>
                <dd className="tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-muted-foreground">
            {profitLoss == null
              ? "Record cumulative revenue, costs and the statement date in Project Details."
              : "Profit or loss uses recorded revenue less recorded costs. Budget used compares those costs with the approved budget."}
          </p>
          <WorkspaceLink
            href={`/project-details?projectId=${encodeURIComponent(projectId)}#financials`}
            className="inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4"
          >
            Project Details
          </WorkspaceLink>
        </>
      )}
    </section>
  );
}
