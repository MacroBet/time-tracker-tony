"use client";
import Link from "./WorkspaceLink";
import { useSearchParams } from "next/navigation";
import { readScheduleArea, scheduleAreaQuery } from "@/lib/schedule-area";
import { ArrowUpRight, ListTodo } from "lucide-react";
import { commissioning, hasModule } from "@/lib/commissioning";
import { projectDate, type Project } from "@/lib/domain";
import { dashboardViewHref } from "@/lib/dashboard-views";
import type { ProjectProgress } from "@/lib/project-progress";
import { useApp } from "../contexts/AppContext";
import {
  CommissioningBrief,
  CommissioningBriefIdentity,
} from "./CommissioningBrief";
import { DashboardOverdueAreas } from "./DashboardOverdueAreas";
import type { OverviewMetrics } from "@/lib/overview-metrics";

export function DashboardProgrammeIdentity({
  project,
  asOf = projectDate(),
}: {
  project: Project;
  asOf?: string;
}) {
  const { currentUser, overview } = useApp();
  const state = commissioning(project);
  const qs = new URLSearchParams({ projectId: project.id });
  const needsSetup =
    currentUser.role === "admin" &&
    !(overview?.managedActivities ?? state.schedule.length) &&
    !state.sourceProgrammeSummary;
  return (
    <CommissioningBriefIdentity
      title={project.name}
      location={project.location}
      asOf={asOf}
      revision={state.version}
      actions={
        <>
          {needsSetup && (
            <Link href={`/setup?${qs}`}>
              Continue setup <ArrowUpRight size={14} />
            </Link>
          )}
          {hasModule(currentUser, "commissioning") && (
            <Link aria-label="View Schedule" href={`/schedule?${qs}`}>
              View Schedule <ArrowUpRight size={14} />
            </Link>
          )}
          {hasModule(currentUser, "tasks") && (
            <Link href={`/supervisor?${qs}&view=tasks&queue=all`}>
              <ListTodo size={14} />
              Task list
            </Link>
          )}
        </>
      }
    />
  );
}

export function DashboardProgrammeBriefing({
  project,
  result,
  summary,
  error,
  onRetry,
}: {
  project: Project;
  result?: ProjectProgress;
  summary?: OverviewMetrics["summary"];
  error?: string;
  onRetry?: () => void;
}) {
  const { currentUser } = useApp();
  const search = useSearchParams();
  const selectedArea = readScheduleArea(
    search.get("scheduleArea"),
    search.get("scheduleAreaMatch"),
  );
  const areas = (summary?.overdueByArea ?? [])
    .filter(({ area }) => selectedArea === undefined || area === selectedArea)
    .map(({ area, count }) => ({
      id: area,
      label: area ?? "Area not recorded",
      count,
      href: hasModule(currentUser, "reports")
        ? "/overview?" +
          new URLSearchParams({
            projectId: project.id,
            panel: "report",
            view: "schedule",
            attention: "late",
            ...scheduleAreaQuery(area),
          })
        : undefined,
    }));
  const available =
    result && !result.sourceUnavailable && !error ? result : undefined;
  return (
    <CommissioningBrief
      key={`${project.id}:${result?.revision.register}:${result?.asOf}`}
      plotScope="Whole project"
      asOf={result?.asOf ?? projectDate()}
      actual={available?.actualToday ?? null}
      planned={available?.plannedToday ?? null}
      partial={
        available
          ? available.actualCoveragePartial ||
            available.plannedRecorded < available.total
          : false
      }
      points={available?.points ?? []}
      areaBreakdown={
        areas.length ? (
          <DashboardOverdueAreas
            rows={areas}
            shared={
              selectedArea !== undefined ? 0 : summary?.overdueInMultipleAreas
            }
            workspace
          />
        ) : undefined
      }
      notice={
        error ??
        (result?.sourceUnavailable
          ? "The source Schedule is unavailable."
          : !result
            ? "Loading programme figures…"
            : !result.total
              ? "Add Schedule activities to see project progress."
              : undefined)
      }
      onRetry={error || result?.sourceUnavailable ? onRetry : undefined}
      plotLink={
        <Link
          aria-label="Explore curve"
          href={dashboardViewHref(project.id, {
            kind: "progress",
            comparison: "overall",
          })}
        >
          Programme curve <ArrowUpRight size={14} />
        </Link>
      }
    />
  );
}
