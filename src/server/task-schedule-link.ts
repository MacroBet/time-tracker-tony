import "server-only";
import {
  commissioning,
  hasModule,
  linkError,
  type CommissioningTask,
} from "@/lib/commissioning";
import type { Project, Task, User } from "@/lib/domain";
import { scheduleRegister } from "@/lib/schedule-register";
import { taskScheduleLinks } from "@/lib/task-schedule-links";
import { loadScheduleData } from "./project-progress";
import { requireCondition } from "./errors";

/** Recheck a chosen source identity at save time, even if the picker stayed open during an import. */
export async function taskPlanLinkError(
  user: User,
  cx: CommissioningTask | undefined,
  project: Project,
  tasks: Task[],
  previous?: Task,
) {
  const ref = cx?.activityId;
  const saved = commissioning(project);
  if (!ref) return linkError(cx, project, tasks, previous?.id);
  const unchanged = ref === previous?.cx?.activityId;
  const canonical = /^(?:source:[a-f0-9]{64}:|managed:)/.test(ref);
  let verified: string | undefined;
  if (unchanged) verified = ref;
  else if (
    canonical ||
    (saved.sourceProgrammeSummary && hasModule(user, "commissioning"))
  ) {
    requireCondition(
      user.role !== "worker" &&
        hasModule(user, "commissioning") &&
        hasModule(user, "tasks"),
      403,
      "Task and Schedule access are required to change this link.",
    );
    const snapshot = await loadScheduleData(
      project.id,
      "tasks",
      "working",
      false,
    );
    const index = scheduleRegister(snapshot.state, snapshot.source);
    const link = taskScheduleLinks(index, [ref]).references[ref];
    if (link.status !== "linked")
      return link.status === "ambiguous"
        ? "This Activity ID has multiple matches. Select an exact Schedule record."
        : "This activity is unavailable in the current Schedule. Choose it again.";
    verified = ref;
  }
  return linkError(cx, project, tasks, previous?.id, verified);
}
