"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import { formatScheduleDate } from "@/lib/schedule-date";
import type {
  MilestoneRecord,
  ProgrammeBreakdownResult,
} from "@/lib/programme-breakdown";
import Link from "./WorkspaceLink";
import { Button } from "./ui/button";

type Props = {
  projectId: string;
  version: number;
  section: "packages" | "milestones";
};

export function ProgrammeBreakdown(props: Props) {
  return <Report key={props.projectId + ":" + props.section} {...props} />;
}

function Milestone({ row }: { row: MilestoneRecord }) {
  const delta = row.difference;
  const label =
    row.edge === "unknown"
      ? row.origin
      : `${row.origin} · ${row.edge === "start" ? "Start" : "Finish"}`;
  return (
    <li className="grid gap-x-3 gap-y-1 border-b py-2.5 text-sm sm:grid-cols-[minmax(12rem,2fr)_minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(8rem,1fr)] sm:items-center">
      <div>
        {row.href ? (
          <Link
            className="inline-flex min-h-11 flex-col justify-center font-medium hover:underline"
            href={row.href}
          >
            {row.name}
            <span className="text-xs font-normal text-slate-600">
              {row.code} · {label}
            </span>
          </Link>
        ) : (
          <>
            <strong>{row.name}</strong>
            <span className="block text-xs text-slate-600">{label}</span>
          </>
        )}
      </div>
      <div className="text-xs text-slate-600">
        <span className="sm:hidden">Reference · </span>
        {row.planBasis ?? "Reference date missing"}
        {row.planned && (
          <span className="ml-1.5 tabular-nums text-slate-950 sm:ml-0 sm:block">
            {formatScheduleDate(row.planned)}
          </span>
        )}
      </div>
      <div className="text-xs text-slate-600">
        <span className="sm:hidden">Current · </span>
        {row.dateBasis ?? "Current date missing"}
        {row.date && (
          <span className="ml-1.5 tabular-nums text-slate-950 sm:ml-0 sm:block">
            {formatScheduleDate(row.date)}
          </span>
        )}
      </div>
      <div>
        <span
          className={
            row.alert ? "font-semibold text-amber-900" : "text-slate-700"
          }
        >
          {row.status}
        </span>
        {delta !== undefined && delta !== 0 && (
          <span className="ml-1.5 text-xs text-slate-600 sm:ml-0 sm:block">
            {Math.abs(delta)} calendar day{Math.abs(delta) === 1 ? "" : "s"}{" "}
            {delta > 0 ? "later" : "earlier"}
          </span>
        )}
      </div>
    </li>
  );
}

