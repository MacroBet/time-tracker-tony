import { workspaceBootstrapQuery } from "./db/workspace-bootstrap";
import {
  overviewWorkspaceQuery,
  type OverviewSelection,
} from "./db/overview-workspace";
import { defaultWorkspaceProject } from "@/lib/recent-project";
import { checksheetSummaries } from "@/lib/checksheet-summaries";
import { emptyChecksheetState } from "@/lib/checksheets";
import {
  programmeSourceMetadataQuery,
  programmeSourceProjectionQuery,
} from "./db/programme-source-read";
import { dashboardScheduleQuery } from "./db/dashboard-schedule";
import { dashboardSourceProjectionQuery } from "./db/dashboard-source-projection";
import type { Commissioning } from "@/lib/commissioning";
import type { ScheduleAreaAsset } from "@/lib/schedule-register";
import {
  programmeSourceCache,
  type SourceIndexUse,
} from "./programme-source-cache";
import { workingScheduleCommitQuery } from "./db/schedule-working";
import {
  indexSourceProgramme,
  type SourceProgramme,
  type SourceProgrammeSummary,
} from "@/lib/programme-source";
import { assignmentQuery } from "./db/assignment";
import { attachmentInsertQuery } from "./db/attachment-insert";
import {
  assignTagWorkQuery,
  tagWorkSnapshotQuery,
  inventoryRestoreQuery,
  guardedTaskInsertQuery,
  guardedTaskUpdateQuery,
  guardedTagTasksQuery,
  guardedTaskPlanQuery,
} from "./db/inventory-restore";
import {
  appendProjectAuditQuery,
  commissioningWithAudit,
} from "./db/project-audit";
import type { ProjectAuditEvent } from "@/lib/project-audit";
import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import { db } from "./db/client";
import * as tables from "./db/schema";
import { dataMode } from "./config";
import { createDemoData } from "@/lib/demo-data";
import { canReadScheduleRecords, scopeData } from "@/lib/permissions";
import {
  emptyData,
  type AppData,
  type Bootstrap,
  type User,
  type Task,
  type Shift,
  type Activity,
  type Attachment,
  type Feedback,
} from "@/lib/domain";
import { HttpError, requireCondition } from "./errors";
import { canConfirmWorkingSchedule } from "@/lib/schedule-working";
import { commissioning, hasModule } from "@/lib/commissioning";
import { canManage } from "@/lib/module-access";
import type { ExistingTagTask } from "@/lib/tag-work";
import { projectCreateQuery, projectRenameQuery } from "./db/project-profile";
import { sameProfileRequest } from "./project-profile";
import {
  projectDetailsQuery,
  saveProjectDetailsQuery,
} from "./db/project-details";
import {
  applyProjectDetails,
  currencyChangeNeedsConfirmation,
  projectDetailsEvent,
  type ProfileAudit,
  type ProjectDetailsInput,
  type StoredDetails,
} from "./project-details-input";
import {
  canReadProjectDetails,
  canReadProjectFinancials,
  projectFinancialKeys,
  type ProjectBrief,
  type ProjectDetailsRecord,
} from "@/lib/project-details";
import { scopeCopilotData } from "@/lib/copilot-snapshot";
import {
  copilotSnapshotQuery,
  copilotProjectAccessQuery,
} from "./db/copilot-snapshot";
import { z } from "zod";

type Session = { tokenHash: string; userId: string; expiresAt: string };
type FileRecord = Attachment & { data: string };
type FeedbackRecord = Feedback & { screenshot?: string };
type DemoStore = {
  data: AppData;
  sessions: Session[];
  files: FileRecord[];
  feedback: FeedbackRecord[];
};
const globalStore = globalThis as typeof globalThis & {
  fieldtrackDemo?: DemoStore;
};
function demo() {
  requireCondition(
    dataMode() === "demo",
    503,
    "Configure the database to continue.",
  );
  return (globalStore.fieldtrackDemo ??= {
    data: createDemoData(new Date(), { showcase: true }),
    sessions: [],
    files: [],
    feedback: [],
  });
}
function usingDemo() {
  const mode = dataMode();
  requireCondition(
    mode !== "unconfigured",
    503,
    "Database not configured. Set DATABASE_URL before deploying.",
  );
  return mode === "demo";
}
function clean<T>(value: unknown): T {
  if (value === undefined || value === null) return undefined as T;
  return JSON.parse(
    JSON.stringify(value, (_key, v) => (v === null ? undefined : v)),
  ) as T;
}

export async function saveCommissioning(
  projectId: string,
  state: import("@/lib/commissioning").Commissioning,
  expectedVersion: number,
  unreferencedAssetIds?: string[],
) {
  programmeSourceCache.invalidate(projectId);
  if (usingDemo()) {
    const project = demo().data.projects.find((p) => p.id === projectId);
    requireCondition(
      project && (project.commissioning?.version ?? 0) === expectedVersion,
      409,
      "Project changed. Refresh before saving.",
    );
    requireCondition(
      !demo().data.tasks.some(
        (task) =>
          task.projectId === projectId &&
          unreferencedAssetIds?.includes(task.cx?.assetId ?? ""),
      ),
      409,
      "An asset acquired task references. Refresh before restoring.",
    );
    const recorded = (project.commissioning as AuditState | undefined)?._audit;
    const source = Object.hasOwn(state, "sourceProgramme")
      ? state.sourceProgramme
      : project.commissioning?.sourceProgramme;
    project.commissioning = {
      ...state,
      ...(source ? { sourceProgramme: source } : {}),
      _projectDetails: privateProjectDetails(project),
      _audit: recorded ?? [],
    } as AuditState;
    return;
  }
  if (unreferencedAssetIds?.length) {
    const result = await db().execute(
      inventoryRestoreQuery(
        projectId,
        state,
        expectedVersion,
        unreferencedAssetIds,
      ),
    );
    requireCondition(
      result.rows.length,
      409,
      "The project or an asset reference changed. Refresh before restoring.",
    );
    return;
  }
  const result = await db()
    .update(tables.projects)
    .set({ commissioning: commissioningWithAudit(state) })
    .where(
      and(
        eq(tables.projects.id, projectId),
        sql`coalesce((${tables.projects.commissioning}->>'version')::integer, 0) = ${expectedVersion}`,
        unreferencedAssetIds?.length
          ? sql`NOT EXISTS (SELECT 1 FROM tasks WHERE project_id = ${projectId} AND cx->>'assetId' IN (SELECT jsonb_array_elements_text(${JSON.stringify(unreferencedAssetIds)}::jsonb)))`
          : undefined,
      ),
    )
    .returning({ id: tables.projects.id });
  requireCondition(
    result.length,
    409,
    "Project changed. Refresh before saving.",
  );
}

