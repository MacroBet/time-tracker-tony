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
