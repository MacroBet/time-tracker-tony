import type { Project } from "./domain";

export function defaultWorkspaceProject(projects: Project[], mode: string) {
  return (
    (mode === "demo"
      ? projects.find((p) => p.id === "p-demo-rich")
      : undefined) ?? projects[0]
  );
}

/** A browser preference. The workspace still verifies membership before selecting it. */
export function recentProjectKey(userId: string, mode: string) {
  return `fieldtrack:recent-project:${mode}:${userId}`;
}

export function readRecentProject(userId: string, mode: string) {
  try {
    return window.localStorage.getItem(recentProjectKey(userId, mode));
  } catch {
    return null;
  }
}
