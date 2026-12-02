import { z } from "zod";
import { emptyChecksheetState, type ChecksheetInstance } from "./checksheets";
import type { ChecksheetRequirement } from "./checksheet-requirement";
import {
  LEVELS,
  documentsForTag,
  type Asset,
  type Commissioning,
  type Level,
} from "./commissioning";
import type { Project, Task, User } from "./domain";
import {
  isTagDocumentSheet,
  tagWorkDocumentStepId,
} from "./tag-document-progress";
import {
  initialTagSteps,
  publishedTagTemplate,
  tagTemplateId,
} from "./tag-requirements";

export const MAX_TAG_WORK_PAIRS = 1000;
const MAX_SHEET_ITEMS = 500;
const MAX_PROJECT_SHEETS = 10000;
const id = z.string().trim().min(1).max(150);
const level = z.enum(LEVELS);
const unique = (values: string[]) => new Set(values).size === values.length;

export const tagWorkSchema = z
  .object({
    assignments: z
      .array(
        z
          .object({
            assetId: id,
            levels: z.array(level).min(1).max(LEVELS.length).refine(unique),
          })
          .strict(),
      )
      .min(1)
      .max(MAX_TAG_WORK_PAIRS),
    checklists: z
      .array(
        z
          .object({
            level,
            stepIds: z.array(id).max(MAX_SHEET_ITEMS).refine(unique),
            documentIds: z.array(z.uuid()).max(50).refine(unique),
            customSteps: z
              .array(
                z
                  .object({
                    id: z.uuid(),
                    title: z.string().trim().min(1).max(500),
                  })
                  .strict(),
              )
              .max(50)
              .refine((rows) => unique(rows.map((row) => row.id))),
          })
          .strict(),
      )
      .max(LEVELS.length),
  })
  .strict()
  .refine(
    ({ assignments }) => unique(assignments.map((entry) => entry.assetId)),
    "Choose each asset once.",
  )
  .refine(
    ({ assignments }) =>
      assignments.reduce((count, row) => count + row.levels.length, 0) <=
      MAX_TAG_WORK_PAIRS,
    `Select up to ${MAX_TAG_WORK_PAIRS} asset and tag pairs at a time.`,
  )
  .refine(({ assignments, checklists }) => {
    const selected = new Set(assignments.flatMap((entry) => entry.levels));
    return (
      unique(checklists.map((entry) => entry.level)) &&
      checklists.every((entry) => selected.has(entry.level))
    );
  }, "Choose one checklist per selected level.");

export type TagWorkCommand = z.infer<typeof tagWorkSchema>;
export type TagWorkPreview = {
  version: number;
  addedLevels: number;
  createdTasks: number;
  existingTasks: number;
  addedChecklists: number;
  addedItems: number;
  existingItems: number;
  inapplicableDocuments: number;
  blockers: { assetId: string; level?: Level; message: string }[];
  updated?: boolean;
};

export function tagWorkOptions(
  state: Pick<Commissioning, "config" | "checksheets">,
  level: Level,
  phases?: readonly (string | undefined)[],
) {
  const template =
    state.checksheets && publishedTagTemplate(state.checksheets, level);
  const catalog = state.config.documentRequirements?.[level] ?? [];
  return {
    steps: template?.requirements ?? initialTagSteps(level),
    documents: phases
      ? catalog.filter(
          (doc) =>
            !doc.phase || phases.some((phase) => phase?.trim() === doc.phase),
        )
      : catalog,
    revision: template?.revision ?? null,
  };
}

export { tagWorkDocumentStepId } from "./tag-document-progress";

export type ExistingTagTask = Pick<
  Task,
  "id" | "projectId" | "status" | "cx" | "version"
>;

function existingChecklist(
  sheets: readonly ChecksheetInstance[],
  task?: ExistingTagTask,
) {
  const raci = sheets.find((sheet) => sheet.raciAssignment);
  const sheet = raci ?? sheets[0];
  let lockedReason: string | undefined;
  if (raci)
    lockedReason =
      "This tag uses its assigned equipment RACI checklist. Manage its steps from Equipment RACI.";
  else if (
    sheets.some((sheet) => sheet.signatures.length || sheet.raciApproval)
  )
    lockedReason =
      "This checklist has a signature or approval history. Its recorded requirements are protected.";
  else if (
    task?.status === "completed" ||
    task?.status === "not-applicable" ||
    task?.cx?.tagReview === "approved" ||
    task?.cx?.tagReview === "approved-comments"
  )
    lockedReason =
      "This tag is closed or approved. Its recorded requirements are protected.";
  return { sheet, lockedReason };
}