/** Commit a reviewed working revision and its optional unassigned task atomically. */
export async function saveWorkingSchedule(
  projectId: string,
  actorId: string,
  state: import("@/lib/commissioning").Commissioning,
  expectedVersion: number,
  sourceSha256: string,
  task?: Task,
  activity?: Activity,
) {
  requireCondition(
    !task ||
      (task.projectId === projectId &&
        task.createdBy === actorId &&
        !task.assignedTo &&
        !!task.cx?.assetId &&
        !!activity &&
        activity.taskId === task.id &&
        activity.actorId === actorId),
    400,
    "The new task must belong to this project and author and remain unassigned.",
  );
  if (usingDemo()) {
    const store = demo(),
      actor = store.data.users.find((user) => user.id === actorId);
    const project = store.data.projects.find((row) => row.id === projectId);
    requireCondition(
      actor &&
        canConfirmWorkingSchedule(actor.role) &&
        hasModule(actor, "commissioning") &&
        store.data.memberships.some(
          (m) => m.userId === actorId && m.projectId === projectId,
        ),
      403,
      "Schedule confirmation access changed. Preview again.",
    );
    requireCondition(
      project &&
        (project.commissioning?.version ?? 0) === expectedVersion &&
        (project.commissioning?.sourceProgrammeSummary?.sha256 ?? "managed") ===
          sourceSha256,
      409,
      "Project or source schedule changed. Preview again.",
    );
    requireCondition(
      !task ||
        (task.projectId === projectId &&
          task.createdBy === actorId &&
          !task.assignedTo &&
          project.commissioning?.assets.some(
            (a) => a.id === task.cx?.assetId,
          ) &&
          !store.data.tasks.some((old) => old.id === task.id)),
      409,
      "The new task or linked asset changed. Preview again.",
    );
    const source = project.commissioning?.sourceProgramme;
    const recorded = (project.commissioning as AuditState | undefined)?._audit;
    // No asynchronous boundary after validation: demo mirrors the single SQL transaction.
    project.commissioning = {
      ...state,
      ...(source ? { sourceProgramme: source } : {}),
      _projectDetails: privateProjectDetails(project),
      _audit: recorded ?? [],
    } as AuditState;
    if (task) store.data.tasks.push(task);
    if (activity) store.data.activities.push(activity);
  } else {
    const result = await db().execute(
      workingScheduleCommitQuery(
        projectId,
        actorId,
        state,
        expectedVersion,
        sourceSha256,
        task,
        activity,
      ),
    );
    const row = result.rows[0] as
      { projects: number; tasks: number; events: number } | undefined;
    requireCondition(
      row &&
        Number(row.projects) === 1 &&
        Number(row.tasks) === (task ? 1 : 0) &&
        Number(row.events) === (task ? 1 : 0),
      409,
      "Project, source or confirmation access changed. Preview again.",
    );
  }
  programmeSourceCache.invalidate(projectId);
}

export async function saveUserModules(
  id: string,
  modules: import("@/lib/commissioning").Module[],
) {
  if (usingDemo()) {
    const user = demo().data.users.find((u) => u.id === id);
    requireCondition(user, 404, "User not found.");
    user.modules = modules;
    return;
  }
  await db()
    .update(tables.users)
    .set({ modules })
    .where(eq(tables.users.id, id));
}

export async function insertTagTasks(tasks: Task[]) {
  if (usingDemo()) {
    const missing = tasks.filter(
      (t) =>
        !demo().data.tasks.some(
          (old) =>
            old.projectId === t.projectId &&
            old.cx?.kind === "tag" &&
            old.cx.assetId === t.cx?.assetId &&
            old.cx.level === t.cx?.level,
        ),
    );
    for (const task of missing) guardDemoTaskAsset(task);
    demo().data.tasks.push(...missing);
    return missing.length;
  }
  if (!tasks.length) return 0;
  // A single statement and unique asset/level index keep repeated generation idempotent.
  const inserted = await db().execute(guardedTagTasksQuery(tasks));
  return inserted.rows.length;
}

/** Read the asset/checksheet revision and tag tasks from one scoped snapshot. */
export async function loadTagWork(projectId: string, actorId: string) {
  type Snapshot = {
    id: string;
    companyId: string;
    state?: Commissioning;
    tasks: ExistingTagTask[];
  };
  let snapshot: Snapshot | undefined;
  if (usingDemo()) {
    const { projects, memberships, tasks } = demo().data;
    const project = projects.find((project) => project.id === projectId);
    if (
      project &&
      memberships.some((m) => m.projectId === projectId && m.userId === actorId)
    )
      snapshot = structuredClone({
        id: project.id,
        companyId: project.companyId,
        state: withoutProgrammeSource(withoutPrivateProjectState(project))
          .commissioning,
        tasks: tasks.filter(
          (task) => task.projectId === projectId && task.cx?.kind === "tag",
        ),
      });
  } else {
    const result = await db().execute(tagWorkSnapshotQuery(projectId, actorId));
    const row = result.rows[0] as
      (Omit<Snapshot, "state"> & { state: Commissioning | null }) | undefined;
    // The full revision is written back. Keep persisted nulls in asset fields and tag drafts.
    if (row) snapshot = { ...row, state: row.state ?? undefined };
  }
  requireCondition(snapshot, 404, "Project not found.");
  return snapshot;
}

