"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { apiRequest } from "@/lib/api-client";
import type { Project, Task } from "@/lib/domain";
import {
  taskScheduleHref,
  taskScheduleTarget,
  type TaskScheduleLinks,
} from "@/lib/task-schedule-links";

export function useTaskScheduleLinks(
  project: Project | undefined,
  tasks: Task[],
  enabled: boolean,
) {
  const projectId = project?.id;
  const version = project?.commissioning?.version ?? 0;
  const refs = useMemo(
    () =>
      [
        ...new Set(
          tasks.flatMap((t) => (t.cx?.activityId ? [t.cx.activityId] : [])),
        ),
      ].sort(),
    [tasks],
  );
  const needed = Boolean(
    enabled &&
    projectId &&
    (refs.length ||
      project?.commissioning?.workingSchedule?.addedActivities.length),
  );
  const key = JSON.stringify([projectId, version, refs]);
  const [attempt, retry] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    links?: TaskScheduleLinks;
    error?: string;
  }>();
  useEffect(() => {
    if (!needed || !projectId) return;
    const request = new AbortController();
    void apiRequest<TaskScheduleLinks & { version: number }>(
      "/api/projects/" + encodeURIComponent(projectId) + "/task-schedule-links",
      { signal: request.signal },
    )
      .then((links) => {
        if (request.signal.aborted) return;
        if (links.version !== version)
          throw Error(
            "The project changed. Refresh the workspace to open its current Schedule.",
          );
        setResult({ key, links });
      })
      .catch((failure) => {
        if (!request.signal.aborted)
          setResult({
            key,
            error:
              failure instanceof Error
                ? failure.message
                : "Schedule links could not be loaded.",
          });
      });
    return () => request.abort();
  }, [projectId, version, key, needed, attempt]);
  const current = needed && result?.key === key ? result : undefined;
  return {
    links: current?.links,
    error: current?.error,
    loading: needed && !current,
    retry: () => {
      setResult(undefined);
      retry((value) => value + 1);
    },
  };
}

export function TaskScheduleCell({
  task,
  schedule,
}: {
  task: Task;
  schedule: ReturnType<typeof useTaskScheduleLinks>;
}) {
  if (schedule.loading)
    return <span className="text-xs text-slate-500">Checking…</span>;
  if (schedule.error)
    return <span className="text-xs text-slate-600">Unavailable</span>;
  const target = taskScheduleTarget(task, schedule.links);
  if (target.status === "linked")
    return (
      <Link
        href={taskScheduleHref(task.projectId, target.identity)}
        prefetch={false}
        aria-label={`Open ${target.activityId} in Schedule for ${task.title}`}
        className="inline-flex min-h-11 max-w-full items-center gap-1 break-all rounded text-xs font-medium text-blue-700 underline decoration-blue-200 underline-offset-4 hover:decoration-blue-700 focus-visible:outline-2 focus-visible:outline-blue-700"
      >
        {target.activityId}
        <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0" />
      </Link>
    );
  return (
    <span className="text-xs text-slate-600">
      {target.status === "ambiguous"
        ? "Ambiguous link"
        : target.status === "missing"
          ? "Activity unavailable"
          : "Unlinked"}
    </span>
  );
}
