import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { homeFor } from "@/lib/domain";
import { hasModule } from "@/lib/module-access";
import { dashboardViewFromParams } from "@/lib/dashboard-views";
import { overviewViewer } from "@/lib/overview-metrics";
import { recentProjectCookie } from "@/lib/recent-project";
import { currentPageUser } from "@/server/auth";
import { dataMode } from "@/server/config";
import { loadOverviewWorkspace } from "@/server/repository";
import { checkedScheduleSnapshot } from "@/server/project-progress";
import { dashboardMetricsFromSnapshot } from "@/server/schedule-records";
import { Overview } from "../components/Overview";
import { OverviewMetricsProvider } from "../components/OverviewMetrics";
import { ResolveOverviewProject } from "../components/ResolveOverviewProject";
import { WorkspaceProvider } from "../components/WorkspaceProvider";

export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, search, jar] = await Promise.all([
    currentPageUser(),
    searchParams,
    cookies(),
  ]);
  if (!user) redirect("/");
  if (!hasModule(user, "dashboard") && !hasModule(user, "reports"))
    redirect(homeFor(user));
  if (user.role === "worker") redirect("/dashboard");
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) query.set(key, first);
  }
  const projectId = query.get("projectId") || undefined;
  const hint =
    query.get("recentProject") ??
    jar.get(recentProjectCookie(user.id, dataMode()))?.value;
  const resolveRecent = !projectId && hint === undefined;
  const canDashboard = hasModule(user, "dashboard");
  const view = dashboardViewFromParams(query, canDashboard);
  const includeMetrics =
    canDashboard && view.success && view.data.kind === "overview";
  const { data, schedule } = await loadOverviewWorkspace(
    user,
    { projectId, recentProject: hint || undefined, resolveRecent },
    false,
    includeMetrics,
  );
  const active = data.overview!.projectId;
  const metrics =
    active && schedule
      ? schedule
          .then((snapshot) => ({
            projectId: active,
            data: dashboardMetricsFromSnapshot(
              active,
              checkedScheduleSnapshot(snapshot, user),
            ),
          }))
          .catch(() => null)
      : Promise.resolve(null);
  return (
    <WorkspaceProvider data={data}>
      {resolveRecent && !active && data.projects.length ? (
        <ResolveOverviewProject />
      ) : (
        <OverviewMetricsProvider
          initial={{
            requestedId: active ?? undefined,
            viewer: overviewViewer(user),
            metrics,
          }}
        >
          <Overview />
        </OverviewMetricsProvider>
      )}
    </WorkspaceProvider>
  );
}