export async function saveTagWork(
  projectId: string,
  actor: User,
  state: Commissioning,
  expectedVersion: number,
  tasks: Task[],
  checkedTasks: { id: string; version: number }[],
) {
  const conflict =
    "The project, tag or access changed. Refresh and review the selection again.";
  if (usingDemo()) {
    const data = demo().data;
    const currentActor = data.users.find((user) => user.id === actor.id);
    const project = data.projects.find((project) => project.id === projectId);
    requireCondition(
      currentActor &&
        canManage(currentActor) &&
        hasModule(currentActor, "commissioning") &&
        data.memberships.some(
          (m) => m.projectId === projectId && m.userId === actor.id,
        ),
      409,
      conflict,
    );
    requireCondition(
      project && (project.commissioning?.version ?? 0) === expectedVersion,
      409,
      conflict,
    );
    const existing = new Map(
      data.tasks
        .filter((task) => task.projectId === projectId)
        .map((task) => [task.id, task]),
    );
    requireCondition(
      checkedTasks.every(
        ({ id, version }) => existing.get(id)?.version === version,
      ),
      409,
      conflict,
    );
    const tagPairs = new Set(
      [...existing.values()]
        .filter((task) => task.cx?.kind === "tag")
        .map((task) => `${task.cx?.assetId}\0${task.cx?.level}`),
    );
    requireCondition(
      tasks.every(
        (task) => !tagPairs.has(`${task.cx?.assetId}\0${task.cx?.level}`),
      ),
      409,
      conflict,
    );
    const sourceProgramme = project.commissioning?.sourceProgramme;
    const recorded = (project.commissioning as AuditState | undefined)?._audit;
    // Validate before mutating; mirror the single database statement without yielding.
    project.commissioning = {
      ...state,
      ...(sourceProgramme ? { sourceProgramme } : {}),
      _projectDetails: privateProjectDetails(project),
      _audit: recorded ?? [],
    } as AuditState;
    data.tasks.push(...tasks);
    data.activities.push(
      ...tasks.map((task) => ({
        id: `${task.id}:created`,
        taskId: task.id,
        actorId: actor.id,
        actorName: actor.name,
        action: "Tag task created",
        note: task.notes ?? "",
        createdAt: task.createdAt,
      })),
    );
  } else {
    const result = await db().execute(
      assignTagWorkQuery(
        projectId,
        actor,
        state,
        expectedVersion,
        tasks,
        checkedTasks,
      ),
    );
    const row = result.rows[0] as
      { projects: number; tasks: number; events: number } | undefined;
    requireCondition(
      row &&
        Number(row.projects) === 1 &&
        Number(row.tasks) === tasks.length &&
        Number(row.events) === tasks.length,
      409,
      conflict,
    );
  }
  programmeSourceCache.invalidate(projectId);
}

const publicUser = {
  id: tables.users.id,
  name: tables.users.name,
  email: tables.users.email,
  role: tables.users.role,
  companyId: tables.users.companyId,
  modules: tables.users.modules,
};
export async function findUser(id: string): Promise<User | undefined> {
  if (usingDemo()) return demo().data.users.find((u) => u.id === id);
  return clean<User | undefined>(
    (
      await db()
        .select(publicUser)
        .from(tables.users)
        .where(eq(tables.users.id, id))
    )[0],
  );
}
export async function credentials(email: string) {
  if (usingDemo()) return undefined;
  return (
    await db().select().from(tables.users).where(eq(tables.users.email, email))
  )[0];
}
export async function demoDirectory() {
  const store = demo();
  return { users: store.data.users, companies: store.data.companies };
}
export async function loadData(user: User): Promise<AppData> {
  if (usingDemo())
    return structuredClone(
      scopeData(user, {
        ...demo().data,
        projects: demo().data.projects.map((project) =>
          withoutProgrammeSource(
            withoutPrivateProjectState(project, canReadProjectDetails(user)),
          ),
        ),
        attachments: demo().files.map((file) => ({
          id: file.id,
          taskId: file.taskId,
          uploadedBy: file.uploadedBy,
          name: file.name,
          contentType: file.contentType,
          size: file.size,
          createdAt: file.createdAt,
        })),
        feedback: demo().feedback.map((item) => ({
          id: item.id,
          userId: item.userId,
          projectId: item.projectId,
          description: item.description,
          page: item.page,
          createdAt: item.createdAt,
          hasScreenshot: item.hasScreenshot,
        })),
      }),
    );
  const snapshot = await db().execute(workspaceBootstrapQuery(user));
  const data = clean<AppData>(snapshot.rows[0]);
  if (!data.memberships.length) return { ...data, users: [user] };
  return scopeData(user, data);
}
/** A directory for navigation and the one authorised project used by the dashboard. */
export async function loadOverviewWorkspace(
  user: User,
  selection: OverviewSelection,
  detailed = false,
  includeMetrics = false,
) {
  requireCondition(
    user.role !== "worker" &&
      (hasModule(user, "dashboard") || hasModule(user, "reports")),
    403,
    "Dashboard access is required.",
  );
  let raw: AppData;
  let projectId: string | null;
  let managed: number;
  let demoSource: SourceProgramme | undefined;
  const mode = usingDemo() ? "demo" : "neon";
  if (mode === "demo") {
    const data = demo().data;
    const mine = new Set(
      data.memberships
        .filter((m) => m.userId === user.id)
        .map((m) => m.projectId),
    );
    const directory = data.projects.filter((p) => mine.has(p.id));
    const selected = selection.resolveRecent
      ? directory.length === 1
        ? directory[0]
        : undefined
      : selection.projectId
        ? directory.find((p) => p.id === selection.projectId)
        : (directory.find((p) => p.id === selection.recentProject) ??
          defaultWorkspaceProject(directory, mode));
    projectId = selected?.id ?? null;
    managed = selected?.commissioning?.schedule.length ?? 0;
    demoSource = includeMetrics
      ? selected?.commissioning?.sourceProgramme
      : undefined;
    raw = {
      ...emptyData,
      companies: data.companies,
      users: data.users,
      memberships: data.memberships.filter(
        (m) => m.userId === user.id || m.projectId === projectId,
      ),
      projects: directory.map((p) =>
        p.id === projectId
          ? withoutProgrammeSource(
              withoutPrivateProjectState(p, canReadProjectDetails(user)),
            )
          : {
              id: p.id,
              name: p.name,
              location: p.location,
              companyId: p.companyId,
            },
      ),
      tasks: data.tasks.filter((t) => t.projectId === projectId),
    };
  } else {
    const result = await db().execute(
      overviewWorkspaceQuery(user, selection, detailed, includeMetrics),
    );
    const row = clean<
      Pick<
        AppData,
        "projects" | "memberships" | "users" | "tasks" | "companies"
      > & { projectId?: string; managed: number }
    >(result.rows[0]);
    projectId = row.projectId ?? null;
    managed = row.managed;
    raw = {
      ...emptyData,
      projects: row.projects,
      memberships: row.memberships,
      users: row.users,
      tasks: row.tasks,
      companies: row.companies,
    };
  }
  const selected = raw.projects.find((p) => p.id === projectId);
  const original = commissioning(selected);
  const scoped = scopeData(user, raw);
  if (!scoped.users.length) scoped.users = [user];
  if (!detailed) {
    scoped.projects = scoped.projects.map((p) => {
      if (!p.commissioning) return p;
      const state = p.commissioning;
      return {
        ...p,
        commissioning: {
          version: state.version,
          config: state.config,
          assets: state.assets,
          schedule: [],
          revisions: [],
          sourceProgrammeSummary: state.sourceProgrammeSummary,
          bimProgress: state.bimProgress,
          ...(state.checksheets
            ? {
                checksheets: {
                  ...emptyChecksheetState(),
                  summaries: checksheetSummaries(state.checksheets),
                },
              }
            : {}),
        },
      };
    });
  }
  const data: Bootstrap = {
    ...scoped,
    currentUser: user,
    mode,
    overview: {
      projectId,
      detailed,
      managedActivities: canReadScheduleRecords(user) ? managed : 0,
    },
  };
  // The same MVCC row feeds the management metrics, including for a server-selected default.
  const schedule =
    includeMetrics && hasModule(user, "dashboard") && projectId
      ? scheduleAtRevision(
          projectId,
          user.id,
          {
            version: original.version,
            programmeId: original.programmeId,
            levelMilestones: original.config.levelMilestones,
            workingSchedule: original.workingSchedule,
            schedule: original.schedule,
            assets: original.assets,
            sourceProgrammeSummary: original.sourceProgrammeSummary,
            sourceProgrammeContentHash: original.sourceProgrammeContentHash,
          },
          demoSource,
          "dashboard-metrics",
        )
      : undefined;
  return { data, schedule };
}
/** Fresh, project-scoped assistant/report read; never reuse the full workspace bootstrap for each tool. */
/** Company names for people assigned to this project's tasks, for the two-day work report. */
export async function loadSiteAssigneeCompanies(
  projectId: string,
  actorId: string,
) {
  if (usingDemo()) {
    const data = demo().data;
    if (
      !data.memberships.some(
        (m) => m.projectId === projectId && m.userId === actorId,
      )
    )
      return new Map<string, string>();
    const assigned = new Set(
      data.tasks
        .filter((task) => task.projectId === projectId)
        .map((task) => task.assignedTo),
    );
    const companies = new Map(data.companies.map((c) => [c.id, c.name]));
    return new Map(
      data.users
        .filter((person) => assigned.has(person.id))
        .flatMap((person) => {
          const company = companies.get(person.companyId);
          return company ? [[person.id, company] as const] : [];
        }),
    );
  }
  const result = await db().execute(sql`SELECT DISTINCT u.id, c.name
    FROM tasks t JOIN users u ON u.id=t.assigned_to JOIN companies c ON c.id=u.company_id
    WHERE t.project_id=${projectId}
    AND EXISTS (SELECT 1 FROM project_memberships m WHERE m.project_id=t.project_id AND m.user_id=${actorId})`);
  return new Map(
    (result.rows as { id: string; name: string }[]).map((row) => [
      row.id,
      row.name,
    ]),
  );
}

