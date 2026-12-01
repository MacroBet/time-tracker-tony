import { type AppData, type Task, type User, type Shift } from "./domain";
import { commissioning, hasModule } from "./commissioning";
import { raciParticipant } from "./equipment-raci";
import { scopeChecksheetState } from "./checksheets";
import { canManage } from "./module-access";
export { canManage } from "./module-access";
export const canReadScheduleRecords = (user: User) =>
  canManage(user) &&
  (hasModule(user, "commissioning") || hasModule(user, "reports"));
export const isProjectMember = (
  user: User,
  projectId: string,
  data: Pick<AppData, "memberships">,
) =>
  data.memberships.some(
    (m) => m.userId === user.id && m.projectId === projectId,
  );
export function canReadTask(
  user: User,
  task: Task,
  data: Pick<AppData, "memberships">,
) {
  return (
    hasModule(user, "tasks") &&
    isProjectMember(user, task.projectId, data) &&
    (user.role === "worker" ? task.assignedTo === user.id : true)
  );
}
export function canReadShift(
  user: User,
  shift: Shift,
  data: Pick<AppData, "memberships" | "users">,
) {
  return (
    isProjectMember(user, shift.projectId, data) &&
    (user.role === "worker" ? shift.userId === user.id : true)
  );
}
export function scopeData(user: User, data: AppData): AppData {
  const projectIds = new Set(
    data.memberships
      .filter((m) => m.userId === user.id)
      .map((m) => m.projectId),
  );
  const projects = data.projects.filter((project) =>
    projectIds.has(project.id),
  );
  const canTasks = hasModule(user, "tasks");
  const visibleTasks = canTasks
    ? data.tasks.filter(
        (task) =>
          projectIds.has(task.projectId) &&
          (user.role !== "worker" || task.assignedTo === user.id),
      )
    : [];
  const linkedProjects = new Set(
    visibleTasks
      .filter((task) => task.cx?.activityId)
      .map((task) => task.projectId),
  );
  const dueDates = new Map<string, Map<string, string | undefined>>();
  for (const project of projects) {
    if (!linkedProjects.has(project.id)) continue;
    const byActivity = new Map<string, string | undefined>();
    for (const row of commissioning(project).schedule)
      if (!byActivity.has(row.activityId))
        byActivity.set(row.activityId, row.finish);
    dueDates.set(project.id, byActivity);
  }
  const tasks = visibleTasks.map((task) => ({
    ...task,
    scheduleDueDate: task.cx?.activityId
      ? dueDates.get(task.projectId)?.get(task.cx.activityId)
      : undefined,
  }));
  const taskIds = new Set(tasks.map((t) => t.id));
  const userIds = new Set(
    data.memberships
      .filter((m) => projectIds.has(m.projectId))
      .map((m) => m.userId),
  );
  const visibleUsers = data.users.filter(
    (u) =>
      userIds.has(u.id) && (user.role === "worker" ? u.id === user.id : true),
  );
  const visibleUserIds = new Set(visibleUsers.map((u) => u.id));
  const companyIds = new Set(visibleUsers.map((person) => person.companyId));
  for (const task of tasks) companyIds.add(task.companyId);
  if (user.role === "admin") companyIds.add(user.companyId);
  return {
    projects: projects.map((p) => {
      if (user.role !== "worker") {
        if (!p.commissioning) return p;
        const state = commissioning(p);
        const scheduleAccess = canReadScheduleRecords(user);
        return {
          ...p,
          commissioning: {
            ...state,
            bimProgress: hasModule(user, "commissioning")
              ? state.bimProgress
              : undefined,
            config:
              !scheduleAccess && state.config.levelMilestones
                ? { ...state.config, levelMilestones: undefined }
                : state.config,
            ...(state.checksheets
              ? {
                  checksheets: scopeChecksheetState(state.checksheets, {
                    actor: user,
                    assets: state.assets,
                    tasks,
                  }),
                }
              : {}),
            lessons: hasModule(user, "commissioning")
              ? state.lessons?.filter(
                  (lesson) => !lesson.source.taskId || hasModule(user, "tasks"),
                )
              : undefined,
            schedule: scheduleAccess ? state.schedule : [],
            revisions: scheduleAccess
              ? state.revisions.filter(
                  (revision) =>
                    (revision.scope !== "tag-admin" || user.role === "admin") &&
                    ((revision.scope !== "checksheets" &&
                      revision.scope !== "bim") ||
                      hasModule(user, "commissioning")),
                )
              : [],
            workingSchedule: scheduleAccess ? state.workingSchedule : undefined,
          },
        };
      }
      const state = commissioning(p);
      const mine = tasks.filter((t) => t.projectId === p.id);
      const assignedAssets = new Set(mine.map((task) => task.cx?.assetId));
      const raciAssets = new Set(
        hasModule(user, "commissioning")
          ? state.checksheets?.sheets
              .filter((sheet) => raciParticipant(sheet, user.id))
              .map((sheet) => sheet.assetId)
          : [],
      );
      const assets = state.assets.filter(
        (asset) => assignedAssets.has(asset.id) || raciAssets.has(asset.id),
      );
      const linkedActivities = new Set(mine.map((task) => task.cx?.activityId));
      for (const asset of assets) {
        if (!assignedAssets.has(asset.id)) continue;
        linkedActivities.add(asset.deliveryActivityId);
        linkedActivities.add(asset.programmeActivityId);
      }
      return {
        ...p,
        commissioning: {
          ...state,
          config: state.config.levelMilestones
            ? { ...state.config, levelMilestones: undefined }
            : state.config,
          bimProgress:
            state.bimProgress && hasModule(user, "commissioning")
              ? {
                  attributes: state.bimProgress.attributes.filter((a) =>
                    assignedAssets.has(a.assetId),
                  ),
                }
              : undefined,
          inventoryBatches: undefined,
          lessons: undefined,
          workingSchedule: undefined,
          sourceProgramme: undefined,
          sourceProgrammeSummary: undefined,
          checksheets: scopeChecksheetState(state.checksheets, {
            actor: user,
            assets,
            tasks: mine,
          }),
          assets,
          revisions: [],
          schedule: state.schedule.filter((row) =>
            linkedActivities.has(row.activityId),
          ),
        },
      };
    }),
    companies: data.companies.filter((company) => companyIds.has(company.id)),
    users: visibleUsers,
    memberships: data.memberships.filter(
      (m) => projectIds.has(m.projectId) && visibleUserIds.has(m.userId),
    ),
    tasks,
    shifts: hasModule(user, "time")
      ? data.shifts.filter(
          (shift) =>
            projectIds.has(shift.projectId) &&
            (user.role !== "worker" || shift.userId === user.id),
        )
      : [],
    activities: data.activities.filter((a) => taskIds.has(a.taskId)),
    attachments: data.attachments.filter((a) => taskIds.has(a.taskId)),
    feedback: data.feedback.filter(
      (f) =>
        projectIds.has(f.projectId) &&
        (f.userId === user.id ||
          user.role === "manager" ||
          user.role === "admin"),
    ),
  };
}
