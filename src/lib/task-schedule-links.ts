import type { Task } from "./domain";
import type { scheduleRegister } from "./schedule-register";
import { scheduleActivityIdentity } from "./schedule-search";
import type { WorkingSchedule } from "./schedule-working";

type Link =
  | {
      status: "linked";
      activityId: string;
      identity: string;
      basis: "P6" | "Managed" | "Working addition";
      start?: string;
      finish?: string;
      durationDays?: number;
    }
  | { status: "missing" | "ambiguous" };

export type TaskScheduleLinks = {
  references: Record<string, Link>;
  additions: Record<string, Link>;
};

/** Resolve only recorded task references in the membership-scoped working programme. */
export function taskScheduleLinks(
  register: ReturnType<typeof scheduleRegister>,
  references: readonly string[],
  additions: WorkingSchedule["addedActivities"] = [],
): TaskScheduleLinks {
  const counts = new Map<string, number>();
  const managedCounts = new Map<string, number>();
  for (const row of register.activities) {
    counts.set(row.activityId, 1 + (counts.get(row.activityId) ?? 0));
    if (row.registerActivity)
      managedCounts.set(
        row.activityId,
        1 + (managedCounts.get(row.activityId) ?? 0),
      );
  }
  const resolve = (id: string | undefined): Link => {
    const detail = id ? register.byId.get(id) : undefined;
    const row = detail?.activity;
    return row
      ? {
          status: "linked",
          activityId: row.activityId,
          identity: scheduleActivityIdentity(row, register.summary.sha256),
          basis: row.registerActivity
            ? "Managed"
            : detail!.sourceLine
              ? "P6"
              : "Working addition",
          start: row.start,
          finish: row.finish,
          durationDays: row.durationDays,
        }
      : { status: "missing" };
  };
  const byRef = references.map((ref) => {
    const id = register.resolveReference(ref);
    // Managed legacy data with duplicate codes has no unique address in the Gantt.
    const row = id ? register.byId.get(id)?.activity : undefined;
    const duplicate =
      row?.registerActivity && (managedCounts.get(row.activityId) ?? 0) > 1;
    const result: Link =
      duplicate || (!id && (counts.get(ref) ?? 0) > 1)
        ? { status: "ambiguous" }
        : resolve(id);
    return [ref, result] as const;
  });
  const byTask = new Map<string, Link>();
  for (const added of additions) {
    const row = register.byId.get(added.internalId)?.activity;
    byTask.set(
      added.taskId,
      byTask.has(added.taskId)
        ? { status: "ambiguous" }
        : resolve(
            row?.activityId === added.activityId ? added.internalId : undefined,
          ),
    );
  }
  return {
    references: Object.fromEntries(byRef),
    additions: Object.fromEntries(byTask),
  };
}

export function taskScheduleTarget(
  task: Task,
  links?: TaskScheduleLinks,
): Link | { status: "unlinked" } {
  const ref = task.cx?.activityId;
  const direct =
    ref && links && Object.hasOwn(links.references, ref)
      ? links.references[ref]
      : undefined;
  const added =
    links && Object.hasOwn(links.additions, task.id)
      ? links.additions[task.id]
      : undefined;
  if (added && direct) {
    if (
      added.status === "linked" &&
      (ref === added.activityId ||
        ref === added.identity ||
        ref === "managed:" + added.activityId)
    )
      return added;
    return { status: "ambiguous" };
  }
  return direct ?? added ?? { status: ref ? "missing" : "unlinked" };
}

export function taskScheduleHref(
  projectId: string,
  identity: string,
  sourceDetail?: { activity: string; projection?: "working" | "source" },
) {
  return (
    "/schedule?" +
    new URLSearchParams({ projectId, focus: identity, ...sourceDetail })
  );
}
