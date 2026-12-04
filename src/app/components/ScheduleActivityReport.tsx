"use client";
import { FieldSelect } from "./ui/field-select";
import Link from "./WorkspaceLink";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ChartGantt, Download } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { hasModule, commissioning } from "@/lib/commissioning";
import type { Project } from "@/lib/domain";
import { l3Labels, type L3Filter } from "@/lib/schedule-register";
import {
  areaFromOption,
  emptyAreaCounts,
  type ScheduleAreaCounts,
  missingScheduleArea,
  readScheduleArea,
  scheduleAreaOption,
  scheduleAreaQuery,
  type ScheduleArea,
} from "@/lib/schedule-area";
import {
  DashboardProgrammeBriefing,
  DashboardProgrammeIdentity,
} from "./DashboardProgrammeBriefing";
import { useOverviewMetrics } from "./OverviewMetrics";
import {
  DashboardPanelLink,
  MetricValue,
  StatusComposition,
  type MetricTone,
} from "./DashboardMetricStrip";
import styles from "./DashboardOperations.module.css";
import { DashboardLevelDates } from "./DashboardLevelDates";
import { DashboardTagDelivery } from "./DashboardTagDelivery";
import type { DashboardMilestones } from "@/lib/dashboard-milestones";
import { Button } from "./ui/button";

type Counts = {
  completed: number;
  late: number;
  areas: string[];
  areaCounts?: ScheduleAreaCounts[];
  asOf: string;
  total: number;
  matching: number;
  l3: Record<L3Filter, number>;
  version: number;
  hasOriginal: boolean;
  milestones?: DashboardMilestones;
};
type ReportRow = {
  id: string;
  activityId: string;
  name: string;
  basis: string;
  areas: string[];
  start?: string;
  finish?: string;
  baselineStart?: string;
  baselineFinish?: string;
  actualFinish?: string;
  percent?: number;
  l3: L3Filter;
  phase?: string;
  mop?: string;
  script?: string;
  soo?: string;
  tasks: number | null;
  href: string | null;
};
type Result = Counts & { page: number; pageSize: number; rows: ReportRow[] };

function useScheduleRead<T>(url: string | null, version: number, retry = 0) {
  const { currentUser, memberships } = useApp();
  const key = JSON.stringify([
    url,
    version,
    retry,
    currentUser.id,
    currentUser.role,
    currentUser.modules,
    memberships
      .filter((m) => m.userId === currentUser.id)
      .map((m) => m.projectId)
      .sort(),
  ]);

  const [response, setResponse] = useState<{
    key: string;
    data?: T;
    error?: string;
  }>();
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    fetch(url, { signal: controller.signal, cache: "no-store" })
      .then(async (result) => {
        const value = await result.json();
        if (!result.ok)
          throw Error(value.error || "Could not load Schedule activities.");
        if (!controller.signal.aborted) setResponse({ key, data: value });
      })
      .catch((error) => {
        if (!controller.signal.aborted)
          setResponse({
            key,
            error:
              error instanceof Error
                ? error.message
                : "Could not load Schedule activities.",
          });
      });
    return () => controller.abort();
  }, [url, key]);
  return response?.key === key ? response : undefined;
}

type OverviewProps = {
  project: Project;
  showTags: boolean;
};

export function DashboardScheduleOverview(props: OverviewProps) {
  return (
    <Suspense fallback={<ScheduleOverviewContent {...props} />}>
      <ScheduleOverviewRead {...props} />
    </Suspense>
  );
}

function ScheduleOverviewRead(props: OverviewProps) {
  const [retry, setRetry] = useState(0);
  const snapshot = useOverviewMetrics(
    props.project.id,
    commissioning(props.project).version,
    retry,
  );
  return (
    <ScheduleOverviewContent
      {...props}
      snapshot={snapshot}
      onRetry={() => setRetry((v) => v + 1)}
    />
  );
}

