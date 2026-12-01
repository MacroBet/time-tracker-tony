import { ApiRequestError } from "./api-client";
import type { Bootstrap } from "./domain";
import { hasModule, MODULES } from "./module-access";

/** Project rows are the server's membership-filtered list for this account. */
export function workspaceAccessChange(previous: Bootstrap, next: Bootstrap) {
  const before = previous.currentUser;
  const after = next.currentUser;
  if (before.id !== after.id || previous.mode !== next.mode) return "account";
  if (
    before.role !== after.role ||
    MODULES.some(
      (module) => hasModule(before, module) !== hasModule(after, module),
    )
  )
    return "access";

  // Open records and organisation-wide lists can retain local state for any previous grant.
  const granted = new Set(next.projects.map((project) => project.id));
  if (previous.projects.some((project) => !granted.has(project.id)))
    return "access";
  return null;
}

/** The validator lives alongside the displayed data in one mounted, authenticated workspace. */
export async function readWorkspaceUpdate(
  validator: string | null,
  endpoint = "/api/bootstrap",
) {
  const response = await fetch(endpoint, {
    cache: "no-store",
    headers: validator ? { "If-None-Match": validator } : {},
  });
  const next = response.headers.get("etag");
  if (response.status === 304 && validator && next === validator)
    return { data: null, validator };
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw new ApiRequestError(
      response.status,
      data.error || "The workspace could not refresh.",
    );
  return { data: data as Bootstrap, validator: next };
}
