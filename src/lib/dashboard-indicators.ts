import type {
  ProjectDetailsRecord,
  ProjectGovernanceEntry,
} from "./project-details";
import { projectFinancialTotals } from "./project-financials";
import type { ProjectProgressSeries } from "./project-progress";

type RiskBand = "Low" | "Medium" | "High";
const riskScores: Record<RiskBand, number> = { Low: 1, Medium: 2, High: 3 };

export function projectRiskExposure(entries: ProjectGovernanceEntry[] = []) {
  const open = entries.filter(
    (entry) => entry.kind === "risk" && entry.status === "open",
  );
  const scores = open.flatMap(({ probability, impact }) =>
    probability && impact ? [riskScores[probability] * riskScores[impact]] : [],
  );
  const highest = scores.reduce(
    (maximum, score) => Math.max(maximum, score),
    0,
  );
  const band: RiskBand | null =
    highest >= 6 ? "High" : highest >= 3 ? "Medium" : highest ? "Low" : null;
  return { band, open: open.length, rated: scores.length };
}

type Indicator = {
  key: "completion" | "cost" | "resources" | "risk";
  label: string;
  value: string;
  shortValue?: string;
  caption: string;
  shortCaption?: string;
  description: string;
  tone: "emerald" | "navy" | "orange" | "red" | "muted";
  percent?: number;
};
type Inputs = {
  progress?: Pick<
    ProjectProgressSeries,
    | "actualToday"
    | "actualCoveragePartial"
    | "completedWithoutActualDate"
    | "sourceUnavailable"
    | "asOf"
    | "total"
  >;
  metricsError?: string;
  profile: Pick<ProjectDetailsRecord, "details" | "canReadFinancials"> | null;
  profileError?: string;
  canReadCosts: boolean;
  members: number | null;
};

const numeric = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const compactNumber = new Intl.NumberFormat("en-GB", {
  notation: "compact",
  maximumFractionDigits: 1,
});
function smallReadout(value: number | null, unit = "") {
  if (value === null || value < 10_000) return undefined;
  return (
    (value >= 1e15 ? value.toExponential(0) : compactNumber.format(value)) +
    unit
  );
}
const displayDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
export const indicatorDate = (date: string) =>
  displayDate.format(new Date(date + "T00:00:00Z"));

export function projectControlStatus(
  online: boolean,
  refresh: "ready" | "updating" | "unavailable",
  complete: boolean,
  failed: boolean,
) {
  if (!online) return "Offline";
  if (failed || refresh === "unavailable") return "Unavailable";
  return complete && refresh === "ready" ? "Ready" : "Updating";
}

export function projectScheduleDelays(
  summary?: { late: number; asOf: string },
  unavailable = false,
) {
  const count = !unavailable && summary ? summary.late : null;
  return {
    value: count === null ? "—" : numeric.format(count),
    shortValue: smallReadout(count),
    caption:
      count === null
        ? unavailable
          ? "Unavailable"
          : "Loading…"
        : count === 1
          ? "overdue activity"
          : "overdue activities",
    description:
      summary && !unavailable
        ? `Open activities in the working schedule with a finish before ${indicatorDate(summary.asOf)}.`
        : "Open activities with a finish before the reporting date in the working schedule.",
  };
}

export function managerDashboardIndicators({
  progress,
  members,
  metricsError,
  profile,
  profileError,
  canReadCosts,
}: Inputs): Indicator[] {
  const unavailable = Boolean(metricsError || progress?.sourceUnavailable);
  const scheduleState = unavailable ? "Unavailable" : "Loading…";
  const completion = !unavailable && progress ? progress.actualToday : null;
  const profileState = profileError ? "Unavailable" : "Loading…";
  const costAllowed = canReadCosts && (!profile || profile.canReadFinancials);
  const financials =
    costAllowed && !profileError ? profile?.details : undefined;
  const used = financials
    ? projectFinancialTotals(financials).budgetUsed
    : null;
  const risks =
    profile && !profileError
      ? projectRiskExposure(profile.details.governance)
      : null;
  const partial = risks && risks.rated < risks.open;
  return [
    {
      key: "completion",
      label: "Progress",
      value: completion === null ? "—" : numeric.format(completion) + "%",
      percent: completion ?? undefined,
      tone: completion === null ? "muted" : "emerald",
      caption:
        !progress || unavailable
          ? scheduleState
          : !progress.total
            ? "No activities"
            : progress.actualCoveragePartial
              ? "Partial coverage"
              : "Recorded finishes",
      shortCaption:
        progress?.total && !unavailable && !progress.actualCoveragePartial
          ? "Recorded"
          : undefined,
      description:
        progress && !unavailable
          ? `Activities with an actual finish on or before ${indicatorDate(progress.asOf)}, divided by all ${numeric.format(progress.total)} activities. Each activity has equal weight.${progress.actualCoveragePartial ? ` ${progress.completedWithoutActualDate} completed activities have no recorded finish date.` : ""}`
          : "Recorded activity finish dates in the working programme.",
    },
    {
      key: "cost",
      label: "Budget",
      value: used === null ? "—" : numeric.format(used) + "%",
      shortValue: smallReadout(used, "%"),
      percent: used ?? undefined,
      tone: used === null ? "muted" : used > 100 ? "orange" : "navy",
      caption: !costAllowed
        ? "Restricted"
        : !profile || profileError
          ? profileState
          : used === null || !financials?.financialAsOf
            ? "Figures needed"
            : indicatorDate(financials.financialAsOf),
      shortCaption:
        used !== null && financials?.financialAsOf
          ? indicatorDate(financials.financialAsOf).replace(/ \d{4}$/, "")
          : undefined,
      description: !costAllowed
        ? "Financial figures are available to project managers and administrators."
        : "Cumulative actual cost divided by the approved budget, using the currency and reporting date saved in Project details.",
    },
    {
      key: "resources",
      label: "Resources",
      value: members === null ? "—" : numeric.format(members),
      shortValue: smallReadout(members),
      caption:
        members === null
          ? "Restricted"
          : members === 1
            ? "Project member"
            : "Project members",
      shortCaption:
        members === null ? undefined : members === 1 ? "Member" : "Members",
      description:
        members === null
          ? "The Resources view requires access to the project team."
          : "Distinct people with a visible account and a membership in this project. The Resources view lists the same people.",
      tone: members === null ? "muted" : "navy",
    },
    {
      key: "risk",
      label: "Risks",
      value: risks ? numeric.format(risks.open) : "—",
      shortValue: smallReadout(risks?.open ?? null),
      tone: !risks?.band
        ? "muted"
        : risks.band === "High"
          ? "red"
          : risks.band === "Medium"
            ? "orange"
            : "emerald",
      caption: !risks
        ? profileState
        : !risks.open
          ? "No open risks"
          : !risks.band
            ? "N/A · unrated"
            : partial
              ? `${risks.band} · ${risks.rated}/${risks.open} rated`
              : `${risks.band} risk`,
      shortCaption: risks?.band
        ? partial
          ? `${risks.band} · ${risks.rated}/${risks.open}`
          : risks.band
        : undefined,
      description:
        "Highest rated open risk. Probability and impact each score 1 for Low, 2 for Medium or 3 for High. Multiply the two scores. A score of 1–2 is Low, 3–4 is Medium and 6–9 is High. Unrated risks are counted separately.",
    },
  ];
}
