import { LEVELS, type Level, type ProjectConfig } from "./commissioning";
import type { SourceActivityView } from "./programme-source";
import type { scheduleRegister, ScheduleAreaAsset } from "./schedule-register";
import { scheduleActivityIdentity } from "./schedule-search";
import { taskScheduleHref } from "./task-schedule-links";

type ScheduleIndex = ReturnType<typeof scheduleRegister>;
export type MilestoneEdge = "start" | "finish";
export type LevelDate = {
  basis: "milestone" | "equipment";
  date?: string;
  missingActivity?: boolean;
  activity?: { code: string; name: string; href: string };
};
export type DashboardMilestones = Partial<
  Record<Level, Partial<Record<MilestoneEdge, LevelDate>>>
>;

/** Project milestones use a specific saved activity. An unpinned level shows
 * the current date range of its explicitly linked, applicable equipment. */
export function dashboardMilestones(
  index: ScheduleIndex,
  assets: ScheduleAreaAsset[],
  pins: ProjectConfig["levelMilestones"],
  projectId: string,
  canOpenSchedule: boolean,
) {
  const result: DashboardMilestones = {};
  function point(
    basis: LevelDate["basis"],
    edge: MilestoneEdge,
    row?: SourceActivityView,
  ): LevelDate {
    const date = row?.[edge];
    if (!row) return { basis, missingActivity: true };
    if (!canOpenSchedule) return { basis, date };
    return {
      basis,
      date,
      activity: {
        code: row.activityId,
        name: row.name,
        href: taskScheduleHref(
          projectId,
          scheduleActivityIdentity(row, index.summary.sha256),
        ),
      },
    };
  }
  for (const asset of assets) {
    for (const level of asset.levels ?? []) {
      const ref = asset.levelActivities?.[level];
      if (!ref) continue;
      const id = index.resolveReference(ref);
      const row = id ? index.byId.get(id)?.activity : undefined;
      const span = (result[level] ??= {});
      for (const edge of ["start", "finish"] as const) {
        const candidate = row?.[edge],
          previous = span[edge]?.date;
        if (
          !span[edge] ||
          (span[edge]?.missingActivity && row) ||
          (candidate &&
            (!previous ||
              (edge === "start" ? candidate < previous : candidate > previous)))
        )
          span[edge] = point("equipment", edge, row);
      }
    }
  }
  for (const level of LEVELS) {
    const binding = pins?.[level];
    if (!binding) continue;
    const span = (result[level] ??= {});
    for (const edge of ["start", "finish"] as const) {
      const ref = binding[edge];
      if (!ref) continue;
      const id = index.resolveReference(ref);
      span[edge] = point(
        "milestone",
        edge,
        id ? index.byId.get(id)?.activity : undefined,
      );
    }
  }
  return result;
}

export function daysToMilestone(date: string, asOf: string) {
  const days = Math.round((Date.parse(date) - Date.parse(asOf)) / 86_400_000);
  return days === 0 ? "Today" : days > 0 ? `In ${days}d` : `${-days}d ago`;
}