export async function loadCopilotData(
  user: User,
  projectId: string,
): Promise<AppData> {
  let scoped: AppData | undefined;
  if (usingDemo()) {
    scoped = scopeCopilotData(demo().data, user, projectId);
  } else {
    const result = await db().execute(
      copilotSnapshotQuery(
        projectId,
        user.id,
        hasModule(user, "tasks"),
        user.role === "worker",
      ),
    );
    const row = result.rows[0] as
      { project: AppData["projects"][number]; tasks: Task[] } | undefined;
    if (row)
      scoped = scopeCopilotData(
        {
          ...emptyData,
          users: [user],
          projects: [clean(row.project)],
          tasks: clean(row.tasks),
          memberships: [{ userId: user.id, projectId }],
        },
        user,
        projectId,
      );
  }
  requireCondition(scoped, 404, "Project not found.");
  return structuredClone(scoped);
}
/** A fresh membership/revision guard for delivery/history that returns no task, asset or conversation contents. */
export async function loadCopilotProjectAccess(
  user: User,
  projectId: string,
  taskVersions = false,
) {
  let row: unknown;
  if (usingDemo()) {
    if (
      demo().data.memberships.some(
        (entry) => entry.userId === user.id && entry.projectId === projectId,
      )
    ) {
      const project = demo().data.projects.find(
        (entry) => entry.id === projectId,
      );
      if (project)
        row = {
          id: project.id,
          name: project.name,
          version: commissioning(project).version,
          ...(taskVersions
            ? {
                taskVersions: demo()
                  .data.tasks.filter((task) => task.projectId === projectId)
                  .map((task) => [task.id, task.version])
                  .sort(([a], [b]) => String(a).localeCompare(String(b), "en")),
              }
            : {}),
        };
    }
  } else
    row = clean(
      (
        await db().execute(
          copilotProjectAccessQuery(projectId, user.id, taskVersions),
        )
      ).rows[0],
    );
  requireCondition(row, 404, "Project not found.");
  return z
    .object({
      id: z.string().min(1),
      name: z.string(),
      version: z.number().int().min(0),
      taskVersions: z
        .array(z.tuple([z.string().min(1), z.number().int().min(0)]))
        .optional(),
    })
    .strict()
    .parse(row);
}
function guardDemoTaskAsset(task: Task, old?: Task) {
  const assetId = task.cx?.assetId;
  if (
    !assetId ||
    (assetId === old?.cx?.assetId && task.cx?.level === old?.cx?.level)
  )
    return;
  const project = demo().data.projects.find((p) => p.id === task.projectId);
  const asset = project?.commissioning?.assets.find(
    (row) => row.id === assetId,
  );
  requireCondition(
    asset &&
      (!task.cx?.level ||
        (asset.levels.includes(task.cx.level) &&
          project!.commissioning!.config.levels.includes(task.cx.level))),
    409,
    "The linked asset or required tag changed. Refresh before saving.",
  );
  project!.commissioning!.version++;
}
export async function insertTask(task: Task, activity: Activity) {
  if (usingDemo()) {
    guardDemoTaskAsset(task);
    demo().data.tasks.push(task);
    demo().data.activities.push(activity);
    return;
  }
  const result = await db().execute(guardedTaskInsertQuery(task, activity));
  requireCondition(
    result.rows.length,
    409,
    "The linked asset changed. Refresh before creating this task.",
  );
}
export async function updateTask(
  task: Task,
  activity: Activity,
  expectedVersion: number,
) {
  if (usingDemo()) {
    const index = demo().data.tasks.findIndex(
      (t) => t.id === task.id && t.version === expectedVersion,
    );
    requireCondition(
      index >= 0,
      409,
      "This task changed. Refresh before saving again.",
    );
    guardDemoTaskAsset(task, demo().data.tasks[index]);
    demo().data.tasks[index] = task;
    demo().data.activities.push(activity);
    return;
  }
  // One statement: the audit entry only exists if the versioned update succeeded.
  const result = await db().execute(
    guardedTaskUpdateQuery(task, activity, expectedVersion),
  );
  requireCondition(
    result.rows.length,
    409,
    "This task changed. Refresh before saving again.",
  );
}
export async function insertShift(shift: Shift) {
  if (usingDemo()) {
    requireCondition(
      !demo().data.shifts.some(
        (s) => s.userId === shift.userId && s.status === "active",
      ),
      409,
      "You already have an active shift.",
    );
    demo().data.shifts.push(shift);
    return;
  }
  try {
    await db().insert(tables.shifts).values(shift);
  } catch (error) {
    const cause = error as { cause?: { code?: string }; code?: string };
    if ((cause.cause?.code ?? cause.code) === "23505")
      throw new HttpError(409, "You already have an active shift.");
    throw error;
  }
}
export async function updateShift(shift: Shift, expectedVersion: number) {
  if (usingDemo()) {
    const index = demo().data.shifts.findIndex(
      (s) => s.id === shift.id && s.version === expectedVersion,
    );
    requireCondition(
      index >= 0,
      409,
      "This timesheet changed. Refresh and try again.",
    );
    demo().data.shifts[index] = shift;
    return;
  }
  const rows = await db()
    .update(tables.shifts)
    .set({
      ...shift,
      approvedBy: shift.approvedBy ?? null,
      approvedAt: shift.approvedAt ?? null,
      rejectionReason: shift.rejectionReason ?? null,
    })
    .where(
      and(
        eq(tables.shifts.id, shift.id),
        eq(tables.shifts.version, expectedVersion),
      ),
    )
    .returning({ id: tables.shifts.id });
  requireCondition(
    rows.length,
    409,
    "This timesheet changed. Refresh and try again.",
  );
}
export async function insertAttachment(
  file: FileRecord,
  activity: Activity,
  expectedVersion: number,
) {
  if (usingDemo()) {
    const task = demo().data.tasks.find((t) => t.id === file.taskId);
    requireCondition(
      task &&
        task.version === expectedVersion &&
        !["completed", "not-applicable"].includes(task.status),
      409,
      "This activity changed. Refresh before uploading again.",
    );
    task.updatedAt = file.createdAt;
    task.version += 1;
    demo().files.push(file);
    demo().data.activities.push(activity);
    return;
  }
  const result = await db().execute(
    attachmentInsertQuery(file, activity, expectedVersion),
  );
  requireCondition(
    result.rows.length,
    409,
    "This activity changed. Refresh before uploading again.",
  );
}
export async function attachment(id: string): Promise<FileRecord | undefined> {
  if (usingDemo()) return demo().files.find((f) => f.id === id);
  return (
    await db()
      .select()
      .from(tables.attachments)
      .where(eq(tables.attachments.id, id))
  )[0];
}
/** A routed RACI file must still belong to equipment work at the assigned level. */
export async function attachmentBelongsToEquipment(
  id: string,
  projectId: string,
  assetId: string,
  level: string,
) {
  if (usingDemo()) {
    const file = demo().files.find((f) => f.id === id);
    return (
      !!file &&
      demo().data.tasks.some(
        (t) =>
          t.id === file.taskId &&
          t.projectId === projectId &&
          t.cx?.assetId === assetId &&
          (!t.cx.level || t.cx.level === level),
      )
    );
  }
  const task = tables.tasks,
    file = tables.attachments;
  const result = await db()
    .select({ id: file.id })
    .from(file)
    .innerJoin(task, eq(file.taskId, task.id))
    .where(
      and(
        eq(file.id, id),
        eq(task.projectId, projectId),
        sql`${task.cx}->>'assetId' = ${assetId} AND (${task.cx}->>'level' IS NULL OR ${task.cx}->>'level' = ${level})`,
      ),
    )
    .limit(1);
  return result.length === 1;
}
export async function insertFeedback(item: FeedbackRecord) {
  if (usingDemo()) {
    demo().feedback.push(item);
    return;
  }
  await db().insert(tables.feedback).values(item);
}
export async function feedbackScreenshot(id: string) {
  if (usingDemo()) return demo().feedback.find((f) => f.id === id)?.screenshot;
  return (
    await db()
      .select({ screenshot: tables.feedback.screenshot })
      .from(tables.feedback)
      .where(eq(tables.feedback.id, id))
  )[0]?.screenshot;
}
export async function putSession(session: Session) {
  if (usingDemo()) {
    demo().sessions = demo().sessions.filter(
      (s) => new Date(s.expiresAt) > new Date(),
    );
    demo().sessions.push(session);
    return;
  }
  await db().insert(tables.sessions).values(session);
}
export async function findSessionUser(hash: string): Promise<User | undefined> {
  if (usingDemo()) {
    const store = demo();
    const session = store.sessions.find(
      (row) => row.tokenHash === hash && new Date(row.expiresAt) > new Date(),
    );
    return (
      session && store.data.users.find((user) => user.id === session.userId)
    );
  }
  const [user] = await db()
    .select(publicUser)
    .from(tables.sessions)
    .innerJoin(tables.users, eq(tables.users.id, tables.sessions.userId))
    .where(
      and(
        eq(tables.sessions.tokenHash, hash),
        sql`${tables.sessions.expiresAt} > now()`,
      ),
    );
  return clean<User | undefined>(user);
}
export async function deleteSession(hash: string) {
  if (usingDemo()) {
    demo().sessions = demo().sessions.filter((s) => s.tokenHash !== hash);
    return;
  }
  await db().delete(tables.sessions).where(eq(tables.sessions.tokenHash, hash));
}
export async function consumeLoginAttempt(key: string, limit: number) {
  // Shared across Vercel instances, unlike an in-process rate limiter.
  const result = await db().execute(sql`
    INSERT INTO login_attempts (key, count, window_start) VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN login_attempts.window_start < now() - interval '15 minutes' THEN 1 ELSE login_attempts.count + 1 END,
      window_start = CASE WHEN login_attempts.window_start < now() - interval '15 minutes' THEN now() ELSE login_attempts.window_start END
    RETURNING count`);
  requireCondition(
    Number(result.rows[0]?.count) <= limit,
    429,
    "Too many sign-in attempts. Try again in 15 minutes.",
  );
}

