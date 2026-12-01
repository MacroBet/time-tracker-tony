import type { User } from "./domain";

export const MODULES = [
  "tasks",
  "time",
  "dashboard",
  "commissioning",
  "reports",
  "team",
  "feedback",
] as const;
export type Module = (typeof MODULES)[number];

export const canManage = (user: User) => user.role !== "worker";

export function hasModule(user: User, module: Module) {
  if (user.role === "admin") return true;
  const allowed =
    user.role === "worker"
      ? ["tasks", "time", "commissioning", "feedback"]
      : MODULES;
  return allowed.includes(module) && (user.modules ?? MODULES).includes(module);
}

export const canUseCopilot = (user: User) =>
  canManage(user) &&
  hasModule(user, "tasks") &&
  hasModule(user, "commissioning");
