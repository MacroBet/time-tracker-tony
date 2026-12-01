"use client";

import { FieldSelect } from "./ui/field-select";
import Link from "./WorkspaceLink";
import { useSearchParams } from "next/navigation";
import { ArrowDown, ArrowUpRight, CircleAlert } from "lucide-react";
import { useMemo, useState } from "react";
import {
  filterIssues,
  groupIssues,
  issueCount,
  issueViewHref,
  issueFiltersFromParams,
  issueStatuses,
  projectIssues,
  summarizeIssues,
  type IssueCounts,
  type IssueDimension,
  type IssueFilters,
  type IssueStatus,
} from "@/lib/dashboard-issues";
import { projectDate, statusLabels } from "@/lib/domain";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";
import {
  DashboardPanelLink,
  MetricValue,
  StatusComposition,
  type MetricTone,
} from "./DashboardMetricStrip";
import styles from "./DashboardOperations.module.css";

const status = {
  open: { label: "Open", tone: "open" },
  closed: { label: "Closed", tone: "complete" },
  notApplicable: { label: "Not applicable", tone: "other" },
} satisfies Record<IssueStatus, { label: string; tone: MetricTone }>;
const monthFormat = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "2-digit",
  timeZone: "UTC",
});
const labelFor = (value: string, dimension: IssueDimension) =>
  !value
    ? "Not recorded"
    : dimension === "month"
      ? monthFormat.format(new Date(`${value}-01T00:00:00Z`))
      : value;
const visibleStatuses = (counts: IssueCounts) =>
  issueStatuses.filter((key) => counts[key]);
const breakdown = (counts: IssueCounts) =>
  visibleStatuses(counts)
    .map((key) => `${counts[key]} ${status[key].label.toLowerCase()}`)
    .join(", ");
const pageSize = 12;

function IssueComposition({ counts }: { counts: IssueCounts }) {
  return (
    <StatusComposition
      label="Issues by status"
      segments={issueStatuses.map((key) => ({
        ...status[key],
        value: counts[key],
      }))}
    />
  );
}

/** Reuse the same dated, project-scoped population as the full Issues view. */
export function DashboardIssueSummary({ projectId }: { projectId: string }) {
  const { tasks, companies, users } = useApp();
  const today = projectDate();
  const { counts, average, datedOpen } = useMemo(
    () =>
      summarizeIssues(projectIssues(tasks, companies, projectId, today, users)),
    [tasks, companies, projectId, today, users],
  );
  const metrics: {
    label: string;
    value: number | null;
    filters: IssueFilters;
    tone?: MetricTone;
  }[] = [
    { label: "All issues", value: issueCount(counts), filters: {} },
    {
      label: "Open",
      value: counts.open,
      filters: { status: "open" },
      tone: "open",
    },
    {
      label: "Closed",
      value: counts.closed,
      filters: { status: "closed" },
      tone: "complete",
    },
    {
      label: "Avg days open",
      value: average,
      filters: { status: "open", datedOpen: "yes" },
    },
  ];
  const total = issueCount(counts);
  return (
    <section aria-label="Project issues" className={styles.summaryPanel}>
      <div className={styles.panelHeader}>
        <h2 className={styles.panelTitle}>
          <CircleAlert aria-hidden="true" size={17} />
          Issues
        </h2>
        <DashboardPanelLink
          href={issueViewHref(projectId)}
          className={styles.action}
        >
          Issue breakdown <ArrowUpRight aria-hidden="true" size={14} />
        </DashboardPanelLink>
      </div>
      <div className={styles.metricGrid}>
        {metrics.map((metric) => (
          <DashboardPanelLink
            key={metric.label}
            href={issueViewHref(projectId, metric.filters)}
            className={styles.metric}
            title={
              metric.label === "Avg days open"
                ? `Average age across ${datedOpen} open issues with usable creation dates`
                : undefined
            }
          >
            <MetricValue
              label={metric.label}
              value={metric.value}
              tone={metric.tone}
              linked
            />
          </DashboardPanelLink>
        ))}
      </div>
      <div className={styles.stripFooter}>
        <IssueComposition counts={counts} />
        <div className={styles.stripCaption}>
          <span>
            {total
              ? `${Math.round((100 * counts.closed) / total)}% closed`
              : "No recorded issues."}
          </span>
          {counts.notApplicable > 0 && (
            <DashboardPanelLink
              href={issueViewHref(projectId, { status: "notApplicable" })}
            >
              {counts.notApplicable.toLocaleString("en-GB")} not applicable
            </DashboardPanelLink>
          )}
        </div>
      </div>
    </section>
  );
}

