import type { User } from "./domain";
import type { readDashboardMetrics } from "../server/schedule-records";

export type OverviewMetrics = Awaited<ReturnType<typeof readDashboardMetrics>>;
export type OverviewPreload = Promise<{
  projectId: string;
  data: OverviewMetrics;
} | null>;

/** Project membership is checked separately for the selected project on both sides. */
export function overviewViewer(user: User) {
  return JSON.stringify([
    user.id,
    user.companyId,
    user.role,
    user.modules ? [...user.modules].sort() : null,
  ]);
}

export function currentOverviewMetrics(
  metrics: OverviewMetrics,
  version: number,
  day: string,
) {
  return (
    metrics.summary.version === version &&
    metrics.progress.revision.register === version &&
    metrics.summary.asOf === day &&
    metrics.progress.asOf === day
  );
}
