import { homeFor } from "@/lib/domain";
import { hasModule } from "@/lib/commissioning";
import { Overview } from "@/app/components/Overview";
import { OverviewMetricsProvider } from "@/app/components/OverviewMetrics";
import { overviewViewer } from "@/lib/overview-metrics";
import { defaultWorkspaceProject } from "@/lib/recent-project";
import { dashboardViewFromParams } from "@/lib/dashboard-views";
import { currentPageUser } from "@/server/auth";
import { readDashboardMetrics } from "@/server/schedule-records";
import { loadWorkspacePage } from "@/server/workspace-page";
import { dataMode } from "@/server/config";
import { redirect } from "next/navigation";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [user, search] = await Promise.all([currentPageUser(), searchParams]);
  if (!user) redirect("/");
  if (!hasModule(user, "dashboard") && !hasModule(user, "reports"))
    redirect(homeFor(user));
  if (user.role === "worker") redirect("/dashboard");
  const canDashboard = hasModule(user, "dashboard");
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first !== undefined) query.set(key, first);
  }
  const view = dashboardViewFromParams(query, canDashboard);
  if (!canDashboard || (view.success && view.data.kind !== "overview"))
    return <Overview />;
  const requestedId = query.get("projectId") || undefined;
  // Stream the read next to the page. A different browser project preference can use the regular API.
  const metrics = (async () => {
    const projectId =
      requestedId ??
      defaultWorkspaceProject(
        (await loadWorkspacePage(user)).projects,
        dataMode(),
      )?.id;
    if (!projectId) return null;
    return { projectId, data: await readDashboardMetrics(projectId, user) };
  })().catch(() => null);
  return (
    <OverviewMetricsProvider
      initial={{ requestedId, viewer: overviewViewer(user), metrics }}
    >
      <Overview />
    </OverviewMetricsProvider>
  );
}
