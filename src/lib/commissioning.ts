import { z } from "zod";
import { projectViewDefaultsSchema } from "./project-view-settings";
import type { BimProgress } from "./bim-progress";
import type { InventoryBatch } from "./inventory-batch";
import type { WorkingSchedule } from "./schedule-working";
import type { ProjectLesson } from "./project-library";
import type { ProjectChecksheetState } from "./checksheets";
import type {
  SourceProgramme,
  SourceProgrammeSummary,
} from "./programme-source";
import {
  isClosed,
  projectDate,
  type Project,
  type Task,
  type User,
} from "./domain";

export const LEVELS = [
  "L1",
  "L1-RT",
  "L1-OT",
  "L2",
  "L2A",
  "L2B",
  "L3",
  "L4",
  "L5",
  "L6",
] as const;
export const PRIORITIES = ["P1", "P2", "P3", "P4", "P5"] as const;
export const MODULES = [
  "tasks",
  "time",
  "dashboard",
  "commissioning",
  "reports",
  "team",
  "feedback",
] as const;
export type Level = (typeof LEVELS)[number];
export type Priority = (typeof PRIORITIES)[number];
export type Module = (typeof MODULES)[number];
export const TAG_REVIEWS = [
  "issued",
  "rejected",
  "approved-comments",
  "approved",
] as const;
export type TagReview = (typeof TAG_REVIEWS)[number];
export const tagReviewLabels: Record<TagReview, string> = {
  issued: "I · Issued",
  rejected: "R · Rejected",
  "approved-comments": "AC · Approved with comments",
  approved: "A · Approved",
};
const key = z.string().trim().min(1).max(150);
const date = z.iso.date().optional();
const levels = z
  .array(z.enum(LEVELS))
  .max(LEVELS.length)
  .refine((v) => new Set(v).size === v.length, "Duplicate levels");
export const assetSchema = z
  .object({
    id: key,
    name: key,
    equipmentType: key,
    clientAssetId: z.string().trim().max(150).optional(),
    programmeActivityId: z.string().trim().max(150).optional(),
    location: z.string().trim().max(250).default(""),
    phase: z.string().trim().max(150).optional(),
    floor: z.string().trim().max(150).optional(),
    area: z.string().trim().max(150).optional(),
    clientSupplied: z.boolean().nullable().optional(),
    discipline: z.string().trim().max(150).optional(),
    parentAssetId: z.string().trim().max(150).optional(),
    serialNumber: z.string().trim().max(150).optional(),
    owner: z.string().trim().max(150).optional(),
    /** Equipment supplier, explicitly recorded; never inferred from owner. */
    vendor: z.string().trim().max(150).optional(),
    levels,
    deliveryActivityId: key.optional(),
    expectedDelivery: date,
    levelActivities: z.partialRecord(z.enum(LEVELS), key).optional(),
  })
  .strict();
export const scheduleSchema = z
  .object({
    activityId: key,
    name: z.string().trim().min(1).max(500),
    baselineStart: date,
    baselineFinish: date,
    start: date,
    finish: date,
    actualFinish: date,
    notBefore: date,
    durationDays: z.number().int().min(1).max(3650).optional(),
    predecessors: z
      .array(
        z
          .object({
            activityId: key,
            lagDays: z.number().int().min(0).max(365).default(0),
          })
          .strict(),
      )
      .max(100)
      .optional(),
    progress: z.number().min(0).max(100).optional(),
    worksheet: z
      .object({
        sheet: z.string().min(1).max(256),
        row: z.number().int().min(2).max(10001),
        l3SignedOff: z.enum(["yes", "no"]).optional(),
        mop: z.string().max(500).optional(),
        script: z.string().max(500).optional(),
        soo: z.string().max(500).optional(),
        phase: z.string().max(150).optional(),
        comments: z.string().max(32767).optional(),
        predecessorText: z.string().max(32767).optional(),
        duration: z.string().max(150).optional(),
      })
      .strict()
      .optional(),
    source: z.string().max(300).optional(),
  })
  .strict()
  .refine(
    (v) => !v.start || !v.finish || v.start <= v.finish,
    "Finish precedes start",
  )
  .refine(
    (v) => !v.start || !v.actualFinish || v.actualFinish >= v.start,
    "Actual finish precedes start",
  )
  .refine(
    (v) =>
      !v.baselineStart ||
      !v.baselineFinish ||
      v.baselineFinish >= v.baselineStart,
    "Baseline finish precedes baseline start",
  );