function ScheduleOverviewContent({
  project,
  showTags,
  snapshot,
  onRetry,
}: OverviewProps & {
  snapshot?: ReturnType<typeof useOverviewMetrics>;
  onRetry?: () => void;
}) {
  return (
    <section aria-label="Project overview" className={styles.reviewSheet}>
      <DashboardProgrammeIdentity
        project={project}
        asOf={snapshot?.data?.progress.asOf}
      />
      <div className={styles.summaryPair}>
        <ScheduleActivitySummary
          project={project}
          summary={snapshot?.data?.summary}
          summaryError={snapshot?.error}
        />
      </div>
      {showTags && (
        <div className={styles.deliveryPair}>
          <DashboardTagDelivery project={project} />
          <DashboardLevelDates
            project={project}
            dates={snapshot?.data?.summary.milestones}
            asOf={snapshot?.data?.summary.asOf}
            error={snapshot?.error}
          />
        </div>
      )}
      <DashboardProgrammeBriefing
        project={project}
        result={snapshot?.data?.progress}
        summary={snapshot?.data?.summary}
        error={snapshot?.error}
        onRetry={onRetry}
      />
    </section>
  );
}

function areaOptions(names: string[] | undefined, selected: ScheduleArea) {
  const values = names ?? [];
  const extra =
    typeof selected === "string" && !values.includes(selected)
      ? [selected]
      : [];
  return [
    { value: "", label: "All areas" },
    ...[...values, ...extra].map((name) => ({
      value: scheduleAreaOption(name),
      label: name,
    })),
    { value: missingScheduleArea, label: "Not recorded" },
  ];
}

