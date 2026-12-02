import "server-only";
import { z } from "zod";
import { bimEditSchema, changeBimProgress } from "@/lib/bim-progress";
import { randomUUID } from "node:crypto";
import { requireUser } from "./auth";
import {
  loadData,
  loadProjectCommissioning,
  loadProgrammeSourceIndex,
  saveCommissioning,
  saveUserModules,
  insertTagTasks,
  loadTagWork,
  saveTagWork,
} from "./repository";
import { json, readJson } from "./http";
import { requireCondition } from "./errors";
import { canManage } from "@/lib/permissions";
import {
  inventoryApplySchema,
  inventoryRestoreSchema,
  applyInventoryBatch,
  restoreInventoryBatch,
} from "@/lib/inventory-batch";
import {
  commissioning,
  configSchema,
  documentRequirementChanges,
  hasModule,
  LEVELS,
  MODULES,
  scheduleDependencySchema,
  scheduleSchema,
} from "@/lib/commissioning";
import {
  mergeRegister,
  mergeScheduleActivity,
  registerImportSchema,
} from "@/lib/commissioning-import";
import {
  assetTagsSchema,
  assetDeleteSchema,
  updateAssetTags,
  assetTagEditErrors,
  deleteAssetPreview,
} from "@/lib/asset-register-mutations";
import { scheduleRegister } from "@/lib/schedule-register";
import { scheduleActivityIdentity } from "@/lib/schedule-search";
import { makeTagTask, planTagWork, tagWorkSchema } from "@/lib/tag-work";

const changeNote = z.string().trim().max(1000);
const base = {
  version: z.number().int().min(0),
  reason: changeNote.min(10),
};
const scheduleInput = z
  .object({
    ...base,
    action: z.literal("schedule"),
    activity: scheduleSchema,
    successors: z.array(scheduleDependencySchema).optional(),
    preview: z.boolean().default(false),
  })
  .strict();
