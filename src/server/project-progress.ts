import "server-only";
import { hasModule } from "@/lib/commissioning";
import { projectDate, type User } from "@/lib/domain";
import { canManage } from "@/lib/permissions";
import {
  buildProjectProgress,
  projectProgressPopulation,
} from "@/lib/project-progress";
import { resolveWorkingSourceIndex } from "@/lib/schedule-working";
import { requireUser } from "./auth";
import { requireCondition } from "./errors";
import { json } from "./http";
import { loadDashboardSchedule } from "./repository";

/** Fresh membership-scoped reads. Complete records stay on the server; the API returns only aggregates. */
export async function loadScheduleData(
  projectId: string,
  view: "dashboard" | "dashboard-metrics" | "reports" | "tasks",
  projection: "working" | "source" = "working",
  includeAssetAreas = true,
  pageUser?: User,
) {
  // A page may supply its authenticated request-local actor. API reads always resolve their session.
  const user = pageUser ?? (await requireUser());
  const requiredModule = view === "dashboard-metrics" ? "dashboard" : view;
  requireCondition(
    canManage(user) &&
      hasModule(user, requiredModule) &&
      (requiredModule !== "tasks" || hasModule(user, "commissioning")),
    403,
    "Management and access to this view are required.",
  );
  const { state, source } = await loadDashboardSchedule(
    projectId,
    user.id,
    includeAssetAreas,
    requiredModule === "tasks" ||
      (requiredModule === "reports" && hasModule(user, "tasks")),
    view === "dashboard-metrics" ? "dashboard-metrics" : "schedule",
  );
  return checkedScheduleSnapshot({ state, source }, user, projection);
}

export function checkedScheduleSnapshot(
  { state, source }: Awaited<ReturnType<typeof loadDashboardSchedule>>,
  user: User,
  projection: "working" | "source" = "working",
) {
  requireCondition(
    (state.sourceProgrammeSummary?.sha256 ?? null) ===
      (source?.summary.sha256 ?? null),
    409,
    "The source Schedule changed while loading. Refresh the Dashboard.",
  );
  requireCondition(
    projection === "source" ||
      !state.workingSchedule ||
      state.workingSchedule.sourceSha256 ===
        (source?.summary.sha256 ?? "managed"),
    409,
    "The working Schedule changed. Refresh the Dashboard.",
  );
  return { state, source, user };
}

export function snapshotProgress(
  { state, source }: Awaited<ReturnType<typeof loadDashboardSchedule>>,
  asOf: string,
) {
  const workingSource = source
    ? resolveWorkingSourceIndex(source, state.workingSchedule)
    : undefined;
  return buildProjectProgress(
    projectProgressPopulation(state, workingSource),
    asOf,
  );
}

export async function getProjectProgress(_request: Request, projectId: string) {
  const snapshot = await loadScheduleData(
    projectId,
    "dashboard-metrics",
    "working",
    false,
  );
  return json(snapshotProgress(snapshot, projectDate()));
}
