"use client";

import { useSearchParams } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  buildIssueCharts,
  filterIssues,
  issueFiltersFromParams,
  issueRecordsHref,
  issueViewHref,
  type IssueFilters,
} from "@/lib/dashboard-issues";
import { statusLabels } from "@/lib/domain";
import {
  focusIssueRecords,
  openIssueRecords,
  useProjectIssues,
} from "./DashboardIssueSummary";
import { IssueCharts, issueMonthLabel } from "./IssueCharts";
import { FieldSelect } from "./ui/field-select";
import { Button } from "./ui/button";
import Link from "./WorkspaceLink";
import styles from "./DashboardOperations.module.css";
import charts from "./IssueCharts.module.css";

const pageSize = 12;
const statuses = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
  { value: "notApplicable", label: "Not applicable" },
];
const selections = [
  { key: "company", label: "Assigned company", all: "All companies" },
  { key: "owner", label: "Assigned owner", all: "All owners" },
  { key: "year", label: "Created year", all: "All years" },
  { key: "type", label: "Issue type", all: "All types" },
  { key: "cause", label: "Root cause", all: "All root causes" },
] as const;

export function DashboardIssues({ projectId }: { projectId: string }) {
  const { allowed, issues, context } = useProjectIssues(projectId);
  const search = useSearchParams().toString();
  const filters = useMemo(
    () => issueFiltersFromParams(new URLSearchParams(search)),
    [search],
  );
  const [limit, setLimit] = useState(pageSize);
  const match = useMemo(() => filterIssues(issues, filters), [issues, filters]);
  const data = useMemo(() => buildIssueCharts(match), [match]);
  const visible = data.total;
  const hasFilters = Object.keys(filters).length > 0;
  const options = useMemo(
    () =>
      selections.map((selection) => ({
        ...selection,
        values: [...new Set(issues.map((issue) => issue[selection.key]))].sort(
          (a, b) =>
            selection.key === "year" ? b.localeCompare(a) : a.localeCompare(b),
        ),
      })),
    [issues],
  );

  useEffect(() => {
    if (window.location.hash === "#issue-records" && allowed)
      focusIssueRecords();
  }, [projectId, search, allowed]);

  // Within an already-filtered report a chart selects a subset. Its zero for a
  // conflicting status must never open the other status's project records.
  const hrefFor = (patch: IssueFilters) => {
    for (const key of Object.keys(patch) as (keyof IssueFilters)[]) {
      if (filters[key] !== undefined && patch[key] !== filters[key]) return;
    }
    return issueRecordsHref(projectId, { ...filters, ...patch });
  };
  const setFilter = (key: keyof IssueFilters, value?: string) => {
    setLimit(pageSize);
    const next = { ...filters, [key]: value };
    if (key === "year") delete next.month;
    if (key === "status") delete next.datedOpen;
    window.history.replaceState(null, "", issueViewHref(projectId, next));
  };
  const reset = () => {
    setLimit(pageSize);
    window.history.replaceState(null, "", issueViewHref(projectId));
  };
  if (!allowed) return null;
  const scope = [
    ...(filters.status !== undefined
      ? [
          statuses.find((option) => option.value === filters.status)?.label ??
            filters.status,
        ]
      : []),
    ...selections
      .filter(({ key }) => filters[key] !== undefined)
      .map(
        ({ key, label }) => label + " · " + (filters[key] || "Not recorded"),
      ),
    ...(filters.month !== undefined ? [issueMonthLabel(filters.month)] : []),
    ...(filters.datedOpen ? ["Open issues with a usable date"] : []),
  ];
  return (
    <div className="min-w-0 space-y-3">
      <IssueCharts
        data={data}
        context={context + (hasFilters ? " · Filtered" : "")}
        emptyMessage={hasFilters ? "No issues match these filters." : undefined}
        hrefFor={hrefFor}
        onSelect={(patch) => {
          const href = hrefFor(patch);
          if (href) {
            setLimit(pageSize);
            openIssueRecords(href);
          }
        }}
      />
      {(issues.length > 0 || hasFilters) && (
        <section aria-label="Issue filters" className={charts.filters}>
          <label>
            Issue status
            <FieldSelect
              aria-label="Issue status"
              value={filters.status ?? ""}
              options={[{ value: "", label: "All statuses" }, ...statuses]}
              onValueChange={(value) => setFilter("status", value || undefined)}
            />
          </label>
          {options
            .filter(
              ({ key, values }) =>
                values.length > 0 || filters[key] !== undefined,
            )
            .map(({ key, label, all, values }) => (
              <label key={key}>
                {label}
                <FieldSelect
                  aria-label={label}
                  value={filters[key] === undefined ? "" : "v:" + filters[key]}
                  onValueChange={(value) =>
                    setFilter(key, value ? value.slice(2) : undefined)
                  }
                  options={[
                    { value: "", label: all },
                    ...values.map((value) => ({
                      value: "v:" + value,
                      label: value || "Not recorded",
                    })),
                  ]}
                />
              </label>
            ))}
          {filters.month !== undefined && (
            <Button
              variant="outline"
              onClick={() => setFilter("month")}
              aria-label={
                "Clear month filter, " + issueMonthLabel(filters.month)
              }
            >
              {issueMonthLabel(filters.month)} ×
            </Button>
          )}
          {filters.datedOpen !== undefined && (
            <Button variant="outline" onClick={() => setFilter("datedOpen")}>
              Open issues with a usable date ×
            </Button>
          )}
          {hasFilters && (
            <Button variant="ghost" onClick={reset}>
              Reset filters
            </Button>
          )}
        </section>
      )}
      <section
        id="issue-records"
        tabIndex={-1}
        aria-labelledby="issue-records-title"
        className={styles.records + " " + charts.register}
      >
        <div className={charts.recordsHeader}>
          <h3 id="issue-records-title">Issue records</h3>
          <span aria-live="polite">
            {visible.toLocaleString("en-GB")}{" "}
            {visible === 1 ? "issue" : "issues"}
          </span>
          {scope.length > 0 && <p>{scope.join(" / ")}</p>}
        </div>
        {visible === 0 && (
          <p className={charts.noRecords}>No matching issue records.</p>
        )}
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
                        className={charts.recordDot}
                        data-status={issueStatus}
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
            <Button variant="ghost" onClick={() => setLimit(limit + pageSize)}>
              Show more issues
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