export const documentRequirementSchema = z
  .object({
    id: z.uuid(),
    title: z.string().trim().min(1).max(200),
    required: z.boolean(),
    phase: z.string().trim().min(1).max(150).optional(),
  })
  .strict();
export const documentRequirementsSchema = z
  .partialRecord(z.enum(LEVELS), z.array(documentRequirementSchema).max(50))
  .refine((requirements) => {
    const ids = Object.values(requirements)
      .flat()
      .map((item) => item.id);
    return new Set(ids).size === ids.length;
  }, "Each document checklist item must have its own ID");
export type DocumentRequirements = z.infer<typeof documentRequirementsSchema>;

export function documentsForTag(
  requirements: DocumentRequirements = {},
  level?: Level,
  phase?: string,
) {
  return level
    ? (requirements[level] ?? []).filter(
        (item) => !item.phase || item.phase === phase?.trim(),
      )
    : [];
}

export function documentRequirementChanges(
  before: DocumentRequirements = {},
  after: DocumentRequirements = {},
) {
  return LEVELS.flatMap((level) => {
    const previous = before[level] ?? [];
    const current = after[level] ?? [];
    const changes = current.flatMap((item) => {
      const old = previous.find((entry) => entry.id === item.id);
      if (
        old?.title === item.title &&
        old.required === item.required &&
        old.phase === item.phase
      )
        return [];
      return [
        `${level} document ${old ? "updated" : "added"}: ${item.title} (${item.required ? "required" : "not required"})${item.phase ? `; phase ${item.phase}` : ""}`,
      ];
    });
    return [
      ...changes,
      ...previous
        .filter((item) => !current.some((entry) => entry.id === item.id))
        .map(
          (item) => `${level} document removed from checklist: ${item.title}`,
        ),
    ];
  });
}