export async function assignTasks(
  updates: { task: Task; activity: Activity; expectedVersion: number }[],
) {
  if (usingDemo()) {
    requireCondition(
      updates.every((u) =>
        demo().data.tasks.some(
          (t) => t.id === u.task.id && t.version === u.expectedVersion,
        ),
      ),
      409,
      "An activity changed. Refresh and try again.",
    );
    for (const u of updates) {
      demo().data.tasks[
        demo().data.tasks.findIndex((t) => t.id === u.task.id)
      ] = u.task;
      demo().data.activities.push(u.activity);
    }
    return;
  }
  const result = await db().execute(assignmentQuery(updates));
  requireCondition(
    result.rows.length === updates.length,
    409,
    "An activity changed. No assignments were saved. Refresh and try again.",
  );
}
export async function planTask(
  task: Task,
  activity: Activity,
  version: number,
) {
  if (usingDemo()) {
    await updateTask(task, activity, version);
    return;
  }
  const result = await db().execute(
    guardedTaskPlanQuery(task, activity, version),
  );
  requireCondition(
    result.rows.length,
    409,
    "Activity changed. Refresh and try again.",
  );
}

export async function putAccount(
  user: User,
  passwordHash: string,
  projectIds: string[],
) {
  requireCondition(
    !usingDemo(),
    400,
    "Account provisioning requires a connected database.",
  );
  try {
    await db().batch([
      db()
        .insert(tables.users)
        .values({ ...user, passwordHash }),
      db()
        .insert(tables.memberships)
        .values(
          projectIds.map((projectId) => ({ userId: user.id, projectId })),
        ),
    ]);
  } catch (error) {
    const e = error as { cause?: { code?: string } };
    if (e.cause?.code === "23505")
      throw new HttpError(409, "Email already exists.");
    throw error;
  }
}
export async function putProject(
  project: AppData["projects"][number],
  userId: string,
  event: ProjectAuditEvent,
  brief?: ProjectBrief,
) {
  const state = {
    ...commissioning(),
    _audit: [event],
    ...(brief && Object.keys(brief).length
      ? { _projectDetails: { version: 1, details: brief } }
      : {}),
  } as AuditState;
  if (usingDemo()) {
    const store = demo().data;
    const actor = store.users.find((user) => user.id === userId);
    requireCondition(
      actor?.role === "admin" &&
        scopeData(actor, store).companies.some(
          (company) => company.id === project.companyId,
        ),
      403,
      "Project creation access changed. Sign in again before retrying.",
    );
    const existing = store.projects.find((row) => row.id === project.id);
    if (existing) {
      requireCondition(
        store.memberships.some(
          (membership) =>
            membership.userId === userId &&
            membership.projectId === existing.id,
        ) &&
          sameProfileRequest(
            (existing.commissioning as AuditState)?._audit ?? [],
            event,
          ),
        409,
        "This creation request changed or access was removed. Refresh before retrying.",
      );
      return structuredClone(existing);
    }
    const created = { ...project, commissioning: state };
    store.projects.push(created);
    store.memberships.push({ userId, projectId: project.id });
    return structuredClone(created);
  }
  const result = await db().execute(
    projectCreateQuery(project, userId, state, event),
  );
  requireCondition(
    result.rows.length,
    409,
    "This creation request changed or access was removed. Refresh before retrying.",
  );
  return result.rows[0] as unknown as AppData["projects"][number];
}