function IssueBreakdown({
  title,
  dimension,
  groups,
  selected,
  onSelect,
}: {
  title: string;
  dimension: IssueDimension;
  groups: ReturnType<typeof groupIssues>;
  selected?: string;
  onSelect: (value: string) => void;
}) {
  const monthly = dimension === "month";
  const maximum = groups.reduce((max, row) => Math.max(max, row.total), 1);
  return (
    <section className={styles.chartGroup} aria-label={title}>
      <h3 className={styles.chartHeading}>{title}</h3>
      <div className={monthly ? styles.monthPlot : styles.chartList}>
        {groups.map(({ value, counts, total }) => {
          const label = labelFor(value, dimension);
          const segments = visibleStatuses(counts).map((key) => (
            <span
              key={key}
              className={styles.swatch}
              data-tone={status[key].tone}
              style={{ flex: `${counts[key]} 1 0%` }}
            />
          ));
          return (
            <button
              key={value}
              type="button"
              className={monthly ? styles.monthButton : styles.chartRow}
              title={`${label} · ${breakdown(counts)}`}
              aria-label={`${label}, ${breakdown(counts)}`}
              aria-pressed={selected === value}
              onClick={() => onSelect(value)}
            >
              {monthly ? (
                <>
                  <span className={styles.monthMeasure} aria-hidden="true">
                    <span className={styles.monthTotal}>
                      {total.toLocaleString("en-GB")}
                    </span>
                    <span
                      className={styles.monthStack}
                      style={{ height: `${(4.5 * total) / maximum}rem` }}
                    >
                      {segments}
                    </span>
                  </span>
                  <span className={styles.monthName}>{label}</span>
                </>
              ) : (
                <>
                  <span className={styles.rowLabel}>{label}</span>
                  <span className={styles.track} aria-hidden="true">
                    <span
                      className={styles.stackedBar}
                      style={{ width: `${(100 * total) / maximum}%` }}
                    >
                      {segments}
                    </span>
                  </span>
                  <span className={styles.rowTotal}>
                    {total.toLocaleString("en-GB")}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function DashboardIssues({ projectId }: { projectId: string }) {
  const { tasks, companies, users } = useApp();
  const today = projectDate();
  const issues = useMemo(
    () => projectIssues(tasks, companies, projectId, today, users),
    [tasks, companies, projectId, today, users],
  );
  const search = useSearchParams().toString();
  const filters = useMemo(
    () => issueFiltersFromParams(new URLSearchParams(search)),
    [search],
  );
  const [limit, setLimit] = useState(pageSize);
  const match = useMemo(() => filterIssues(issues, filters), [issues, filters]);
  const { counts, datedOpen, average } = summarizeIssues(match);
  const visible = issueCount(counts);
  const hasFilters = Object.keys(filters).length > 0;
  const options = useMemo(() => {
    const values = (key: "company" | "owner" | "year" | "type" | "cause") =>
      [...new Set(issues.map((issue) => issue[key]))].sort((a, b) =>
        key === "year" ? b.localeCompare(a) : a.localeCompare(b),
      );
    return {
      company: values("company"),
      owner: values("owner"),
      year: values("year"),
      type: values("type"),
      cause: values("cause"),
    };
  }, [issues]);
  const setFilter = (key: keyof IssueFilters, value?: string) => {
    setLimit(pageSize);
    const next = { ...filters };
    if (value === undefined || filters[key] === value) delete next[key];
    else next[key] = value;
    if (key === "year") delete next.month;
    if (key === "status") delete next.datedOpen;
    window.history.replaceState(null, "", issueViewHref(projectId, next));
  };
  if (!issues.length)
    return (
      <section className="space-y-2 rounded-xl border bg-white p-5">
        <h2 className="text-xl font-semibold">Issues overview</h2>
        <p role="status" className="text-sm text-slate-600">
          No issues are recorded for this project.
        </p>
      </section>
    );

  const selections = [
    { key: "company", label: "Assigned company", all: "All companies" },
    { key: "owner", label: "Assigned owner", all: "All owners" },
    { key: "year", label: "Created year", all: "All years" },
    { key: "type", label: "Issue type", all: "All types" },
    { key: "cause", label: "Root cause", all: "All root causes" },
  ] as const;
  const dimensions = [
    { key: "company", title: "Issues by assigned company" },
    { key: "owner", title: "Issues by assigned owner" },
    { key: "type", title: "Issues by type" },
    { key: "cause", title: "Issues by root cause" },
    { key: "month", title: "Issues by created month" },
  ] as const;
  const chartDimensions = dimensions.filter(({ key }) =>
    key === "type" || key === "cause" || key === "owner"
      ? options[key].some(Boolean)
      : true,
  );
  const missing = [
    ...(!options.type.some(Boolean) ? ["issue type"] : []),
    ...(!options.cause.some(Boolean) ? ["root cause"] : []),
  ];
  const kpis = [
    { label: "Issues", value: visible, key: undefined, tone: "neutral" },
    { label: "Open", value: counts.open, key: "open", tone: "open" },
    { label: "Closed", value: counts.closed, key: "closed", tone: "complete" },
  ] as const;
  return (
    <section className="min-w-0 space-y-4" aria-labelledby="issues-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2
          id="issues-heading"
          className="text-2xl font-semibold tracking-tight text-slate-900"
        >
          Issues overview
        </h2>
        {visible > 0 && (
          <a className={styles.action} href="#issue-records">
            View issue records <ArrowDown aria-hidden="true" size={14} />
          </a>
        )}
      </div>
      <div className={styles.issueKpis}>
        <div className={styles.metricGrid}>
          {kpis.map(({ label, value, key, tone }) => (
            <button
              key={label}
              type="button"
              aria-pressed={filters.status === key}
              className={styles.metric}
              onClick={() => setFilter("status", key)}
            >
              <MetricValue label={label} value={value} tone={tone} />
            </button>
          ))}
          {average === null ? (
            <div
              className={styles.metric}
              title="No open issues with usable creation dates in this selection"
            >
              <MetricValue label="Avg days open" value={null} />
            </div>
          ) : (
            <DashboardPanelLink
              className={styles.metric}
              href={issueViewHref(projectId, {
                ...filters,
                status: "open",
                datedOpen: "yes",
              })}
              title={`Average calendar days since creation for ${datedOpen} open issues with usable creation dates`}
            >
              <MetricValue label="Avg days open" value={average} linked />
            </DashboardPanelLink>
          )}
        </div>
        {visible > 0 && (
          <div className={styles.stripFooter}>
            <IssueComposition counts={counts} />
            <div className={styles.stripCaption}>
              <span>
                {Math.round((100 * counts.closed) / visible)}% of selected
                issues closed
              </span>
              {datedOpen < counts.open && (
                <span>{datedOpen} open issues with usable dates</span>
              )}
            </div>
          </div>
        )}
      </div>
      <div className={styles.filters}>
        {selections
          .filter(({ key }) => options[key].some(Boolean))
          .map(({ key, label, all }) => (
            <label
              key={key}
              className="grid min-w-0 max-w-full grow basis-36 gap-1 text-xs font-medium text-slate-600 sm:flex-none"
            >
              {label}
              <FieldSelect
                aria-label={label}
                value={filters[key] === undefined ? "" : `v:${filters[key]}`}
                onValueChange={(selectedValue) =>
                  setFilter(
                    key,
                    selectedValue ? selectedValue.slice(2) : undefined,
                  )
                }
                className="h-10 w-full min-w-0 rounded-md border border-slate-300 bg-white px-2 text-sm text-slate-900 focus-visible:outline-blue-600 sm:w-40"
                options={[
                  { value: "", label: all },
                  ...options[key].map((value) => ({
                    value: `v:${value}`,
                    label: value || "Not recorded",
                  })),
                ]}
              />
            </label>
          ))}
        {filters.month !== undefined && (
          <Button variant="outline" onClick={() => setFilter("month")}>
            {labelFor(filters.month, "month")} <span aria-hidden="true">×</span>
            <span className="sr-only">Clear month filter</span>
          </Button>
        )}
        {hasFilters && (
          <Button
            variant="ghost"
            onClick={() => {
              window.history.replaceState(null, "", issueViewHref(projectId));
              setLimit(pageSize);
            }}
          >
            Reset filters
          </Button>
        )}
        {filters.datedOpen !== undefined && (
          <Button variant="outline" onClick={() => setFilter("datedOpen")}>
            Open issues with a usable date ×
          </Button>
        )}
      </div>
      {visible > 0 ? (
        <div className={styles.chartBoard}>
          <div className={styles.chartHead}>
            <h2 className="text-sm font-semibold">Issue breakdown</h2>
            <div className={styles.legend} aria-label="Issue status legend">
              {visibleStatuses(counts).map((key) => (
                <span key={key}>
                  <span
                    className={styles.swatch}
                    data-tone={status[key].tone}
                    aria-hidden="true"
                  />
                  {status[key].label}
                  {key === "notApplicable"
                    ? ` (${counts[key].toLocaleString("en-GB")})`
                    : ""}
                </span>
              ))}
            </div>
          </div>
          <div className="grid divide-y divide-slate-200 lg:grid-cols-2 lg:divide-y-0 lg:gap-px lg:bg-slate-200">
            {chartDimensions.map(({ key, title }, i) => (
              <div
                key={key}
                className={`min-w-0 bg-white ${key === "month" || (i % 2 === 0 && chartDimensions[i + 1]?.key === "month") ? "lg:col-span-2" : ""}`}
              >
                <IssueBreakdown
                  title={title}
                  dimension={key}
                  groups={groupIssues(match, key)}
                  selected={filters[key]}
                  onSelect={(value) => setFilter(key, value)}
                />
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p
          role="status"
          className="rounded-xl border bg-white p-4 text-sm text-slate-600"
        >
          No issues match these filters.
        </p>
      )}
      {missing.length > 0 && (
        <p className="text-xs text-slate-600">
          No {missing.join(" or ")} recorded in this project.
        </p>
      )}
      {visible > 0 && (
        <section
          id="issue-records"
          className={styles.records + " scroll-mt-28"}
        >
          <h3 className="border-b px-4 py-3 text-sm font-semibold">
            Issue records{" "}
            <span className="ml-1 font-normal text-slate-600">
              ({visible.toLocaleString("en-GB")})
            </span>
          </h3>
          <ul className="divide-y">
            {match
              .slice(0, limit)
              .map(({ task, company, owner, created, status: issueStatus }) => (
                <li key={task.id}>
                  <Link
                    prefetch={false}
                    href={`/tasks/${encodeURIComponent(task.id)}`}
                    className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 text-sm outline-none hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 sm:grid-cols-[minmax(0,1fr)_9rem_6rem_auto]"
                  >
                    <span className="font-medium leading-tight text-teal-900">
                      {task.externalId && (
                        <span className="mr-1.5 text-slate-600">
                          #{task.externalId}
                        </span>
                      )}
                      {task.title}
                      {(company || owner) && (
                        <span className="mt-1 block text-xs font-normal text-slate-600 sm:hidden">
                          {[company, owner].filter(Boolean).join(" · ")}
                        </span>
                      )}
                    </span>
                    <span className="hidden truncate text-xs text-slate-600 sm:block">
                      {company || "Not recorded"}
                      {owner && <span className="block truncate">{owner}</span>}
                    </span>
                    <span className="text-right text-xs text-slate-600 sm:text-left">
                      <span className={styles.recordState}>
                        <span
                          className={styles.swatch}
                          data-tone={status[issueStatus].tone}
                          aria-hidden="true"
                        />
                        {statusLabels[task.status]}
                      </span>
                    </span>
                    <span className="hidden items-center gap-2 whitespace-nowrap text-xs text-slate-600 sm:flex">
                      {created || "No date"}{" "}
                      <ArrowUpRight aria-hidden="true" size={14} />
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
          {visible > limit && (
            <div className="border-t px-3 py-2">
              <Button
                variant="ghost"
                onClick={() => setLimit(limit + pageSize)}
              >
                Show more issues
              </Button>
            </div>
          )}
        </section>
      )}
    </section>
  );
}
