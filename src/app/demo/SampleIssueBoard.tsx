"use client";

import { useEffect, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  buildIssueCharts,
  filterIssues,
  issueFilterParams,
  issueFiltersFromParams,
  type IssueFilters,
} from "@/lib/dashboard-issues";
import { IssueCharts, issueMonthLabel } from "../components/IssueCharts";
import { sampleIssues } from "./sample-issues";
import styles from "./DemoWorkspace.module.css";

const displayDay = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

function selectionLabel(filters: IssueFilters) {
  return [
    filters.status === "open"
      ? "Open"
      : filters.status === "closed"
        ? "Closed"
        : filters.status === "notApplicable"
          ? "Not applicable"
          : "",
    filters.company ?? "",
    filters.owner ?? "",
    filters.year ?? "",
    filters.type === "" ? "Type not recorded" : filters.type,
    filters.cause === "" ? "Root cause not recorded" : filters.cause,
    filters.month === undefined ? "" : issueMonthLabel(filters.month),
    filters.datedOpen ? "With a recorded creation date" : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function SampleIssueBoard({
  area,
  asOf,
}: {
  area: string;
  asOf: string;
}) {
  const search = useSearchParams();
  const rows = useMemo(() => sampleIssues(asOf, area), [asOf, area]);
  const data = useMemo(() => buildIssueCharts(rows), [rows]);
  const filters = issueFiltersFromParams(search);
  const selected = search.get("issues") === "list";
  const matching = selected ? filterIssues(rows, filters) : [];
  const records = useRef<HTMLHeadingElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const selectionKey = search.toString();

  function hrefFor(filters: IssueFilters) {
    const params = issueFilterParams(filters);
    params.set("issues", "list");
    if (area) params.set("area", area);
    for (const key of ["status", "activity"]) {
      const current = search.get(key);
      if (current) params.set(key, current);
    }
    return `/demo?${params}#sample-issue-records`;
  }
  function select(filters: IssueFilters) {
    window.history.pushState(null, "", hrefFor(filters));
    if (selected) records.current?.focus();
  }
  useEffect(() => {
    if (selected && window.location.hash === "#sample-issue-records")
      records.current?.focus();
  }, [selected, selectionKey]);

  return (
    <div
      id="issue-analysis"
      ref={board}
      tabIndex={-1}
      className={styles.sampleIssues}
    >
      <IssueCharts
        data={data}
        title="Issue analysis"
        context={`Northbank · ${area ? `Area ${area}` : "All areas"} · ${displayDay.format(new Date(asOf))}`}
        hrefFor={hrefFor}
        onSelect={select}
      />
      {selected && (
        <section
          className={styles.records}
          aria-labelledby="sample-issue-records"
        >
          <div className={styles.recordHead}>
            <div>
              <h2
                className="font-semibold scroll-mt-20"
                id="sample-issue-records"
                ref={records}
                tabIndex={-1}
              >
                Issue records ({matching.length})
              </h2>
              {Object.keys(filters).length > 0 && (
                <p className="text-sm text-slate-600">
                  {selectionLabel(filters)}
                </p>
              )}
            </div>
            <button
              type="button"
              className={styles.backToIssues}
              onClick={() => {
                const params = new URLSearchParams(search);
                for (const key of issueFilterParams(filters).keys())
                  params.delete(key);
                params.delete("issues");
                window.history.pushState(
                  null,
                  "",
                  `/demo${params.size ? `?${params}` : ""}#issue-analysis`,
                );
                board.current?.focus();
              }}
            >
              Back to charts
            </button>
          </div>
          {matching.length ? (
            <ul className={styles.issueList}>
              {matching.map(({ task, company, status, created }) => (
                <li key={task.id}>
                  <span>{task.id}</span>
                  <strong>{task.title}</strong>
                  <span>{company || "Not recorded"}</span>
                  <time dateTime={created}>{created}</time>
                  <b>
                    {status === "open"
                      ? "Open"
                      : status === "closed"
                        ? "Closed"
                        : "Not applicable"}
                  </b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-4 py-3 text-sm">No issues match this selection.</p>
          )}
        </section>
      )}
    </div>
  );
}