export async function renameProjectProfile(
  projectId: string,
  userId: string,
  expectedName: string,
  name: string,
  event: ProjectAuditEvent,
) {
  if (usingDemo()) {
    const store = demo().data;
    const project = store.projects.find((row) => row.id === projectId);
    const audit =
      (project?.commissioning as AuditState | undefined)?._audit ?? [];
    const replay = sameProfileRequest(audit, event);
    requireCondition(
      store.users.some((user) => user.id === userId && user.role === "admin") &&
        store.memberships.some(
          (membership) =>
            membership.userId === userId && membership.projectId === projectId,
        ),
      403,
      "Project administration access changed. Refresh before saving.",
    );
    requireCondition(
      project &&
        (replay || project.name === expectedName) &&
        !audit.some(
          (entry) => entry.id === event.id && entry.detail !== event.detail,
        ),
      409,
      "The project name or request changed. Refresh and review the rename again.",
    );
    // A consumed operation never replaces a later rename, even if the name returned to its original value.
    if (replay) return structuredClone(project);
    project.name = name;
    project.commissioning = {
      ...commissioning(project),
      _audit: [...audit, event],
    } as AuditState;
    return structuredClone(project);
  }
  const result = await db().execute(
    projectRenameQuery(
      projectId,
      userId,
      expectedName,
      name,
      event,
      commissioning(),
    ),
  );
  requireCondition(
    result.rows.length,
    409,
    "The project name or access changed. Refresh and review the rename again.",
  );
  return result.rows[0] as unknown as AppData["projects"][number];
}
const detailsConflict =
  "Project details changed. Reload the saved details before editing this section again.";

export async function readProjectDetails(
  id: string,
  user: User,
): Promise<ProjectDetailsRecord> {
  requireCondition(
    canReadProjectDetails(user),
    403,
    "Project details access required.",
  );
  if (!usingDemo()) {
    const row = (await db().execute(projectDetailsQuery(id, user.id))).rows[0];
    requireCondition(row, 404, "Project not found in your workspace.");
    return row as unknown as ProjectDetailsRecord;
  }
  const store = demo().data;
  const actor = store.users.find((person) => person.id === user.id);
  const project = store.projects.find((p) => p.id === id);
  requireCondition(
    project &&
      actor &&
      canReadProjectDetails(actor) &&
      store.memberships.some((m) => m.projectId === id && m.userId === user.id),
    404,
    "Project not found in your workspace.",
  );
  const saved = privateProjectDetails(project);
  const details = structuredClone(saved?.details ?? {});
  const financials = canReadProjectFinancials(actor);
  if (!financials) for (const key of projectFinancialKeys) delete details[key];
  return {
    id: project.id,
    name: project.name,
    location: project.location,
    companyId: project.companyId,
    details,
    version: saved?.version ?? 0,
    canEdit: actor.role === "admin",
    canReadFinancials: financials,
  };
}
export async function updateProjectDetails(
  id: string,
  user: User,
  input: ProjectDetailsInput,
): Promise<ProjectDetailsRecord> {
  requireCondition(
    user.role === "admin",
    403,
    "Only project administrators can edit project details.",
  );
  const current = await readProjectDetails(id, user);
  requireCondition(
    current.canEdit,
    403,
    "Project administration access changed.",
  );
  requireCondition(
    input.expectedVersion <= current.version,
    409,
    detailsConflict,
  );
  if (
    input.section === "financials" &&
    input.expectedVersion === current.version
  )
    requireCondition(
      input.confirmCurrencyChange ||
        !currencyChangeNeedsConfirmation(current.details, input.values),
      400,
      "Confirm that all amounts have been entered in the new currency.",
    );
  if (
    input.section === "governance" &&
    input.expectedVersion === current.version
  ) {
    const entries = current.details.governance ?? [];
    requireCondition(
      entries.length < 250 || entries.some((e) => e.id === input.values.id),
      400,
      "This project already has 250 risks and decisions.",
    );
  }
  const event = projectDetailsEvent(user, current, input);
  const next = applyProjectDetails(current, input);
  if (!usingDemo()) {
    const row = (
      await db().execute(
        saveProjectDetailsQuery(
          id,
          user.id,
          input,
          next,
          event,
          commissioning(),
        ),
      )
    ).rows[0];
    requireCondition(row, 409, detailsConflict);
    return row as unknown as ProjectDetailsRecord;
  }
  const store = demo().data;
  const project = store.projects.find((p) => p.id === id);
  requireCondition(
    project &&
      store.users.some((u) => u.id === user.id && u.role === "admin") &&
      store.memberships.some((m) => m.projectId === id && m.userId === user.id),
    403,
    "Project administration access changed.",
  );
  const state = commissioning(project) as AuditState;
  const receipt = state._audit?.find((entry) => entry.id === event.id);
  if (receipt) {
    requireCondition(
      receipt.requestHash === event.requestHash,
      409,
      detailsConflict,
    );
  } else {
    requireCondition(
      (state._projectDetails?.version ?? 0) === input.expectedVersion &&
        (input.section !== "project" || project.name === input.expectedName),
      409,
      detailsConflict,
    );
    if (input.section === "project") {
      project.name = input.values.name;
      project.location = input.values.location;
    }
    project.commissioning = {
      ...state,
      _projectDetails: next,
      _audit: [...(state._audit ?? []), event],
    } as AuditState;
  }
  return readProjectDetails(id, user);
}
export async function changePassword(userId: string, passwordHash: string) {
  requireCondition(
    !usingDemo(),
    400,
    "Password changes require a connected database.",
  );
  await db().batch([
    db()
      .update(tables.users)
      .set({ passwordHash })
      .where(eq(tables.users.id, userId)),
    db().delete(tables.sessions).where(eq(tables.sessions.userId, userId)),
  ]);
}