const isTagChecklist = (sheet: ChecksheetInstance) =>
  sheet.level &&
  (sheet.raciAssignment || sheet.templateId === tagTemplateId(sheet.level));

export function tagWorkChecklist(
  state: Pick<Commissioning, "checksheets">,
  assetId: string,
  level: Level,
  task?: ExistingTagTask,
) {
  return existingChecklist(
    (state.checksheets?.sheets ?? []).filter(
      (sheet) =>
        sheet.assetId === assetId &&
        sheet.level === level &&
        isTagChecklist(sheet),
    ),
    task,
  );
}

export function makeTagTask(
  asset: Asset,
  level: Level,
  project: Pick<Project, "id" | "companyId">,
  actorId: string,
  reason: string,
  now: string,
  id: string,
): Task {
  return {
    id,
    title: `${asset.id} · ${level} tag`,
    description: `Complete the ${level} commissioning checks for ${asset.name}. Record the test outcome and submit evidence for approval.`,
    projectId: project.id,
    companyId: project.companyId,
    createdBy: actorId,
    notes: reason,
    status: "pending",
    discipline: "Commissioning",
    location: asset.location,
    source: "manual",
    cx: {
      kind: "tag",
      assetId: asset.id,
      level,
      activityId: asset.levelActivities?.[level],
      result: "untested",
    },
    createdAt: now,
    updatedAt: now,
    version: 1,
  };
}

type PlanContext = {
  project: Pick<Project, "id" | "companyId">;
  actor: Pick<User, "id" | "name">;
  now: string;
  reason: string;
  newId: () => string;
  tasks: ExistingTagTask[];
};

const pair = (assetId: string, level: Level) => `${assetId}\0${level}`;