function Report({ projectId, version, section }: Props) {
  const [group, setGroup] = useState(""),
    [page, setPage] = useState(0),
    [alertsOnly, setAlertsOnly] = useState(false),
    [retry, setRetry] = useState(0);
  const params = new URLSearchParams({
    view: "breakdown",
    section,
    page: String(page),
    ...(group && { group }),
    ...(alertsOnly && { alerts: "1" }),
  });
  const path = `/api/projects/${encodeURIComponent(projectId)}/schedule-working?${params}`,
    key = JSON.stringify([path, version, retry]);
  const [loaded, setLoaded] = useState<{
    key: string;
    data?: ProgrammeBreakdownResult;
    error?: string;
  }>();
  const result = loaded?.key === key ? loaded : undefined;
  const data = result?.data;
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<ProgrammeBreakdownResult>(path, {
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) setLoaded({ key, data });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setLoaded({
            key,
            error:
              error instanceof Error
                ? error.message
                : "Could not read the schedule.",
          });
      });
    return () => controller.abort();
  }, [key, path]);
  function choose(id: string) {
    setGroup(id);
    setPage(0);
  }
  const title = section === "packages" ? "Work packages" : "Milestone alerts";
  return (
    <section aria-label={title} className="min-w-0 space-y-3">
      <header className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold">{title}</h2>
          {data?.kind === "packages" && (
            <p className="mt-1 text-sm text-slate-600">
              {data.activities} working activities · {data.unassigned} without a
              WBS or phase
            </p>
          )}
          {data?.kind === "milestones" && (
            <p className="mt-1 text-sm text-slate-600">
              {data.alerts} alerts · {data.milestones} milestone dates ·{" "}
              {formatScheduleDate(data.asOf)}
            </p>
          )}
        </div>
        {section === "milestones" && (
          <label className="inline-flex min-h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={alertsOnly}
              onChange={(event) => {
                setAlertsOnly(event.target.checked);
                setPage(0);
              }}
            />{" "}
            Alerts only
          </label>
        )}
        {group && (
          <Button variant="ghost" onClick={() => choose("")}>
            <ArrowLeft aria-hidden="true" className="size-4" />
            All work packages
          </Button>
        )}
      </header>
      {result?.error ? (
        <div role="alert" className="space-y-2">
          <p>{result.error}</p>
          <Button
            variant="outline"
            onClick={() => setRetry((value) => value + 1)}
          >
            Retry report
          </Button>
        </div>
      ) : !data ? (
        <p role="status" className="text-sm text-slate-600">
          Reading the working schedule…
        </p>
      ) : data.kind === "packages" ? (
        <>
          {data.groups.length ? (
            <ul className="border-t">
              {data.groups.map((row) => {
                const percent = Math.round((100 * row.completed) / row.total);
                return (
                  <li key={row.id} className="border-b">
                    <button
                      className="grid min-h-12 w-full grid-cols-[minmax(0,1.7fr)_minmax(5rem,1fr)_auto] items-center gap-3 py-2 text-left text-sm hover:bg-slate-50 focus-visible:outline-blue-700"
                      onClick={() => choose(row.id)}
                    >
                      <span className="min-w-0">
                        <strong className="block break-words">
                          {row.label}
                        </strong>
                        <span className="text-xs text-slate-600">
                          {row.basis}
                          {row.unreported > 0 &&
                            ` · ${row.unreported} status unreported`}
                        </span>
                      </span>
                      <span>
                        <span className="tabular-nums">
                          {row.completed} / {row.total} complete
                        </span>
                        <span
                          aria-hidden="true"
                          className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-200"
                        >
                          <span
                            className="block h-full bg-emerald-700"
                            style={{ width: percent + "%" }}
                          />
                        </span>
                      </span>
                      <span className="flex items-center gap-1 font-medium tabular-nums">
                        {percent}%
                        <ChevronRight aria-hidden="true" className="size-4" />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-2 text-sm text-slate-600">
              No working activities are recorded.
            </p>
          )}
          <p className="text-xs text-slate-600">
            Each activity counts once. Completion uses its recorded status or
            actual finish.
          </p>
        </>
      ) : data.kind === "activities" ? (
        <>
          <h3 className="font-semibold">
            {data.group?.label ?? "Package unavailable"}
          </h3>
          {data.group && (
            <p className="text-sm text-slate-600">
              {data.group.basis} · {data.group.completed} of {data.group.total}{" "}
              complete
            </p>
          )}
          <ul className="divide-y border-t">
            {data.rows.map((row) => (
              <li key={row.key}>
                <Link
                  className="flex min-h-12 flex-wrap items-center justify-between gap-2 py-2 text-sm hover:underline"
                  href={row.href}
                >
                  <span className="font-medium">
                    {row.name}
                    <span className="block text-xs font-normal text-slate-600">
                      {row.code}
                    </span>
                  </span>
                  <span className="text-sm text-slate-600">
                    {row.status}
                    {row.finish && ` · ${formatScheduleDate(row.finish)}`}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          {data.rows.length ? (
            <div>
              <div
                aria-hidden="true"
                className="hidden grid-cols-[minmax(12rem,2fr)_minmax(7rem,1fr)_minmax(7rem,1fr)_minmax(8rem,1fr)] gap-3 border-b py-2 text-xs font-medium text-slate-600 sm:grid"
              >
                <span>Milestone</span>
                <span>Reference</span>
                <span>Current</span>
                <span>Status</span>
              </div>
              <ul>
                {data.rows.map((row) => (
                  <Milestone key={row.key} row={row} />
                ))}
              </ul>
            </div>
          ) : (
            <p className="py-2 text-sm text-slate-600">
              {data.milestones
                ? "No recorded milestone dates currently trigger an alert."
                : "No milestone activity or level milestone link is recorded."}
            </p>
          )}
          <p className="text-xs text-slate-600">
            {data.noTarget} missing reference dates · {data.noDate} missing
            current dates · {data.missingLinks} unresolved links
          </p>
        </>
      )}
      {data && data.pages > 1 && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <Button
            variant="outline"
            disabled={!data.page}
            onClick={() => setPage(data.page - 1)}
          >
            Previous
          </Button>
          Page {data.page + 1} of {data.pages}
          <Button
            variant="outline"
            disabled={data.page + 1 >= data.pages}
            onClick={() => setPage(data.page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </section>
  );
}