export async function setProjectAccess(
  userId: string,
  managedProjectIds: string[],
  projectIds: string[],
) {
  requireCondition(
    !usingDemo(),
    400,
    "Project access changes require a connected database.",
  );
  // Revoke sessions as part of the change; subsequent API calls always recheck membership.
  const queries = [
    db()
      .delete(tables.memberships)
      .where(
        and(
          eq(tables.memberships.userId, userId),
          inArray(tables.memberships.projectId, managedProjectIds),
        ),
      ),
    db().delete(tables.sessions).where(eq(tables.sessions.userId, userId)),
  ] as const;
  if (projectIds.length)
    await db().batch([
      ...queries,
      db()
        .insert(tables.memberships)
        .values(projectIds.map((projectId) => ({ userId, projectId }))),
    ]);
  else await db().batch([...queries]);
}

type AuditState = import("@/lib/commissioning").Commissioning & {
  _audit?: ProfileAudit[];
  _projectDetails?: StoredDetails;
};
function privateProjectDetails(project: { commissioning?: Commissioning }) {
  return (project.commissioning as AuditState | undefined)?._projectDetails;
}
function withoutProgrammeSource<
  T extends {
    commissioning?: import("@/lib/commissioning").Commissioning | null;
  },
>(project: T): T {
  if (!project.commissioning) return project;
  const state = { ...project.commissioning };
  delete state.sourceProgramme;
  return { ...project, commissioning: state };
}

/** Internal read behind an already authenticated normal app action. */
export async function loadProjectCommissioning(
  projectId: string,
  userId: string,
) {
  if (usingDemo()) {
    requireCondition(
      demo().data.memberships.some(
        (m) => m.projectId === projectId && m.userId === userId,
      ),
      404,
      "Project not found.",
    );
    return structuredClone(
      withoutProgrammeSource(
        withoutPrivateProjectState(
          demo().data.projects.find((p) => p.id === projectId)!,
        ),
      ).commissioning,
    );
  }
  const rows = await db()
    .select({
      state: sql<Commissioning | null>`p.commissioning - 'sourceProgramme' - '_audit' - '_projectDetails'`,
    })
    .from(sql`projects p`)
    .where(
      sql`p.id = ${projectId} AND EXISTS (SELECT 1 FROM project_memberships m WHERE m.project_id = p.id AND m.user_id = ${userId})`,
    );
  requireCondition(rows.length, 404, "Project not found.");
  // Mutation callers round-trip the JSON. Explicit nested nulls carry register semantics.
  return rows[0].state ?? undefined;
}

type ScheduleSnapshot = Pick<
  Commissioning,
  | "version"
  | "schedule"
  | "workingSchedule"
  | "sourceProgrammeContentHash"
  | "sourceProgrammeSummary"
  | "programmeId"
> & {
  assets: ScheduleAreaAsset[];
  levelMilestones?: Commissioning["config"]["levelMilestones"];
  taskCounts?: Record<string, number>;
};

/** Management view state, private to the server. An index-cache hit still requires
 * this fresh project access check. Only the optional source load needs a second statement. */
export async function loadDashboardSchedule(
  projectId: string,
  userId: string,
  includeAssetAreas: boolean,
  includeTaskReferences: boolean,
  use: SourceIndexUse = "schedule",
) {
  let state: ScheduleSnapshot;
  let demoSource: SourceProgramme | undefined;
  if (usingDemo()) {
    const data = demo().data;
    requireCondition(
      data.memberships.some(
        (m) => m.projectId === projectId && m.userId === userId,
      ),
      404,
      "Project not found.",
    );
    const project = data.projects.find((p) => p.id === projectId);
    requireCondition(project, 404, "Project not found.");
    const saved = commissioning(project);
    let taskCounts: Record<string, number> | undefined;
    if (includeTaskReferences) {
      taskCounts = Object.create(null) as Record<string, number>;
      for (const task of data.tasks) {
        const ref = task.cx?.activityId;
        if (task.projectId === projectId && ref)
          taskCounts[ref] = (taskCounts[ref] ?? 0) + 1;
      }
    }
    state = {
      version: saved.version,
      programmeId: saved.programmeId,
      levelMilestones: saved.config.levelMilestones,
      workingSchedule: saved.workingSchedule,
      schedule: saved.schedule,
      assets: includeAssetAreas ? saved.assets : [],
      sourceProgrammeSummary: saved.sourceProgrammeSummary,
      sourceProgrammeContentHash: saved.sourceProgrammeContentHash,
      taskCounts,
    };
    demoSource = saved.sourceProgramme;
  } else {
    const result = await db().execute(
      dashboardScheduleQuery(
        projectId,
        userId,
        includeAssetAreas,
        includeTaskReferences,
      ),
    );
    requireCondition(result.rows.length, 404, "Project not found.");
    // Columns map to the persisted register. SQL NULL is an absent optional field.
    state = result.rows[0] as ScheduleSnapshot;
  }
  return scheduleAtRevision(projectId, userId, state, demoSource, use);
}

