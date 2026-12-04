import { hasModule } from "./commissioning";
import { canRequestDashboardView } from "./dashboard-view-context";
import { dashboardViewFromParams } from "./dashboard-views";
import type { Project, User } from "./domain";
import { canReadProjectResources } from "./project-resources";
import {
  canReadProjectDetails,
  canReadProjectFinancials,
} from "./project-details";

/** Reopened conversations can outlive a project assignment or a module grant. */
export function canFollowAssistantLink(
  href: string,
  user: User,
  projects: Pick<Project, "id">[],
) {
  if (!href.startsWith("/") || href.startsWith("//")) return true;
  const url = new URL(href, "https://fieldtrack.invalid");
  const projectId = url.searchParams.get("projectId");
  if (projectId && !projects.some((project) => project.id === projectId))
    return false;
  if (url.pathname === "/overview") {
    const view = dashboardViewFromParams(
      url.searchParams,
      hasModule(user, "dashboard"),
    );
    return view.success && canRequestDashboardView(user, view.data);
  }
  if (url.pathname === "/tags")
    return user.role !== "worker" && hasModule(user, "reports");
  if (url.pathname === "/resources") return canReadProjectResources(user);
  if (
    url.pathname === "/assets" ||
    url.pathname === "/checksheets" ||
    url.pathname === "/commissioning"
  )
    return hasModule(user, "commissioning");
  if (url.pathname.startsWith("/tasks/") || url.pathname === "/my-tasks")
    return hasModule(user, "tasks");
  if (url.pathname === "/reports") return hasModule(user, "reports");
  if (url.pathname === "/project-details")
    return url.hash === "#financials"
      ? canReadProjectFinancials(user)
      : canReadProjectDetails(user);
  if (url.pathname === "/schedule")
    return user.role !== "worker" && hasModule(user, "commissioning");
  return true;
}