export const configSchema = z
  .object({
    levels,
    levelMilestones: z
      .partialRecord(
        z.enum(LEVELS),
        z
          .object({
            start: z.string().min(1).max(500).optional(),
            finish: z.string().min(1).max(500).optional(),
          })
          .strict(),
      )
      .optional(),
    viewDefaults: projectViewDefaultsSchema.optional(),
    projectType: z.string().trim().max(100).optional(),
    location: z.string().trim().max(250).optional(),
    capacityMw: z.number().finite().positive().max(1000000).optional(),
    documentRequirements: documentRequirementsSchema.optional(),
    phasePresentation: z
      .partialRecord(
        z.enum(LEVELS),
        z
          .object({
            label: z.string().trim().min(1).max(80),
            color: z
              .string()
              .regex(/^#[0-9a-fA-F]{6}$/, "Use a six-digit hex colour"),
          })
          .strict(),
      )
      .optional(),
    priorities: z
      .array(z.enum(PRIORITIES))
      .min(1)
      .max(5)
      .refine((v) => new Set(v).size === v.length, "Duplicate priorities"),
  })
  .strict();
export const cxSchema = z
  .object({
    kind: z.enum(["task", "issue", "tag", "documentation"]).default("task"),
    assetId: key.optional(),
    activityId: z.string().trim().min(1).max(512).optional(),
    level: z.enum(LEVELS).optional(),
    qualityTag: z.string().trim().max(100).optional(),
    tagReview: z.enum(TAG_REVIEWS).optional(),
    progress: z.number().min(0).max(100).optional(),
    result: z
      .enum(["untested", "passed", "failed", "retest"])
      .default("untested"),
    blockerRisk: z.string().trim().max(2000).optional(),
    handoverType: z
      .enum(["manual", "warranty", "training", "sign-off", "test-report"])
      .optional(),
    conforming: z.number().int().min(0).max(100000).optional(),
    nonConforming: z.number().int().min(0).max(100000).optional(),
  })
  .strict()
  .refine(
    (v) => v.kind !== "tag" || (!!v.assetId && !!v.level),
    "Tags require an asset and level",
  )
  .refine(
    (v) => v.tagReview === undefined || v.kind === "tag",
    "Tag review is only available for tag records",
  );
export type Asset = z.infer<typeof assetSchema>;
export type ScheduleActivity = z.infer<typeof scheduleSchema>;
export type CommissioningTask = z.infer<typeof cxSchema>;
export type ProjectConfig = z.infer<typeof configSchema>;
export interface Commissioning {
  version: number;
  inventoryBatches?: InventoryBatch[];
  bimProgress?: BimProgress;
  checksheets?: ProjectChecksheetState;
  workingSchedule?: WorkingSchedule;
  lessons?: ProjectLesson[];
  sourceProgramme?: SourceProgramme;
  sourceProgrammeContentHash?: string;
  sourceProgrammeSummary?: SourceProgrammeSummary;
  programmeId?: string;
  config: ProjectConfig;
  assets: Asset[];
  schedule: ScheduleActivity[];
  revisions: {
    at: string;
    actor: string;
    action?: "edit" | "upload";
    scope?: "checksheets" | "tag-admin" | "bim";
    reason: string;
    changes: string[];
  }[];
}
export function commissioning(project?: Project): Commissioning {
  return (
    project?.commissioning ?? {
      version: 0,
      config: { levels: [], priorities: ["P1", "P2", "P3"] },
      assets: [],
      schedule: [],
      revisions: [],
    }
  );
}
export function hasModule(user: User, module: Module) {
  if (user.role === "admin") return true;
  const allowed =
    user.role === "worker"
      ? ["tasks", "time", "commissioning", "feedback"]
      : MODULES;
  return (
    allowed.includes(module) &&
    (
      user.modules ?? [
        "tasks",
        "time",
        "dashboard",
        "commissioning",
        "reports",
        "team",
        "feedback",
      ]
    ).includes(module)
  );
}
export const dueDateFor = (task: Task) => task.scheduleDueDate ?? task.dueDate;
export const taskKind = (task: Task) =>
  task.cx?.kind ?? (task.source !== "manual" ? "issue" : "task");
export function taskAsset(task: Task, project?: Project) {
  return commissioning(project).assets.find((a) => a.id === task.cx?.assetId);
}
export function linkError(
  cx: CommissioningTask | undefined,
  project: Project,
  tasks: Task[],
  taskId?: string,
  verifiedActivityId?: string,
): string | null {
  if (!cx) return null;
  const state = commissioning(project);
  const asset = state.assets.find((a) => a.id === cx.assetId);
  if (cx.assetId && !asset) return "Choose an asset in this project.";
  if (
    cx.activityId &&
    cx.activityId !== verifiedActivityId &&
    !state.schedule.some((a) => a.activityId === cx.activityId)
  )
    return "Choose a schedule Activity ID in this project.";
  if (
    cx.level &&
    (!state.config.levels.includes(cx.level) ||
      (asset && !asset.levels.includes(cx.level)))
  )
    return "This level is not applicable to the project or asset.";
  if (
    cx.kind === "tag" &&
    tasks.some(
      (t) =>
        t.id !== taskId &&
        t.projectId === project.id &&
        t.cx?.kind === "tag" &&
        t.cx.assetId === cx.assetId &&
        t.cx.level === cx.level,
    )
  )
    return "This asset already has a tag record for this level. Update that record.";
  return null;
}
export function tagRows(project: Project, tasks: Task[]) {
  const state = commissioning(project);
  const records = new Map(
    tasks
      .filter((t) => t.projectId === project.id && t.cx?.kind === "tag")
      .map((t) => [`${t.cx?.assetId}\0${t.cx?.level}`, t]),
  );
  const byTag = new Map<
    string,
    { sheetId: string; started: boolean; approvedAt?: string }
  >();
  if (state.checksheets?.summaries) {
    for (const row of state.checksheets.summaries)
      if (row.raci) byTag.set(`${row.assetId}\0${row.level}`, row.raci);
  } else {
    for (const sheet of state.checksheets?.sheets ?? [])
      if (sheet.raciAssignment)
        byTag.set(`${sheet.assetId}\0${sheet.level}`, {
          sheetId: sheet.id,
          started: sheet.responses.some((r) => !!r.answer.trim()),
          approvedAt: sheet.raciApproval?.at,
        });
  }
  return state.assets.flatMap((asset) =>
    asset.levels
      .filter((l) => state.config.levels.includes(l))
      .map((level) => {
        const task = records.get(`${asset.id}\0${level}`);
        const raci = byTag.get(`${asset.id}\0${level}`);
        const approved = raci ? !!raci.approvedAt : isTagApproved(task);
        const status: Task["status"] = raci
          ? approved
            ? "completed"
            : raci.started
              ? "in-progress"
              : "pending"
          : (task?.status ?? "pending");
        const review: TagReview | undefined = raci
          ? approved
            ? "approved"
            : undefined
          : task?.cx?.tagReview;
        return {
          raci,
          approved,
          status,
          review,
          asset,
          level,
          task,
          applicable: status !== "not-applicable",
        };
      }),
  );
}

export function isTagApproved(task?: Task) {
  if (!task || task.cx?.kind !== "tag" || task.status === "not-applicable")
    return false;
  return task.cx.tagReview === undefined
    ? task.status === "completed"
    : task.cx.tagReview === "approved";
}

export function tagTimeline(project: Project, tasks: Task[]) {
  const state = commissioning(project),
    schedule = new Map(state.schedule.map((s) => [s.activityId, s]));
  const rows = tagRows(project, tasks)
    .filter((r) => r.applicable)
    .map((r) => {
      const activity = schedule.get(
        r.task?.cx?.activityId ?? r.asset.levelActivities?.[r.level] ?? "",
      );
      return {
        baseline: activity?.baselineFinish,
        forecast: activity?.finish,
        achieved: r.approved
          ? (r.raci?.approvedAt ?? r.task?.completedAt)?.slice(0, 10)
          : undefined,
      };
    });
  const dates = [
    ...new Set(
      rows.flatMap((r) =>
        [r.baseline, r.forecast, r.achieved].filter((d): d is string => !!d),
      ),
    ),
  ].sort();
  return {
    total: rows.length,
    scheduled: rows.filter((r) => r.forecast).length,
    baselineRecorded: rows.filter((r) => r.baseline).length,
    points: dates.map((date) => ({
      date,
      baseline: rows.filter((r) => r.baseline && r.baseline <= date).length,
      forecast: rows.filter((r) => r.forecast && r.forecast <= date).length,
      achieved: rows.filter((r) => r.achieved && r.achieved <= date).length,
    })),
  };
}
export function tagSummary(project: Project, tasks: Task[], level?: Level) {
  const rows = tagRows(project, tasks).filter(
    (r) => (!level || r.level === level) && r.applicable,
  );
  const completed = rows.filter((r) => r.approved).length;
  return {
    total: rows.length,
    completed,
    percent: rows.length ? Math.round((completed / rows.length) * 100) : null,
  };
}
export interface TaskFilters {
  query?: string;
  priority?: string;
  level?: string;
  equipmentType?: string;
  status?: string;
  dueFrom?: string;
  dueTo?: string;
  kind?: string;
  attention?: string;
}
export function filterTasks(
  tasks: Task[],
  project: Project,
  f: TaskFilters,
  now = new Date(),
) {
  const byAssetId = new Map<string, Asset>();
  if (f.query || f.equipmentType) {
    for (const asset of commissioning(project).assets) {
      if (!byAssetId.has(asset.id)) byAssetId.set(asset.id, asset);
    }
  }
  const today = f.attention === "overdue" ? projectDate(now) : "";
  return tasks.filter((t) => {
    const asset = t.cx?.assetId ? byAssetId.get(t.cx.assetId) : undefined,
      due = dueDateFor(t);
    return (
      t.projectId === project.id &&
      (!f.query ||
        [
          t.id,
          t.externalId,
          t.title,
          t.cx?.activityId,
          asset?.id,
          asset?.name,
          t.cx?.qualityTag,
        ]
          .join(" ")
          .toLowerCase()
          .includes(f.query.trim().toLowerCase())) &&
      (!f.priority || t.priority === f.priority) &&
      (!f.level || t.cx?.level === f.level) &&
      (!f.equipmentType || asset?.equipmentType === f.equipmentType) &&
      (!f.status || t.status === f.status) &&
      (!f.kind || taskKind(t) === f.kind) &&
      (!f.dueFrom || (!!due && due >= f.dueFrom)) &&
      (!f.dueTo || (!!due && due <= f.dueTo)) &&
      (!f.attention ||
        (f.attention === "overdue"
          ? !isClosed(t) && !!due && due < today
          : f.attention === "blocked"
            ? t.status === "blocked"
            : f.attention === "failed"
              ? t.cx?.result === "failed" || t.cx?.result === "retest"
              : f.attention === "unassigned"
                ? !t.assignedTo && !isClosed(t)
                : true))
    );
  });
}