async function scheduleAtRevision(
  projectId: string,
  userId: string,
  state: ScheduleSnapshot,
  demoSource?: SourceProgramme,
  use: SourceIndexUse = "schedule",
) {
  const source = await sourceIndexAtRevision(
    projectId,
    userId,
    {
      version: state.version,
      summary: state.sourceProgrammeSummary,
      contentHash: state.sourceProgrammeContentHash,
    },
    demoSource,
    use,
  );
  return { state, source };
}

type SourceMetadata = {
  version: number;
  contentHash?: string;
  summary?: SourceProgrammeSummary;
};

/** Small fresh membership/version lookup precedes every index-cache read. */
export async function loadProgrammeSourceIndex(
  projectId: string,
  userId: string,
) {
  let metadata: SourceMetadata;
  let projection: SourceProgramme | undefined;
  if (usingDemo()) {
    requireCondition(
      demo().data.memberships.some(
        (m) => m.projectId === projectId && m.userId === userId,
      ),
      404,
      "Project not found.",
    );
    const state = demo().data.projects.find(
      (p) => p.id === projectId,
    )?.commissioning;
    metadata = {
      version: state?.version ?? 0,
      contentHash: state?.sourceProgrammeContentHash,
      summary: state?.sourceProgrammeSummary,
    };
    projection = state?.sourceProgramme;
  } else {
    const rows = await db().execute(
      programmeSourceMetadataQuery(projectId, userId),
    );
    requireCondition(rows.rows.length, 404, "Project not found.");
    metadata = clean<typeof metadata>(rows.rows[0]);
  }
  return sourceIndexAtRevision(projectId, userId, metadata, projection);
}

async function sourceIndexAtRevision(
  projectId: string,
  userId: string,
  metadata: SourceMetadata,
  projection?: SourceProgramme,
  use: SourceIndexUse = "schedule",
) {
  if (!metadata.summary) {
    programmeSourceCache.invalidate(projectId);
    return undefined;
  }
  const revision = `${metadata.version}:${metadata.contentHash ?? metadata.summary.sha256}`;
  const cached = programmeSourceCache.get(projectId, revision, Date.now(), use);
  if (cached) return cached;
  // The local demo already holds the complete archive. Its index can serve either view.
  const indexUse = projection ? "schedule" : use;
  if (!usingDemo()) {
    const query =
      use === "dashboard-metrics"
        ? dashboardSourceProjectionQuery
        : programmeSourceProjectionQuery;
    const rows = await db().execute(
      query(projectId, userId, metadata.version, metadata.contentHash),
    );
    requireCondition(
      rows.rows.length,
      409,
      "Programme or project access changed. Refresh and try again.",
    );
    // The driver already decodes this JSONB. Validated P6 cells are strings and
    // omitted tables are handled by the projection, so no deep copy is needed.
    projection = rows.rows[0].source as SourceProgramme | undefined;
  }
  if (!projection) return undefined;
  const index = indexSourceProgramme(projection, metadata.summary);
  // Raw strings/records and maps can coexist during construction; charge a
  // conservative triple of projected JSON bytes against the process budget.
  const relevant = Object.fromEntries(
    ["TASK", "TASKPRED", "PROJWBS", "CALENDAR", "PROJECT"].flatMap((name) =>
      projection.tables[name] ? [[name, projection.tables[name]]] : [],
    ),
  );
  const jsonBudget = Buffer.byteLength(JSON.stringify(relevant)) * 3;
  // Narrow rows still create activity objects, lookup maps and searchable strings.
  // A 16,969-row KPI index retained 32 MB after GC (about 1.9 KB per activity).
  const bytes =
    indexUse === "dashboard-metrics"
      ? Math.max(jsonBudget, index.activities.length * 2048)
      : jsonBudget;
  programmeSourceCache.set(
    projectId,
    revision,
    index,
    bytes,
    Date.now(),
    indexUse,
  );
  return index;
}
function withoutPrivateProjectState<
  T extends {
    commissioning?: import("@/lib/commissioning").Commissioning | null;
  },
>(project: T, includeDetailsVersion = false): T {
  if (!project.commissioning) return project;
  const state = { ...project.commissioning } as AuditState;
  const detailsVersion = includeDetailsVersion
    ? state._projectDetails?.version
    : undefined;
  delete state._audit;
  delete state._projectDetails;
  return {
    ...project,
    ...(detailsVersion !== undefined && { detailsVersion }),
    commissioning: state,
  };
}

// Only the authorized audit endpoint reads these; bootstrap never exposes private audit JSON.
export async function loadProjectAudit(
  projectId: string,
  userId: string,
): Promise<ProjectAuditEvent[]> {
  if (usingDemo()) {
    requireCondition(
      demo().data.memberships.some(
        (m) => m.userId === userId && m.projectId === projectId,
      ),
      404,
      "Project not found.",
    );
    return structuredClone(
      (
        demo().data.projects.find((p) => p.id === projectId)?.commissioning as
          AuditState | undefined
      )?._audit ?? [],
    );
  }
  const result = await db().execute(
    sql`SELECT coalesce(commissioning->'_audit', '[]'::jsonb) AS events FROM projects WHERE id = ${projectId} AND EXISTS (SELECT 1 FROM project_memberships WHERE project_id = ${projectId} AND user_id = ${userId})`,
  );
  requireCondition(result.rows.length, 404, "Project not found.");
  return result.rows[0].events as ProjectAuditEvent[];
}
export async function appendProjectAudit(
  projectId: string,
  userId: string,
  event: ProjectAuditEvent,
  fallback: import("@/lib/commissioning").Commissioning,
) {
  if (usingDemo()) {
    requireCondition(
      demo().data.memberships.some(
        (m) => m.userId === userId && m.projectId === projectId,
      ),
      404,
      "Project not found.",
    );
    const project = demo().data.projects.find((p) => p.id === projectId);
    requireCondition(project, 404, "Project not found.");
    const state = (project.commissioning ??
      structuredClone(fallback)) as AuditState;
    state._audit = [...(state._audit ?? []), event];
    project.commissioning = state;
    return;
  }
  const result = await db().execute(
    appendProjectAuditQuery(projectId, userId, event, fallback),
  );
  requireCondition(result.rows.length, 404, "Project not found.");
}
export async function insertTaskActivity(event: Activity) {
  if (usingDemo()) {
    demo().data.activities.push(event);
    return;
  }
  await db().insert(tables.activities).values(event);
}
