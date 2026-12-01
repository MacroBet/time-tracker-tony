import type { User } from "./domain";
import { canUseCopilot, hasModule } from "./module-access";

export const ASSISTANT_OPEN_EVENT = "fieldtrack:open-assistant";
export const DASHBOARD_BRIEFING_ID = "dashboard-project-briefing";
const briefingPrefix = "#project-briefing/";

export function dashboardBriefingFragment(
  actor: string,
  project: string,
  revision: number,
) {
  return `${briefingPrefix}${encodeURIComponent(actor)}/${encodeURIComponent(project)}/${revision}`;
}

export function readDashboardBriefingFragment(hash: string) {
  if (!hash.startsWith(briefingPrefix)) return null;
  const parts = hash.slice(briefingPrefix.length).split("/");
  if (parts.length !== 3) return null;
  try {
    const [actor, project, revision] = parts.map(decodeURIComponent);
    return { actor, project, revision };
  } catch {
    return null;
  }
}
export type AssistantEntryRequest = {
  input: "voice" | "text";
  projectId: string;
  sourceView: boolean;
  briefingVersion?: number;
};

export function dashboardBriefingIntent(
  data: { actor?: string; project?: string; revision?: string },
  user: User,
  activeProject: string,
  projectIds: readonly string[],
): AssistantEntryRequest | null {
  if (
    data.actor !== user.id ||
    data.project !== activeProject ||
    !projectIds.includes(activeProject) ||
    !canUseCopilot(user) ||
    !hasModule(user, "dashboard") ||
    !/^(?:0|[1-9]\d*)$/.test(data.revision ?? "")
  )
    return null;
  const revision = Number(data.revision);
  return Number.isSafeInteger(revision)
    ? {
        input: "text",
        projectId: activeProject,
        sourceView: false,
        briefingVersion: revision,
      }
    : null;
}
