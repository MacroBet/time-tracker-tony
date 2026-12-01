import type { Project, Role } from "./domain";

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
/** A routing hint scoped to this account. The server independently checks project access. */
export function recentProjectCookie(userId: string, mode: string) {
  return `fieldtrack_recent_${encodeURIComponent(mode)}_${encodeURIComponent(userId)}`;
}

export function readRecentProject(userId: string, mode: string) {
  try {
    return window.localStorage.getItem(recentProjectKey(userId, mode));
  } catch {
    return null;
  }
}

/** After sign-in, carry a preference as a hint. Only the server can grant access. */
export function projectEntryPath(
  home: string,
  role: Role,
  recent: string | null,
  startProject: boolean,
) {
  if (role === "admin" && startProject) return "/setup";
  if (role === "admin" && !recent) return "/projects";
  if (home === "/overview" && recent && recent.length <= 256) {
    return `/overview?${new URLSearchParams({ recentProject: recent })}`;
  }
  return home;
}