export function ScheduleActivitySummary({
  project,
  summary,
  summaryError,
  compact = false,
}: {
  project: Project;
  summary?: Counts;
  summaryError?: string;
  compact?: boolean;
}) {
  const { currentUser } = useApp();
  const params = useSearchParams();
  const area = readScheduleArea(
    params.get("scheduleArea"),
    params.get("scheduleAreaMatch"),
  );
  const canOpen = hasModule(currentUser, "reports");
  const query = new URLSearchParams({
    mode: "summary",
    ...scheduleAreaQuery(area),
  });
  const grouping = summary?.areaCounts;
  const localCounts =
    area !== undefined && grouping
      ? (grouping.find((group) => group.area === area) ?? emptyAreaCounts(area))
      : undefined;
  const result = useScheduleRead<Counts>(
    area !== undefined && !localCounts && (summary || summaryError)
      ? `/api/projects/${encodeURIComponent(project.id)}/schedule-records?${query}`
      : null,
    commissioning(project).version,
  );
  const data =
    area === undefined
      ? summary
      : localCounts && summary
        ? { ...summary, ...localCounts }
        : result?.data;
  const error = area === undefined ? summaryError : result?.error;
  function setArea(value: string) {
    const url = new URL(window.location.href);
    const selection = scheduleAreaQuery(areaFromOption(value));
    if (selection.area) url.searchParams.set("scheduleArea", selection.area);
    else url.searchParams.delete("scheduleArea");
    if (selection.areaMatch)
      url.searchParams.set("scheduleAreaMatch", selection.areaMatch);
    else url.searchParams.delete("scheduleAreaMatch");
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  function metric(
    label: string,
    value: number,
    filter: Record<string, string>,
    secondary = false,
    tone: MetricTone = "neutral",
  ) {
    const contents = secondary ? (
      <>
        <strong className="tabular-nums">
          {value.toLocaleString("en-GB")}
        </strong>{" "}
        {label}
      </>
    ) : (
      <MetricValue label={label} value={value} tone={tone} linked={canOpen} />
    );
    const className = secondary
      ? "inline-flex min-h-11 items-center gap-1.5 rounded text-xs font-medium text-teal-900 focus-visible:outline-2"
      : styles.metric;
    return canOpen ? (
      <DashboardPanelLink
        className={className}
        href={
          "/overview?" +
          new URLSearchParams({
            projectId: project.id,
            panel: "report",
            view: "schedule",
            ...scheduleAreaQuery(area),
            ...filter,
          })
        }
      >
        {contents}
      </DashboardPanelLink>
    ) : (
      <div className={className}>{contents}</div>
    );
  }
  return (
    <section
      aria-label="Schedule activities"
      className={styles.summaryPanel}
      data-compact={compact || undefined}
    >
      <div
        className={styles.panelHeader}
        data-schedule-scope={area === undefined ? "all" : "filtered"}
      >
        <h2 className={styles.panelTitle}>
          <ChartGantt aria-hidden="true" size={18} />
          Schedule activities
        </h2>
        <label className={styles.areaSelect}>
          Area
          <FieldSelect
            aria-label="Schedule activity area"
            value={scheduleAreaOption(area)}
            onValueChange={(selectedValue) => setArea(selectedValue)}
            size="sm"
            className={styles.scopeSelect}
            options={areaOptions(data?.areas ?? summary?.areas, area)}
          />
        </label>
      </div>
      {data ? (
        <>
          <div className={styles.metricGrid}>
            {metric(
              compact ? "Activities" : "All activities",
              data.matching,
              {},
            )}
            {metric(
              "Completed",
              data.completed,
              { attention: "completed" },
              false,
              "complete",
            )}
            {metric(
              compact ? "Overdue" : "Open overdue",
              data.late,
              { attention: "late" },
              false,
              "overdue",
            )}
          </div>
          {!compact && (
            <div className={styles.stripFooter}>
              {data.matching ? (
                <>
                  <StatusComposition
                    label="Schedule activities by status"
                    segments={[
                      {
                        label: "Completed",
                        value: data.completed,
                        tone: "complete",
                      },
                      {
                        label: "Open overdue",
                        value: data.late,
                        tone: "overdue",
                      },
                      {
                        label: "Other activities",
                        value: data.matching - data.completed - data.late,
                        tone: "other",
                      },
                    ]}
                  />
                  <div className={styles.stripCaption}>
                    <span>
                      {Math.round((100 * data.completed) / data.matching)}%
                      completed
                    </span>
                    <span>
                      {(
                        data.matching -
                        data.completed -
                        data.late
                      ).toLocaleString("en-GB")}{" "}
                      other activities
                    </span>
                  </div>
                </>
              ) : (
                <p className={styles.stripCaption}>
                  No activities in this selection.
                </p>
              )}
            </div>
          )}
          {!compact && (data.l3.yes > 0 || data.l3.no > 0) && (
            <details className="border-t px-3 text-xs sm:px-4">
              <summary className="min-h-8 cursor-pointer content-center font-medium text-slate-600">
                Schedule worksheet · L3 sign-off
              </summary>
              <div className="flex flex-wrap items-center gap-x-4 leading-tight">
                {metric("L3 signed off", data.l3.yes, { l3: "yes" }, true)}
                {metric("L3 not signed off", data.l3.no, { l3: "no" }, true)}
                {data.l3.unknown > 0 &&
                  metric(
                    "L3 not recorded",
                    data.l3.unknown,
                    { l3: "unknown" },
                    true,
                  )}
              </div>
            </details>
          )}
        </>
      ) : (
        <p role="status" className="px-4 py-3 text-sm text-slate-600">
          {error ?? "Loading Schedule activities…"}
        </p>
      )}
    </section>
  );
}
export function L3Select({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm text-slate-700">
      Assets L3 signed off
      <FieldSelect
        className="mt-1 min-h-11"
        value={value}
        onValueChange={(selectedValue) => onChange(selectedValue)}
        options={[
          { value: "", label: "All activities" },
          { value: "yes", label: "Yes" },
          { value: "no", label: "No" },
          { value: "unknown", label: "Not recorded" },
        ]}
      />
    </label>
  );
}

export function ScheduleActivityReport({ project }: { project: Project }) {
  const params = useSearchParams();
  const { currentUser } = useApp();
  const l3 = params.get("l3") ?? "",
    q = params.get("q") ?? "",
    dueFrom = params.get("dueFrom") ?? "",
    dueTo = params.get("dueTo") ?? "",
    projection = params.get("projection") ?? "working";
  const attention = params.get("attention") ?? "",
    area = readScheduleArea(params.get("area"), params.get("areaMatch"));
  const page = Number(params.get("page") ?? "0");
  const search = new URLSearchParams({ projection, page: String(page) });
  for (const [k, v] of Object.entries({
    l3,
    q,
    dueFrom,
    dueTo,
    attention,
    ...scheduleAreaQuery(area),
  }))
    if (v) search.set(k, v);
  const base = `/api/projects/${encodeURIComponent(project.id)}/schedule-records`;
  const result = useScheduleRead<Result>(
    base + "?" + search,
    commissioning(project).version,
  );
  const data = result?.data;
  function update(fields: Record<string, string>) {
    const url = new URL(window.location.href);
    if (!("page" in fields)) url.searchParams.delete("page");
    for (const [k, v] of Object.entries(fields))
      if (v) url.searchParams.set(k, v);
      else url.searchParams.delete(k);
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  const hrefCsv = new URLSearchParams(search);
  hrefCsv.set("mode", "csv");
  if (data) hrefCsv.set("version", String(data.version));
  const scheduleQuery = new URLSearchParams(search);
  scheduleQuery.set("projectId", project.id);
  scheduleQuery.delete("page");
  return (
    <section
      className="min-w-0 space-y-4"
      aria-label="Schedule activity records"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Schedule activity records
          </h2>
          <p role="status" className="mt-1 text-sm text-slate-600">
            {data ? (
              <>
                <strong className="tabular-nums">
                  {data.matching.toLocaleString("en-GB")} of{" "}
                  {data.total.toLocaleString("en-GB")}
                </strong>{" "}
                activities ·{" "}
                {projection === "source" ? "Original P6" : "Working schedule"}
              </>
            ) : (
              (result?.error ?? "Loading activities…")
            )}
          </p>
        </div>
        {data && (
          <a href={base + "?" + hrefCsv} download className={styles.action}>
            <Download aria-hidden="true" className="size-4" />
            Export filtered CSV
          </a>
        )}
      </div>
      <div className={styles.filters}>
        <label className="text-sm text-slate-700">
          Activity ID or name
          <input
            className="mt-1 min-h-11"
            type="search"
            value={q}
            onChange={(e) => update({ q: e.target.value })}
          />
        </label>
        <L3Select value={l3} onChange={(value) => update({ l3: value })} />
        <label className="text-sm text-slate-700">
          Activity status
          <FieldSelect
            className="mt-1 min-h-11"
            value={attention}
            onValueChange={(selectedValue) =>
              update({ attention: selectedValue })
            }
            options={[
              { value: "", label: "All statuses" },
              { value: "completed", label: "Completed" },
              { value: "late", label: "Open overdue" },
            ]}
          />
        </label>
        <label className="text-sm text-slate-700">
          Area
          <FieldSelect
            className="mt-1 min-h-11"
            value={scheduleAreaOption(area)}
            onValueChange={(selectedValue) =>
              update({
                area: "",
                areaMatch: "",
                ...scheduleAreaQuery(areaFromOption(selectedValue)),
              })
            }
            options={areaOptions(data?.areas, area)}
          />
        </label>
        <label className="text-sm text-slate-700">
          Finish from
          <input
            className="mt-1 min-h-11"
            type="date"
            value={dueFrom}
            onChange={(e) => update({ dueFrom: e.target.value })}
          />
        </label>
        <label className="text-sm text-slate-700">
          Finish through
          <input
            className="mt-1 min-h-11"
            type="date"
            value={dueTo}
            onChange={(e) => update({ dueTo: e.target.value })}
          />
        </label>
        {commissioning(project).sourceProgrammeSummary && (
          <label className="text-sm text-slate-700">
            Programme
            <FieldSelect
              className="mt-1 min-h-11"
              value={projection}
              onValueChange={(selectedValue) =>
                update({ projection: selectedValue })
              }
              options={[
                { value: "working", label: "Working schedule" },
                { value: "source", label: "Original P6" },
              ]}
            />
          </label>
        )}
        {(l3 || q || dueFrom || dueTo || attention || area !== undefined) && (
          <Button
            variant="ghost"
            onClick={() =>
              update({
                l3: "",
                q: "",
                dueFrom: "",
                dueTo: "",
                attention: "",
                area: "",
                areaMatch: "",
              })
            }
          >
            Clear filters
          </Button>
        )}
      </div>
      {data && hasModule(currentUser, "commissioning") && (
        <Link className={styles.action} href={"/schedule?" + scheduleQuery}>
          Open these activities in Schedule
        </Link>
      )}
      {data && !data.rows.length && (
        <p className="text-sm text-slate-600">
          {data.total
            ? "No activities match these filters."
            : "This programme has no saved activities."}
        </p>
      )}
      {!!data?.rows.length && (
        <div
          className={styles.records + " overflow-x-auto!"}
          role="region"
          aria-label="Schedule activity details"
          tabIndex={0}
        >
          <table className="w-full text-left text-sm text-slate-800">
            <thead>
              <tr className="border-b">
                {[
                  "Activity",
                  "Source",
                  "Start",
                  "Finish",
                  "L3 signed off",
                  "Progress",
                  "More",
                ].map((label) => (
                  <th
                    key={label}
                    className="px-3 py-2.5 font-semibold whitespace-nowrap"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr
                  key={row.id}
                  className="border-b border-slate-200 align-top last:border-b-0"
                >
                  <td className="min-w-48 px-2 py-3">
                    <span className="block text-xs text-slate-600">
                      {row.activityId}
                    </span>
                    {row.href ? (
                      <Link
                        prefetch={false}
                        className="font-medium text-teal-900 underline decoration-teal-200 underline-offset-2 hover:decoration-teal-800"
                        href={row.href}
                      >
                        {row.name}
                      </Link>
                    ) : (
                      row.name
                    )}
                  </td>
                  <td className="px-2 py-3">{row.basis}</td>
                  <td className="whitespace-nowrap px-2 py-3">
                    {row.start ?? "Not recorded"}
                  </td>
                  <td className="whitespace-nowrap px-2 py-3">
                    {row.finish ?? "Not recorded"}
                  </td>
                  <td className="px-2 py-3">{l3Labels[row.l3]}</td>
                  <td className="px-2 py-3">
                    {row.percent === undefined
                      ? "Not recorded"
                      : row.percent + "%"}
                  </td>
                  <td className="px-2 py-3">
                    <details>
                      <summary className="cursor-pointer">Details</summary>
                      <dl className="mt-2 min-w-48 space-y-1">
                        {Object.entries({
                          "Baseline start": row.baselineStart,
                          "Baseline finish": row.baselineFinish,
                          "Actual finish": row.actualFinish,
                          Area: row.areas.join(", ") || undefined,
                          Phase: row.phase,
                          MOP: row.mop,
                          "L4 script": row.script,
                          SOO: row.soo,
                          ...(row.tasks === null
                            ? {}
                            : { "Linked tasks": row.tasks }),
                        }).map(([key, value]) => (
                          <div key={key}>
                            <dt className="font-medium">{key}</dt>
                            <dd>{value ?? "Not recorded"}</dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.matching > data.pageSize && (
        <nav
          aria-label="Schedule report pages"
          className="flex items-center gap-3"
        >
          <Button
            variant="outline"
            disabled={!data.page}
            onClick={() => update({ page: String(data.page - 1) })}
          >
            Previous
          </Button>
          <span>
            Page {data.page + 1} of {Math.ceil(data.matching / data.pageSize)}
          </span>
          <Button
            variant="outline"
            disabled={(data.page + 1) * data.pageSize >= data.matching}
            onClick={() => update({ page: String(data.page + 1) })}
          >
            Next
          </Button>
        </nav>
      )}
    </section>
  );
}