export function planTagWork(
  state: Commissioning,
  command: TagWorkCommand,
  ctx: PlanContext,
) {
  const preview: TagWorkPreview = {
    version: state.version,
    addedLevels: 0,
    createdTasks: 0,
    existingTasks: 0,
    addedChecklists: 0,
    addedItems: 0,
    existingItems: 0,
    inapplicableDocuments: 0,
    blockers: [],
  };
  const changes: string[] = [];
  const tasks: Task[] = [];
  const checkedTasks = new Map<string, number>();
  const checksheets = state.checksheets ?? emptyChecksheetState();
  const sheetsByPair = new Map<string, ChecksheetInstance[]>();
  const dedicatedDocuments = new Map<string, Set<string>>();
  for (const sheet of checksheets.sheets) {
    if (!sheet.level) continue;
    const key = pair(sheet.assetId, sheet.level);
    if (isTagDocumentSheet(sheet)) {
      const stepIds = dedicatedDocuments.get(key) ?? new Set<string>();
      for (const step of sheet.requirements) stepIds.add(step.id);
      dedicatedDocuments.set(key, stepIds);
    }
    if (!isTagChecklist(sheet)) continue;
    const sheets = sheetsByPair.get(key) ?? [];
    sheets.push(sheet);
    sheetsByPair.set(key, sheets);
  }
  const tasksByPair = new Map<string, ExistingTagTask>();
  for (const task of ctx.tasks)
    if (
      task.projectId === ctx.project.id &&
      task.cx?.kind === "tag" &&
      task.cx.assetId &&
      task.cx.level
    )
      tasksByPair.set(pair(task.cx.assetId, task.cx.level), task);

  const selections = new Map(
    command.checklists.map((selection) => {
      const options = tagWorkOptions(state, selection.level);
      const stepIds = new Set(selection.stepIds);
      const docIds = new Set(selection.documentIds);
      const steps = options.steps.filter((step) => stepIds.has(step.id));
      const documents = options.documents.filter((doc) => docIds.has(doc.id));
      return [
        selection.level,
        {
          id: tagTemplateId(selection.level),
          revision:
            options.revision ?? (options.steps.length ? "starter" : "custom"),
          steps,
          documents,
          docIds,
          customSteps: selection.customSteps,
          stale:
            steps.length !== stepIds.size || documents.length !== docIds.size,
        },
      ] as const;
    }),
  );

  const changedAssets = new Map<string, Asset>();
  const changedSheets = new Map<string, ChecksheetInstance>();
  const newSheets: ChecksheetInstance[] = [];
  const assets = new Map(state.assets.map((asset) => [asset.id, asset]));
  const reject = (assetId: string, message: string, level?: Level) =>
    preview.blockers.push({ assetId, level, message });

  for (const assignment of command.assignments) {
    const asset = assets.get(assignment.assetId);
    if (!asset) {
      reject(
        assignment.assetId,
        "This asset is no longer available in the project.",
      );
      continue;
    }
    const levels = new Set(asset.levels);
    for (const level of assignment.levels) {
      if (!state.config.levels.includes(level)) {
        reject(asset.id, `Enable ${level} in project setup first.`, level);
        continue;
      }
      const key = pair(asset.id, level);
      const task = tasksByPair.get(key);
      const { sheet, lockedReason } = existingChecklist(
        sheetsByPair.get(key) ?? [],
        task,
      );
      const selection = selections.get(level);
      if (selection?.stale) {
        reject(
          asset.id,
          "The available checklist items changed. Review the current options.",
          level,
        );
        continue;
      }

      const additions: ChecksheetRequirement[] = [];
      if (selection) {
        const applicable = documentsForTag(
          state.config.documentRequirements,
          level,
          asset.phase,
        ).filter((doc) => selection.docIds.has(doc.id));
        preview.inapplicableDocuments +=
          selection.documents.length - applicable.length;
        const existing = new Map(
          (sheet?.requirements ?? []).map((step) => [step.id, step]),
        );
        const add = (step: ChecksheetRequirement, custom = false) => {
          const previous = existing.get(step.id);
          if (previous) {
            if (custom && previous.requirement !== step.requirement)
              reject(
                asset.id,
                "A custom item uses an existing checklist ID. Add it as a new item.",
                level,
              );
            else preview.existingItems++;
          } else {
            existing.set(step.id, step);
            additions.push(step);
          }
        };
        for (const step of selection.steps) add(step);
        for (const doc of applicable) {
          const id = tagWorkDocumentStepId(doc.id);
          if (dedicatedDocuments.get(key)?.has(id)) preview.existingItems++;
          else
            add({
              id,
              requirement: doc.title,
              required: doc.required,
              evidenceRequired: true,
            });
        }
        for (const step of selection.customSteps)
          add(
            {
              id: step.id,
              requirement: step.title,
              required: true,
              customTagAddon: true,
            },
            true,
          );
      }

      if (additions.length && selection) {
        if (lockedReason) {
          reject(asset.id, lockedReason, level);
          continue;
        }
        if (
          (sheet?.requirements.length ?? 0) + additions.length >
          MAX_SHEET_ITEMS
        ) {
          reject(
            asset.id,
            `A checklist can contain up to ${MAX_SHEET_ITEMS} items.`,
            level,
          );
          continue;
        }
        if (sheet) {
          changedSheets.set(sheet.id, {
            ...sheet,
            configuredForTag: true,
            requirements: [...sheet.requirements, ...additions],
          });
        } else {
          if (
            checksheets.sheets.length + newSheets.length >=
            MAX_PROJECT_SHEETS
          ) {
            reject(
              asset.id,
              "This project has reached its checksheet limit.",
              level,
            );
            continue;
          }
          newSheets.push({
            id: ctx.newId(),
            assetId: asset.id,
            level,
            templateId: selection.id,
            templateName: `${level} tag requirements`,
            templateRevision: selection.revision,
            configuredForTag: true,
            requirements: additions,
            responses: [],
            signatures: [],
            createdBy: ctx.actor.id,
            createdAt: ctx.now,
          });
          preview.addedChecklists++;
        }
        if (task) checkedTasks.set(task.id, task.version);
        preview.addedItems += additions.length;
        changes.push(
          `${asset.id} / ${level}: ${additions.length} checklist items added`,
        );
      }

      if (!levels.has(level)) {
        levels.add(level);
        preview.addedLevels++;
        changes.push(`${asset.id}: ${level} added to required tags`);
      }
      if (task) preview.existingTasks++;
      else {
        tasks.push(
          makeTagTask(
            asset,
            level,
            ctx.project,
            ctx.actor.id,
            ctx.reason,
            ctx.now,
            ctx.newId(),
          ),
        );
        preview.createdTasks++;
        changes.push(`${asset.id} / ${level}: tag task created`);
      }
    }
    if (asset.levels.length !== levels.size)
      changedAssets.set(asset.id, { ...asset, levels: [...levels] });
  }
  return {
    preview,
    tasks,
    checkedTasks: [...checkedTasks].map(([id, version]) => ({ id, version })),
    next: {
      ...state,
      assets: state.assets.map((asset) => changedAssets.get(asset.id) ?? asset),
      checksheets:
        changedSheets.size || newSheets.length
          ? {
              ...checksheets,
              sheets: [
                ...checksheets.sheets.map(
                  (sheet) => changedSheets.get(sheet.id) ?? sheet,
                ),
                ...newSheets,
              ],
            }
          : state.checksheets,
      version: state.version + 1,
      revisions: [
        ...state.revisions,
        {
          at: ctx.now,
          actor: ctx.actor.name,
          action: "edit" as const,
          scope: "checksheets" as const,
          reason: ctx.reason,
          changes,
        },
      ],
    },
  };
}
