import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CircleAlert,
  ArrowUpRight,
  ClipboardList,
  CornerDownRight,
  HardHat,
} from "lucide-react";
import { Button } from "../components/ui/button";

import {
  MetricValue,
  StatusComposition,
} from "../components/DashboardMetricStrip";
import metricStyles from "../components/DashboardOperations.module.css";
import { CommissioningBrief } from "../components/CommissioningBrief";
import { DashboardOverdueAreas } from "../components/DashboardOverdueAreas";
import { DashboardSampleBriefing } from "../components/DashboardSampleBriefing";

export const metadata = { title: "Explore Northbank" };

// Read-only teaching example. The route has no workspace, session or repository dependency.
const asOf = "2026-11-30";
type Example = {
  id: string;
  name: string;
  area: "A" | "B";
  finish: string;
  done?: boolean;
  evidence?: { asset: string; requirement: string; role: string };
};
const activities: Example[] = [
  {
    id: "NB-001",
    name: "Check AHU installation",
    area: "A",
    finish: "2026-11-05",
    done: true,
  },
  {
    id: "NB-002",
    name: "Inspect pump base",
    area: "A",
    finish: "2026-11-06",
    done: true,
  },
  {
    id: "NB-003",
    name: "Check panel connections",
    area: "A",
    finish: "2026-11-09",
    done: true,
  },
  {
    id: "NB-004",
    name: "Flush heating circuit",
    area: "A",
    finish: "2026-11-12",
    done: true,
  },
  {
    id: "NB-005",
    name: "Verify valve positions",
    area: "A",
    finish: "2026-11-16",
    done: true,
  },
  {
    id: "NB-006",
    name: "Review as-built drawings",
    area: "A",
    finish: "2026-11-19",
    done: true,
  },
  {
    id: "NB-007",
    name: "Check room readiness",
    area: "A",
    finish: "2026-11-20",
    done: true,
  },
  {
    id: "NB-014",
    name: "AHU-01 functional test",
    area: "A",
    finish: "2026-11-25",
    evidence: { asset: "AHU-01", requirement: "Torque Report", role: "Vendor" },
  },
  {
    id: "NB-021",
    name: "Verify pump controls",
    area: "A",
    finish: "2026-11-27",
    evidence: { asset: "P-01", requirement: "BMS PTP Testing", role: "Constr" },
  },
  { id: "NB-022", name: "Test alarm outputs", area: "A", finish: "2026-12-02" },
  {
    id: "NB-023",
    name: "Witness the integrated test",
    area: "A",
    finish: "2026-12-04",
  },
  { id: "NB-024", name: "Handover review", area: "A", finish: "2026-12-08" },
  {
    id: "NB-031",
    name: "Inspect switchboard",
    area: "B",
    finish: "2026-11-10",
    done: true,
  },
  {
    id: "NB-032",
    name: "Check panel labelling",
    area: "B",
    finish: "2026-11-13",
    done: true,
  },
  {
    id: "NB-033",
    name: "Verify sensor locations",
    area: "B",
    finish: "2026-11-18",
    done: true,
  },
  {
    id: "NB-034",
    name: "Verify airflow readings",
    area: "B",
    finish: "2026-12-01",
  },
  {
    id: "NB-035",
    name: "Witness generator test",
    area: "B",
    finish: "2026-12-07",
  },
  {
    id: "NB-036",
    name: "Close equipment register",
    area: "B",
    finish: "2026-12-09",
  },
];
const late = (row: Example) => !row.done && row.finish < asOf;
const dateLabel = (date: string) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(date));
type Filter = "late" | "completed" | "all";
function demoHref(
  area: string,
  status: Filter,
  activity?: string,
  anchor = "",
) {
  const p = new URLSearchParams();
  if (area) p.set("area", area);
  if (status !== "all") p.set("status", status);
  if (activity) p.set("activity", activity);
  return "/demo" + (p.size ? "?" + p.toString() : "") + anchor;
}
export default async function DemoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const area = params.area === "A" || params.area === "B" ? params.area : "";
  const status: Filter =
    params.status === "completed" || params.status === "late"
      ? params.status
      : "all";
  const scoped = activities.filter((row) => !area || row.area === area);
  const visible = scoped.filter(
    (row) => status === "all" || (status === "late" ? late(row) : row.done),
  );
  const selected = visible.find((row) => row.id === params.activity);
  const completed = scoped.filter((row) => row.done).length;
  const overdue = scoped.filter(late).length;
  const scheduled = scoped.filter((row) => row.finish <= asOf).length;
  const metrics: { label: string; value: number; status: Filter }[] = [
    { label: "Schedule activities", value: scoped.length, status: "all" },
    {
      label: "Completed",
      value: completed,
      status: "completed",
    },
    {
      label: "Open and late",
      value: overdue,
      status: "late",
    },
  ];
  const dates = [...new Set([asOf, ...scoped.map((row) => row.finish)])].sort();
  const lateByArea = [...new Set(scoped.map((row) => row.area))]
    .map((id) => ({
      id,
      label: "Area " + id,
      count: scoped.filter((row) => row.area === id && late(row)).length,
      href: demoHref(id, "late", undefined, "#records"),
    }))
    .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
  const pct = (count: number) =>
    scoped.length ? (100 * count) / scoped.length : null;
  const points = dates.map((date) => ({
    date,
    planned: pct(scoped.filter((row) => row.finish <= date).length),
    actual: date === asOf ? pct(completed) : null,
  }));
  const requiredEvidence = scoped.flatMap((row) =>
    row.evidence && !row.done ? [{ ...row, evidence: row.evidence }] : [],
  );
  return (
    <main className="min-h-dvh bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 border-b border-slate-300 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-2 sm:px-8">
          <div className="flex shrink-0 items-center gap-2 font-semibold">
            <HardHat
              aria-hidden="true"
              className="hidden size-5 shrink-0 text-teal-800 min-[420px]:block"
            />
            <span className="flex min-w-0 flex-col leading-tight sm:flex-row sm:items-center sm:gap-2">
              FieldTrack
              <span className="whitespace-nowrap text-xs font-medium text-teal-800 sm:border-l sm:pl-2">
                Demo · sample data
              </span>
            </span>
          </div>
          <div className="ml-auto flex items-center gap-1 sm:gap-3">
            <DashboardSampleBriefing
              key={area}
              scope={area ? "Area " + area : "All areas"}
              asOf={asOf}
              completed={completed}
              planned={scheduled}
              total={scoped.length}
              overdue={overdue}
              completedHref={demoHref(area, "completed", undefined, "#records")}
              overdueHref={demoHref(area, "late", undefined, "#records")}
              evidence={requiredEvidence.map((row) => ({
                id: row.id,
                ...row.evidence,
                href: demoHref(area, "all", row.id, "#record"),
              }))}
            />
            <Button variant="ghost" asChild>
              <Link
                href="/"
                prefetch={false}
                aria-label="Leave demo"
                title="Leave demo"
              >
                <span className="hidden sm:inline">Leave demo</span>
                <span
                  aria-hidden="true"
                  className="hidden min-[380px]:inline sm:hidden"
                >
                  Leave
                </span>{" "}
                <ArrowRight />
              </Link>
            </Button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-7xl space-y-4 px-3 py-4 sm:px-8 sm:py-6">
        <CommissioningBrief
          heading="h1"
          title="Northbank commissioning"
          location={
            area
              ? `Area ${area} · sample project`
              : "All areas · sample project"
          }
          asOf={asOf}
          actualLabel="Activities completed"
          planLabel="Scheduled"
          actual={pct(completed)}
          planned={pct(scheduled)}
          points={points}
          areaBreakdown={<DashboardOverdueAreas rows={lateByArea} />}
          actions={
            <Link href={demoHref(area, "late", undefined, "#records")}>
              Review late activities <ArrowUpRight size={14} />
            </Link>
          }
        />
        <div
          className={
            requiredEvidence.length && !selected && status === "all"
              ? "grid gap-3 lg:grid-cols-[1.25fr_1fr]"
              : ""
          }
        >
          <section
            className={metricStyles.summaryPair}
            aria-label="Schedule status"
          >
            <div className={metricStyles.summaryPanel}>
              <div className={metricStyles.panelHeader}>
                <h2 className={metricStyles.panelTitle}>Schedule status</h2>
                <nav
                  aria-label="Filter by area"
                  className="flex items-center gap-0.5 text-xs"
                >
                  {["", "A", "B"].map((value) => (
                    <Link
                      key={value}
                      href={demoHref(value, status)}
                      scroll={false}
                      aria-current={area === value ? "true" : undefined}
                      className="inline-flex min-h-11 items-center rounded-md px-2 font-medium text-slate-600 hover:text-teal-900 aria-[current=true]:font-bold aria-[current=true]:text-teal-800 aria-[current=true]:underline aria-[current=true]:decoration-2 aria-[current=true]:underline-offset-4"
                    >
                      {value ? "Area " + value : "All areas"}
                    </Link>
                  ))}
                </nav>
              </div>
              <div className={metricStyles.metricGrid}>
                {metrics.map((m) => (
                  <Link
                    key={m.status}
                    className={metricStyles.metric}
                    href={demoHref(area, m.status, undefined, "#records")}
                    aria-current={status === m.status ? "true" : undefined}
                  >
                    <MetricValue
                      label={m.label}
                      value={m.value}
                      tone={
                        m.status === "completed"
                          ? "complete"
                          : m.status === "late"
                            ? "overdue"
                            : "neutral"
                      }
                      linked
                    />
                  </Link>
                ))}
              </div>
              <div className={metricStyles.stripFooter}>
                <StatusComposition
                  label="Working schedule"
                  segments={[
                    { label: "Completed", tone: "complete", value: completed },
                    {
                      label: "Open and late",
                      tone: "overdue",
                      value: scoped.filter(late).length,
                    },
                    {
                      label: "Other open",
                      tone: "other",
                      value: scoped.filter((row) => !row.done && !late(row))
                        .length,
                    },
                  ]}
                />
              </div>
            </div>
          </section>
          {!selected && status === "all" && !!requiredEvidence.length && (
            <section
              aria-label="Evidence requirements"
              className="rounded-xl border border-slate-200 bg-white px-4 py-3 sm:px-5"
            >
              <h2 className="mb-1 flex items-center gap-2 text-base font-semibold">
                <ClipboardList size={17} className="text-teal-800" />
                Evidence requirements
                <span className="ml-auto flex items-center gap-1.5 text-xs font-medium text-slate-600">
                  <span
                    className="size-2 rounded-sm bg-amber-400"
                    aria-hidden
                  />
                  L2 Yellow Tag
                </span>
              </h2>
              <ul className="divide-y divide-slate-100">
                {requiredEvidence.map((row) => (
                  <li key={row.id}>
                    <Link
                      href={demoHref(area, "all", row.id, "#record")}
                      className="group flex min-h-12 items-center justify-between gap-3 border-t border-slate-100 py-2"
                    >
                      <span>
                        <span className="block text-sm font-semibold text-slate-800 group-hover:underline">
                          {row.evidence.asset} · {row.evidence.requirement}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-slate-600">
                          <CornerDownRight size={12} />
                          {row.name}
                        </span>
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-2 text-xs font-medium text-slate-600">
                        {row.evidence.role}
                        <ArrowUpRight size={16} className="text-teal-800" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        {selected ? (
          <section
            id="record"
            className="scroll-mt-20 space-y-4 rounded-xl border bg-white p-4 sm:p-6"
          >
            <Link
              className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-blue-700"
              href={demoHref(area, status, undefined, "#records")}
            >
              <ArrowLeft className="size-4" />
              Back to activities
            </Link>
            <h2 className="text-2xl font-semibold">{selected.name}</h2>
            <p className="text-sm text-slate-600">
              {selected.id} · Area {selected.area} · Finish{" "}
              {dateLabel(selected.finish)} ·{" "}
              {late(selected)
                ? "Open and late"
                : selected.done
                  ? "Completed"
                  : "Open"}
            </p>
            {selected.evidence ? (
              <div className="space-y-2 border-t pt-4">
                <h3 className="font-semibold">
                  {selected.evidence.asset} · L2 Yellow Tag
                </h3>
                <p className="flex items-center gap-2 text-amber-900">
                  <CircleAlert className="size-4" />
                  Missing evidence · {selected.evidence.requirement}
                </p>
                <p className="text-sm text-slate-600">
                  Responsible role in this sample · {selected.evidence.role}
                </p>
              </div>
            ) : (
              <p className="border-t pt-4 text-sm text-slate-600">
                No tag requirement is linked to this sample activity.
              </p>
            )}
          </section>
        ) : (
          <section
            id="records"
            className="scroll-mt-20 rounded-xl border bg-white"
          >
            <div className="flex flex-wrap justify-between gap-2 border-b px-4 py-3 sm:px-5">
              <div>
                <h2 className="text-lg font-semibold">
                  {status === "late"
                    ? "Late activities"
                    : status === "completed"
                      ? "Completed activities"
                      : "Schedule activities"}
                </h2>
                <p className="text-sm text-slate-600">
                  {visible.length} of {scoped.length} activities ·{" "}
                  {area ? "Area " + area : "All areas"}
                </p>
              </div>
              {(area || status !== "all") && (
                <Button variant="ghost" asChild>
                  <Link href="/demo" scroll={false}>
                    Clear filters
                  </Link>
                </Button>
              )}
            </div>
            <ul className="divide-y">
              {visible.map((row) => (
                <li key={row.id}>
                  <Link
                    className="group flex min-h-12 items-center justify-between gap-3 px-4 py-2 hover:bg-teal-50/60 sm:px-5"
                    href={demoHref(area, status, row.id, "#record")}
                  >
                    <div>
                      <span className="block font-medium text-slate-800 group-hover:text-teal-800">
                        {row.name}
                      </span>
                      <span className="text-xs text-slate-600">
                        {row.id} · Area {row.area} · {dateLabel(row.finish)}
                      </span>
                    </div>
                    <span className="flex shrink-0 items-center gap-1 text-sm">
                      {row.done ? (
                        <>
                          <CheckCircle2 className="size-4 text-teal-700" />
                          Done
                        </>
                      ) : late(row) ? (
                        <>
                          <CircleAlert className="size-4 text-amber-800" />
                          {Math.round(
                            (Date.parse(asOf) - Date.parse(row.finish)) /
                              86_400_000,
                          )}
                          d late
                        </>
                      ) : (
                        "Open"
                      )}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            {!visible.length && (
              <p role="status" className="p-4 text-slate-600">
                No activities match these filters.
              </p>
            )}
          </section>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-5">
          <p className="text-sm text-slate-600">
            Project administrators can create an empty project in their
            workspace.
          </p>
          <Button asChild>
            <Link href="/?start=project" prefetch={false}>
              Create a project <ArrowRight />
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
