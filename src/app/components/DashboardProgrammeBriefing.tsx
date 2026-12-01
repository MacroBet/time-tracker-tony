"use client";
import Link from "next/link";
import { ArrowUpRight, ListTodo } from "lucide-react";
import { commissioning, hasModule } from "@/lib/commissioning";
import { projectDate, type Project } from "@/lib/domain";
import { dashboardViewHref } from "@/lib/dashboard-views";
import type { ProjectProgress } from "@/lib/project-progress";
import { useApp } from "../contexts/AppContext";
import { CommissioningBrief } from "./CommissioningBrief";

export function DashboardProgrammeBriefing({
  project,
  result,
  error,
  onRetry,
}: {
  project: Project;
  result?: ProjectProgress;
  error?: string;
  onRetry: () => void;
}) {
  const { currentUser } = useApp();
  const state = commissioning(project);
  const available =
    result && !result.sourceUnavailable && !error ? result : undefined;
  const qs = new URLSearchParams({ projectId: project.id });
  const needsSetup =
    currentUser.role === "admin" &&
    !state.schedule.length &&
    !state.sourceProgrammeSummary;
  return (
    <CommissioningBrief
      key={`${project.id}:${result?.revision.register}:${result?.asOf}`}
      title={project.name}
      location={project.location}
      asOf={result?.asOf ?? projectDate()}
      revision={state.version}
      actual={available?.actualToday ?? null}
      planned={available?.plannedToday ?? null}
      partial={
        available
          ? available.actualCoveragePartial ||
            available.plannedRecorded < available.total
          : false
      }
      points={available?.points ?? []}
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
