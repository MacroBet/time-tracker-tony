import { taskKind, PRIORITIES } from "./commissioning";
import { projectRiskExposure } from "./dashboard-indicators";
import { isClosed, type Task } from "./domain";
import type { ProjectDetailsRecord } from "./project-details";
import { projectProgressDate } from "./project-progress";
import { dashboardViewHref } from "./dashboard-views";

type OpenItem = {
  id: string;
  kind: "Risk" | "Issue";
  title: string;
  rating: string;
  severity: number;
  due?: string;
  href: string;
};

/** Match the risk KPI's exposure bands to P1/P3/P5. Within a band the earliest recorded deadline comes first. */
export function dashboardPriorities(
  projectId: string,
  profile?: ProjectDetailsRecord | null,
  issues?: readonly Task[],
) {
  const items: OpenItem[] = [];
  const riskHref = dashboardViewHref(projectId, {
    kind: "governance",
    register: "risk",
  });
  for (const entry of (profile?.id === projectId
    ? profile.details.governance
    : undefined) ?? []) {
    if (entry.kind !== "risk" || entry.status !== "open") continue;
    const { band } = projectRiskExposure([entry]);
    items.push({
      id: entry.id,
      kind: "Risk",
      title: entry.title,
      rating: band ?? "Unrated",
      severity:
        band === "High" ? 1 : band === "Medium" ? 3 : band === "Low" ? 5 : 6,
      due: projectProgressDate(entry.due),
      href:
        riskHref +
        "&" +
        new URLSearchParams({ entry: entry.id }) +
        "#governance",
    });
  }
  for (const task of issues ?? []) {
    if (
      task.projectId !== projectId ||
      taskKind(task) !== "issue" ||
      isClosed(task)
    )
      continue;
    const priority = task.priority ? PRIORITIES.indexOf(task.priority) : -1;
    items.push({
      id: task.id,
      kind: "Issue",
      title: task.title,
      rating: task.priority ?? "Unrated",
      severity: priority < 0 ? 6 : priority + 1,
      due: projectProgressDate(task.scheduleDueDate ?? task.dueDate),
      href: `/tasks/${encodeURIComponent(task.id)}?${new URLSearchParams({ projectId })}`,
    });
  }
  items.sort(
    (a, b) =>
      a.severity - b.severity ||
      (a.due ?? "9999-99-99").localeCompare(b.due ?? "9999-99-99") ||
      a.title.localeCompare(b.title, "en-GB") ||
      a.kind.localeCompare(b.kind) ||
      a.id.localeCompare(b.id),
  );
  return { total: items.length, rows: items.slice(0, 5) };
}
