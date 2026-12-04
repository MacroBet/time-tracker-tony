import type { Membership, User } from "./domain";
import { hasModule } from "./module-access";

export function canReadProjectResources(user: User) {
  return user.role !== "worker" && hasModule(user, "team");
}

/** Project Control counts the same visible people listed in Resources. */
export function projectResourceRoster(
  projectId: string,
  memberships: Membership[],
  users: User[],
) {
  const memberIds = new Set(
    memberships
      .filter((row) => row.projectId === projectId)
      .map((row) => row.userId),
  );
  return users
    .filter((user) => memberIds.has(user.id))
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name, "en", { sensitivity: "base" }) ||
        a.id.localeCompare(b.id),
    );
}