export async function updateRegister(request: Request, projectId: string) {
  const user = await requireUser();
  requireCondition(
    canManage(user) && hasModule(user, "commissioning"),
    403,
    "Commissioning management access required.",
  );
  const input = z
    .discriminatedUnion("action", [
      z
        .object({ ...base, action: z.literal("bim"), data: bimEditSchema })
        .strict(),
      z
        .object({
          ...base,
          action: z.literal("asset-tags"),
          data: assetTagsSchema,
          preview: z.boolean().default(false),
        })
        .strict(),
      z
        .object({
          ...base,
          action: z.literal("assign-tag-work"),
          data: tagWorkSchema,
          preview: z.boolean().default(false),
        })
        .strict(),
      z
        .object({
          ...base,
          action: z.literal("asset-delete"),
          data: assetDeleteSchema,
          preview: z.boolean().default(false),
        })
        .strict(),
      z
        .object({
          ...base,
          action: z.literal("inventory-apply"),
          data: inventoryApplySchema,
          preview: z.boolean().default(false),
        })
        .strict(),
      z
        .object({
          ...base,
          action: z.literal("inventory-restore"),
          data: inventoryRestoreSchema,
          preview: z.boolean().default(false),
        })
        .strict(),
      z
        .object({
          ...base,
          action: z.literal("configure"),
          config: configSchema,
        })
        .strict(),
      z
        .object({
          ...base,
          action: z.literal("link-level-milestone"),
          level: z.enum(LEVELS),
          edge: z.enum(["start", "finish"]),
          reference: z.string().min(1).max(500).nullable(),
        })
        .strict(),
      z
        .object({
          ...base,
          action: z.literal("import"),
          data: registerImportSchema,
          preview: z.boolean().default(false),
        })
        .strict(),
      z.object({ ...base, action: z.literal("generate-tags") }).strict(),
      z.discriminatedUnion("createOnly", [
        scheduleInput.extend({ createOnly: z.undefined().optional() }),
        scheduleInput.extend({
          createOnly: z.literal(true),
          reason: changeNote
            .default("")
            .transform((note) => note || "Schedule activity created."),
        }),
      ]),
    ])
    .parse(await readJson(request, 8 * 1024 * 1024));
  if (input.action === "assign-tag-work") {
    const snapshot = await loadTagWork(projectId, user.id);
    const state = snapshot.state ?? commissioning();
    requireCondition(
      state.version === input.version,
      409,
      "Project changed. Refresh and preview again.",
    );
    const { preview, tasks, checkedTasks, next } = planTagWork(
      state,
      input.data,
      {
        project: snapshot,
        actor: user,
        now: new Date().toISOString(),
        newId: randomUUID,
        reason: input.reason,
        tasks: snapshot.tasks,
      },
    );
    if (input.preview) return json(preview);
    const firstBlocker = preview.blockers[0];
    requireCondition(
      !firstBlocker,
      409,
      firstBlocker
        ? `${firstBlocker.assetId}${firstBlocker.level ? ` / ${firstBlocker.level}` : ""}: ${firstBlocker.message}`
        : "",
    );
    const updated = !!(
      preview.createdTasks ||
      preview.addedLevels ||
      preview.addedItems
    );
    if (updated)
      await saveTagWork(
        projectId,
        user,
        next,
        state.version,
        tasks,
        checkedTasks,
      );
    return json({
      ...preview,
      updated,
      version: updated ? next.version : state.version,
    });
  }
  const scheduleChange =
    input.action === "schedule" ||
    (input.action === "import" && input.data.schedule.length > 0);
  const data = await loadData(user);
  const project = data.projects.find((p) => p.id === projectId);
  requireCondition(project, 404, "Project not found.");
  if (scheduleChange && !("preview" in input && input.preview))
    requireCondition(
      user.role === "admin" || user.role === "manager",
      403,
      "Only administrators and managers can confirm schedule changes. Supervisors may prepare a preview.",
    );
  const state =
    (await loadProjectCommissioning(projectId, user.id)) ?? commissioning();
  requireCondition(
    state.version === input.version,
    409,
    "Project changed. Refresh and preview again.",
  );
  if (input.action === "generate-tags") {
    const now = new Date().toISOString();
    const rows = state.assets.flatMap((asset) =>
      asset.levels
        .filter(
          (level) =>
            state.config.levels.includes(level) &&
            !data.tasks.some(
              (t) =>
                t.projectId === projectId &&
                t.cx?.kind === "tag" &&
                t.cx.assetId === asset.id &&
                t.cx.level === level,
            ),
        )
        .map((level) =>
          makeTagTask(
            asset,
            level,
            project,
            user.id,
            input.reason,
            now,
            randomUUID(),
          ),
        ),
    );
    const batch = rows.slice(0, 1000);
    return json({
      created: await insertTagTasks(batch),
      remaining: Math.max(0, rows.length - batch.length),
    });
  }
  let next = { ...state },
    changes: string[];
  if (input.action === "link-level-milestone") {
    requireCondition(
      user.role === "admin",
      403,
      "Only admins can link project milestones.",
    );
    requireCondition(
      state.config.levels.includes(input.level),
      409,
      "This level is not enabled for the project.",
    );
    const levelMilestones = { ...state.config.levelMilestones };
    const edges = { ...levelMilestones[input.level] };
    if (input.reference) {
      const source = state.sourceProgrammeSummary
        ? await loadProgrammeSourceIndex(projectId, user.id)
        : undefined;
      const index = scheduleRegister(state, source ?? undefined);
      const internalId = index.resolveReference(input.reference);
      const activity = internalId
        ? index.byId.get(internalId)?.activity
        : undefined;
      requireCondition(
        activity,
        409,
        "This activity is no longer available. Search the current Schedule again.",
      );
      edges[input.edge] = scheduleActivityIdentity(
        activity,
        index.summary.sha256,
      );
    } else delete edges[input.edge];
    if (Object.keys(edges).length) levelMilestones[input.level] = edges;
    else delete levelMilestones[input.level];
    next.config = { ...state.config, levelMilestones };
    changes = [
      `${input.level} ${input.edge} milestone: ${input.reference ?? "link removed"}`,
    ];
  } else if (input.action === "bim") {
    let update;
    try {
      update = changeBimProgress(state.bimProgress, input.data, state.assets);
    } catch (error) {
      requireCondition(
        false,
        400,
        error instanceof Error ? error.message : "Invalid BIM progress update.",
      );
    }
    next.bimProgress = update.state;
    changes = update.changes;
  } else if (input.action === "configure") {
    requireCondition(
      user.role === "admin",
      403,
      "Only admins can configure project levels and priorities.",
    );
    changes = [
      `Project setup: levels ${input.config.levels.join(", ") || "none"}; priorities ${input.config.priorities.join(", ")}`,
    ];
    if (
      JSON.stringify(state.config.viewDefaults) !==
      JSON.stringify(input.config.viewDefaults)
    )
      changes.push(
        `Shared view defaults: ${JSON.stringify(input.config.viewDefaults ?? "standard")}`,
      );
    next.config = {
      ...input.config,
      // Milestone bindings are edited through the validated schedule action.
      levelMilestones: state.config.levelMilestones,
      documentRequirements:
        input.config.documentRequirements ?? state.config.documentRequirements,
    };
    changes.push(
      ...documentRequirementChanges(
        state.config.documentRequirements,
        next.config.documentRequirements,
      ),
    );
  } else if (input.action === "asset-tags" || input.action === "asset-delete") {
    const projectTasks = data.tasks.filter(
      (task) => task.projectId === projectId,
    );
    const result =
      input.action === "asset-tags"
        ? updateAssetTags(state, input.data, projectTasks)
        : deleteAssetPreview(state, input.data.assetId, projectTasks);
    if (input.preview)
      return json({
        changes: result.changes,
        errors: result.errors,
        references: "references" in result ? result.references : [],
        assets: result.assets.length,
        schedule: state.schedule.length,
        version: state.version,
      });
    requireCondition(!result.errors.length, 409, result.errors.join(" "));
    changes = result.changes;
    next.assets = result.assets;
  } else if (
    input.action === "inventory-apply" ||
    input.action === "inventory-restore"
  ) {
    const context = {
      projectId,
      actorId: user.id,
      at: new Date().toISOString(),
      expectedVersion: input.version,
      tasks: data.tasks,
      assetReferences: [
        ...(state.checksheets?.sheets ?? []).map((sheet) => ({
          assetId: sheet.assetId,
          label: "Associated checksheet",
        })),
        ...(state.checksheets?.worksToGo ?? [])
          .filter((work) => work.assetId)
          .map((work) => ({ assetId: work.assetId!, label: "Works to go" })),
      ],
    };
    const result =
      input.action === "inventory-apply"
        ? await applyInventoryBatch(state, input.data, context)
        : await restoreInventoryBatch(state, input.data, context);
    if (input.preview)
      return json({
        changes: result.changes,
        errors: result.errors,
        assets: result.assets.length,
        schedule: state.schedule.length,
        insertedCount: result.insertedCount,
        removedCount: result.removedCount,
        version: state.version,
      });
    requireCondition(!result.errors.length, 409, result.errors.join(" "));
    changes = result.changes;
    next = {
      ...state,
      assets: result.assets,
      inventoryBatches: result.batches,
    };
  } else {
    let duplicateActivityId = false;
    if (input.action === "schedule" && input.createOnly) {
      const source = state.sourceProgrammeSummary
        ? await loadProgrammeSourceIndex(projectId, user.id)
        : undefined;
      requireCondition(
        source?.summary.sha256 === state.sourceProgrammeSummary?.sha256,
        409,
        "The source schedule changed or could not be loaded. Refresh and preview again.",
      );
      const code = input.activity.activityId.toUpperCase();
      const matches = (row: { activityId: string }) =>
        row.activityId.trim().toUpperCase() === code;
      duplicateActivityId =
        state.schedule.some(matches) ||
        !!state.workingSchedule?.addedActivities.some(matches) ||
        !!source?.activities.some(matches);
    }
    const applicabilityErrors = assetTagEditErrors(
      state,
      input.action === "schedule" ? [] : input.data.assets,
      data.tasks.filter((task) => task.projectId === projectId),
    );
    const result = duplicateActivityId
      ? {
          changes: [],
          errors: [
            "Activity ID already exists in this project. Choose a different ID.",
          ],
          programmeId: state.programmeId,
          assets: state.assets,
          schedule: state.schedule,
        }
      : input.action === "schedule"
        ? mergeScheduleActivity(state, input.activity, input.successors)
        : mergeRegister(state, input.data);
    result.errors.push(...applicabilityErrors);
    if (input.preview)
      return json({
        changes: result.changes,
        errors: result.errors,
        programmeId: result.programmeId,
        assets: result.assets.length,
        schedule: result.schedule.length,
        activities: input.action === "schedule" ? result.schedule : undefined,
      });
    requireCondition(
      !result.errors.length,
      duplicateActivityId ? 409 : 400,
      result.errors.join(" "),
    );
    changes = result.changes;
    next = {
      ...next,
      programmeId: result.programmeId,
      assets: result.assets,
      schedule: result.schedule,
    };
  }
  if (!changes.length) return json({ updated: false, version: state.version });
  next = {
    ...next,
    version: state.version + 1,
    revisions: [
      ...state.revisions,
      {
        at: new Date().toISOString(),
        actor: user.name,
        ...(input.action === "bim" ? { scope: "bim" as const } : {}),
        action:
          input.action === "import" ? ("upload" as const) : ("edit" as const),
        reason: input.reason,
        changes,
      },
    ],
  };
  await saveCommissioning(
    projectId,
    next,
    state.version,
    input.action === "inventory-restore" || input.action === "asset-delete"
      ? state.assets
          .filter((asset) => !next.assets.some((row) => row.id === asset.id))
          .map((asset) => asset.id)
      : undefined,
  );
  return json({ updated: true, version: next.version });
}

export async function updateModules(request: Request, id: string) {
  const admin = await requireUser();
  requireCondition(
    admin.role === "admin",
    403,
    "Only admins can change feature access.",
  );
  const input = z
    .object({ modules: z.array(z.enum(MODULES)).min(1).max(MODULES.length) })
    .strict()
    .parse(await readJson(request));
  const data = await loadData(admin);
  const target = data.users.find((u) => u.id === id);
  requireCondition(target, 404, "Account not found in your projects.");
  requireCondition(
    target.role !== "admin",
    400,
    "Administrator access cannot be restricted here.",
  );
  requireCondition(
    input.modules.includes("tasks"),
    400,
    "Keep task access enabled.",
  );
  requireCondition(
    target.role !== "worker" ||
      input.modules.every((m) =>
        ["tasks", "time", "commissioning", "feedback"].includes(m),
      ),
    400,
    "Worker profiles cannot access management modules.",
  );
  requireCondition(
    input.modules.includes("time") ||
      !data.shifts.some((s) => s.userId === id && s.status === "active"),
    409,
    "End the active shift before disabling time access.",
  );
  await saveUserModules(id, [...new Set(input.modules)]);
  return json({ updated: true });
}
