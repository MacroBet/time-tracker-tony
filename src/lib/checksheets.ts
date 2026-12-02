import { summarizeChecksheet } from "./checksheet-summaries";
export { checksheetSummaries, linkedWorks } from "./checksheet-summaries";
import { z } from "zod";
import {
  requirements,
  type ChecksheetRequirement,
} from "./checksheet-requirement";
export {
  checksheetRequirementSchema,
  type ChecksheetRequirement,
} from "./checksheet-requirement";
import {
  applyRaciCommand,
  equipmentRaciProfileSchema,
  raciAssignmentSchema,
  raciCommands,
  raciParticipant,
  raciApprovalReadiness,
} from "./equipment-raci";
import {
  LEVELS,
  hasModule,
  type Asset,
  type DocumentRequirements,
  type Level,
} from "./commissioning";
import type { Attachment, Task, User } from "./domain";
import {
  publishedTagTemplate,
  sameSteps,
  suggestedProcessRoles,
  tagTemplateId,
} from "./tag-requirements";
import {
  buildTagDocumentIndex,
  canEditTagDocumentSheet,
  canReviewChecksheetStep,
  canWorkOnTagDocuments,
  isTagDocumentSheet,
  isTagDocumentStep,
  isTrackedTagDocumentStep,
  protectsTagDocumentHistory,
  tagDocumentChecklistId,
  tagDocumentResponseStatus,
  tagWorkDocumentStepId,
} from "./tag-document-progress";

const id = z.string().trim().min(1).max(150);
const level = z.enum(LEVELS);
const role = z.enum(["worker", "supervisor", "manager", "admin"]);
const timestamp = z.iso.datetime();
const processRole = z.string().trim().min(1).max(80);
const processRoles = z
  .array(processRole)
  .max(100)
  .refine(
    (names) =>
      new Set(names.map((name) => name.toLowerCase())).size === names.length,
    "Project role names must be unique.",
  );
const source = z
  .object({
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    document: z.string().min(1).max(500),
    sheet: z.string().min(1).max(200),
  })
  .strict();
const tagDraftSchema = z
  .object({
    level,
    baseRevision: z.string().nullish(),
    draftVersion: z.number().int().positive(),
    requirements,
  })
  .strict();
const milestonesSchema = z
  .object({
    plannedOn: z.iso.date().optional(),
    forecastOn: z.iso.date().optional(),
    issuedOn: z.iso.date().optional(),
    issuedTo: z.string().trim().max(150).optional(),
    achievedOn: z.iso.date().optional(),
    fittedOn: z.iso.date().optional(),
    comments: z.string().trim().max(2000).optional(),
  })
  .strict();
export const checksheetTemplateSchema = z
  .object({
    id,
    name: z.string().trim().min(1).max(300),
    revision: z.string().trim().min(1).max(100),
    tagLevel: level.optional(),
    source: source.optional(),
    requirements,
  })
  .strict();
export const signatorySlotSchema = z
  .object({
    id,
    label: z.string().trim().min(1).max(150),
    level: level.optional(),
    userIds: z.array(id).max(100),
    roles: z.array(role).max(4),
  })
  .strict()
  .refine(
    (s) => s.userIds.length + s.roles.length > 0,
    "Choose an existing user or role for each signatory",
  );
export const checksheetResponseSchema = z
  .object({
    stepId: id,
    answer: z.string().max(10000),
    result: z.enum(["passed", "failed", "not-applicable"]).optional(),
    evidenceId: id.optional(),
    review: z
      .object({
        decision: z.enum(["accepted", "returned"]),
        note: z.string().trim().max(1000),
        by: id,
        at: timestamp,
      })
      .strict()
      .optional(),
    updatedBy: id,
    updatedAt: timestamp,
  })
  .strict();
const signatureSchema = z
  .object({
    slotId: id,
    label: z.string().min(1).max(150),
    userId: id,
    userName: z.string().min(1).max(300),
    signedAt: timestamp,
    invalidatedAt: timestamp.optional(),
    invalidationReason: z.string().max(300).optional(),
  })
  .strict();
export const checksheetInstanceSchema = z
  .object({
    id,
    assetId: id,
    templateId: id,
    templateName: z.string().min(1).max(300),
    templateRevision: z.string().min(1).max(100),
    configuredForTag: z.literal(true).optional(),
    documentEvidence: z.literal(true).optional(),
    level: level.optional(),
    requirements,
    raciAssignment: raciAssignmentSchema.optional(),
    raciApproval: z
      .object({ by: id, name: z.string().min(1).max(300), at: timestamp })
      .strict()
      .optional(),
    responses: z.array(checksheetResponseSchema).max(500),
    signatures: z.array(signatureSchema).max(500),
    createdBy: id,
    createdAt: timestamp,
  })
  .strict();
export const worksToGoSchema = z
  .object({
    id,
    title: z.string().trim().min(1).max(500),
    notes: z.string().trim().max(10000).default(""),
    assetId: id.optional(),
    taskId: id.optional(),
    status: z.enum(["open", "done"]),
    createdBy: id,
    createdAt: timestamp,
    updatedBy: id,
    updatedAt: timestamp,
  })
  .strict();
export const projectChecksheetStateSchema = z
  .object({
    templates: z.array(checksheetTemplateSchema).max(100).default([]),
    sheets: z.array(checksheetInstanceSchema).max(10000).default([]),
    signatorySlots: z.array(signatorySlotSchema).max(50).default([]),
    worksToGo: z.array(worksToGoSchema).max(10000).default([]),
    processRoles: processRoles.optional(),
    equipmentRaci: z.array(equipmentRaciProfileSchema).max(200).optional(),
    equipmentRaciHistory: z
      .array(equipmentRaciProfileSchema)
      .max(2000)
      .optional(),
    tagDrafts: z.array(tagDraftSchema).max(level.options.length).optional(),
    tagRevisionHistory: z.array(checksheetTemplateSchema).max(1000).optional(),
    tagMilestones: z
      .array(
        z.object({ assetId: id, level, values: milestonesSchema }).strict(),
      )
      .max(10000)
      .optional(),
  })
  .strict()
  .refine(
    (s) =>
      [
        s.templates,
        s.sheets,
        s.signatorySlots,
        s.worksToGo,
        s.equipmentRaci ?? [],
      ].every((rows) => new Set(rows.map((r) => r.id)).size === rows.length),
    "Duplicate record IDs",
  );
export type ChecksheetTemplate = z.infer<typeof checksheetTemplateSchema>;
export type ChecksheetInstance = z.infer<typeof checksheetInstanceSchema>;
export type ChecksheetResponse = z.infer<typeof checksheetResponseSchema>;
export type SignatorySlot = z.infer<typeof signatorySlotSchema>;
export type WorksToGo = z.infer<typeof worksToGoSchema>;
export type ProjectChecksheetState = z.infer<
  typeof projectChecksheetStateSchema
> & {
  // Read projections only. The persistence schema intentionally rejects these fields.
  summaries?: ReturnType<typeof summarizeChecksheet>[];
  workLinks?: Pick<WorksToGo, "assetId" | "taskId" | "status">[];
};
export const checksheetCommandSchema = z.discriminatedUnion("kind", [
  ...raciCommands,
  z.object({ kind: z.literal("approve-raci-tag"), sheetId: id }).strict(),
  z
    .object({ kind: z.literal("set-process-roles"), roles: processRoles })
    .strict(),
  z
    .object({
      kind: z.literal("edit-tag-template"),
      action: z.enum(["save-draft", "publish"]),
      level,
      baseRevision: z.string().nullable(),
      expectedDraftVersion: z.number().int().nonnegative(),
      requirements,
    })
    .strict(),
  z
    .object({
      kind: z.literal("record-tag-milestones"),
      sheetId: id,
      values: milestonesSchema,
    })
    .strict(),
  z
    .object({
      kind: z.literal("save-templates"),
      templates: z.array(checksheetTemplateSchema).min(1).max(100),
    })
    .strict(),
  z
    .object({
      kind: z.literal("configure-signatories"),
      slots: z.array(signatorySlotSchema).max(50),
    })
    .strict(),
  z
    .object({
      kind: z.literal("associate"),
      id,
      assetId: id,
      templateId: id,
      level: level.optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("prepare-document-checklist"),
      id,
      assetId: id,
      level,
    })
    .strict(),
  z
    .object({
      kind: z.literal("save-response"),
      sheetId: id,
      stepId: id,
      answer: z.string().max(10000),
      result: z.enum(["passed", "failed", "not-applicable"]).optional(),
      evidenceId: id.optional(),
    })
    .strict(),
  z.object({ kind: z.literal("sign"), sheetId: id, slotId: id }).strict(),
  z
    .object({
      kind: z.literal("review-response"),
      sheetId: id,
      stepId: id,
      decision: z.enum(["accepted", "returned"]),
      note: z.string().trim().max(1000),
    })
    .strict(),
  z
    .object({
      kind: z.literal("add-work"),
      id,
      title: z.string().trim().min(1).max(500),
      notes: z.string().trim().max(10000).default(""),
      assetId: id.optional(),
      taskId: id.optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal("set-work-status"),
      id,
      status: z.enum(["open", "done"]),
    })
    .strict(),
]);
export type ChecksheetCommand = z.infer<typeof checksheetCommandSchema>;
export type ChecksheetContext = {
  actor: User;
  assets: Asset[];
  users: User[];
  tasks: Task[];
  attachments?: Attachment[];
  routedEvidenceId?: string;
  enabledLevels?: Level[];
  documentRequirements?: DocumentRequirements;
  activityIds?: string[];
  now: string;
};
export function emptyChecksheetState(): ProjectChecksheetState {
  return { templates: [], sheets: [], signatorySlots: [], worksToGo: [] };
}
const same = (a: unknown, b: unknown) =>
  JSON.stringify(a) === JSON.stringify(b);
function need(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}
export function canWorkOnAsset(actor: User, assetId: string, tasks: Task[]) {
  return (
    actor.role !== "worker" ||
    tasks.some((t) => t.assignedTo === actor.id && t.cx?.assetId === assetId)
  );
}
export function evidenceForStep(
  assetId: string,
  sheetLevel: SignatorySlot["level"],
  tasks: Task[],
  attachments: Attachment[],
) {
  const linkedTasks = new Set(
    tasks
      .filter(
        (t) =>
          t.cx?.assetId === assetId &&
          (!sheetLevel || !t.cx.level || t.cx.level === sheetLevel),
      )
      .map((t) => t.id),
  );
  return attachments.filter((file) => linkedTasks.has(file.taskId));
}
export function signatoryApplies(
  slot: SignatorySlot,
  sheet: Pick<ChecksheetInstance, "level">,
) {
  return !slot.level || slot.level === sheet.level;
}
export function canSignChecksheet(slot: SignatorySlot, actor: User) {
  return slot.userIds.includes(actor.id) || slot.roles.includes(actor.role);
}
export function checksheetProgress(sheet: ChecksheetInstance) {
  const answered = sheet.requirements.filter((r) =>
    sheet.responses.some((a) => a.stepId === r.id && !!a.answer.trim()),
  ).length;
  const required = sheet.requirements.filter((r) => r.required);
  return {
    answered,
    total: sheet.requirements.length,
    requiredAnswered: required.filter((r) =>
      sheet.responses.some((a) => a.stepId === r.id && !!a.answer.trim()),
    ).length,
    requiredTotal: required.length,
    activeSignatures: sheet.signatures.filter((s) => !s.invalidatedAt).length,
  };
}
function publicTagSteps(requirements: ChecksheetRequirement[]) {
  return requirements.map((step) => {
    const published = { ...step };
    delete published.notes;
    delete published.sourceRef;
    return published;
  });
}

export function scopeChecksheetState(
  state: ProjectChecksheetState | undefined,
  ctx: Pick<ChecksheetContext, "actor" | "assets" | "tasks">,
): ProjectChecksheetState {
  const s = state ?? emptyChecksheetState();
  if (ctx.actor.role === "admin") return s;
  const worker = ctx.actor.role === "worker";
  const assets = new Set(
    ctx.assets
      .filter((asset) => canWorkOnAsset(ctx.actor, asset.id, ctx.tasks))
      .map((asset) => asset.id),
  );
  const sheets = worker
    ? s.sheets.filter(
        (sheet) =>
          (assets.has(sheet.assetId) &&
            (!isTagDocumentSheet(sheet) ||
              canWorkOnTagDocuments(
                sheet.assetId,
                sheet.level,
                ctx.actor,
                ctx.tasks,
              ))) ||
          (hasModule(ctx.actor, "commissioning") &&
            raciParticipant(sheet, ctx.actor.id)),
      )
    : s.sheets;
  const works = worker
    ? s.worksToGo.filter(
        (work) =>
          work.createdBy === ctx.actor.id ||
          (work.assetId && assets.has(work.assetId)) ||
          (work.taskId &&
            ctx.tasks.some(
              (task) =>
                task.id === work.taskId && task.assignedTo === ctx.actor.id,
            )),
      )
    : s.worksToGo;
  if (!hasModule(ctx.actor, "commissioning")) {
    const projection = emptyChecksheetState();
    const showReports = hasModule(ctx.actor, "reports");
    const showDashboard = hasModule(ctx.actor, "dashboard");
    if (showReports || showDashboard || hasModule(ctx.actor, "tasks")) {
      projection.summaries = sheets.map(summarizeChecksheet);
      if (showReports || showDashboard) projection.worksToGo = works;
      else
        projection.workLinks = works.map(({ assetId, taskId, status }) => ({
          assetId,
          taskId,
          status,
        }));
    }
    return projection;
  }
  const templates = new Set(sheets.map((sheet) => sheet.templateId));
  return {
    templates: s.templates
      .filter(
        (template) =>
          !worker || (templates.has(template.id) && !template.tagLevel),
      )
      .map((template) =>
        template.tagLevel
          ? { ...template, requirements: publicTagSteps(template.requirements) }
          : template,
      ),
    sheets: sheets.map((sheet) =>
      sheet.raciAssignment ||
      (sheet.level && sheet.templateId === tagTemplateId(sheet.level))
        ? { ...sheet, requirements: publicTagSteps(sheet.requirements) }
        : sheet,
    ),
    processRoles: worker ? undefined : s.processRoles,
    tagMilestones: worker
      ? s.tagMilestones?.filter((record) => assets.has(record.assetId))
      : s.tagMilestones,
    signatorySlots: worker
      ? s.signatorySlots
          .filter((slot) =>
            sheets.some((sheet) => signatoryApplies(slot, sheet)),
          )
          .map((slot) => ({
            ...slot,
            userIds: slot.userIds.filter((id) => id === ctx.actor.id),
          }))
      : s.signatorySlots,
    worksToGo: works,
  };
}
export function applyChecksheetCommand(
  state: ProjectChecksheetState | undefined,
  raw: unknown,
  ctx: ChecksheetContext,
): {
  state: ProjectChecksheetState;
  changes: string[];
  requiredTags?: { assetId: string; levels: Level[] };
  sheetId?: string;
} {
  const command = checksheetCommandSchema.parse(raw);
  const before = state ?? emptyChecksheetState();
  const next = structuredClone(before);
  const changes: string[] = [];
  const manage = ctx.actor.role !== "worker";
  timestamp.parse(ctx.now);
  let requiredTags: { assetId: string; levels: Level[] } | undefined;
  let sheetId: string | undefined;
  const invalidate = (sheet: ChecksheetInstance, reason: string) => {
    if (sheet.raciApproval) {
      changes.push(
        `RACI approval by ${sheet.raciApproval.name} on ${sheet.raciApproval.at} withdrawn for ${sheet.id}: ${reason}`,
      );
      delete sheet.raciApproval;
    }
    sheet.signatures = sheet.signatures.map((sig) =>
      sig.invalidatedAt
        ? sig
        : { ...sig, invalidatedAt: ctx.now, invalidationReason: reason },
    );
  };
  const assetFor = (assetId: string) => {
    const asset = ctx.assets.find((a) => a.id === assetId);
    need(asset, "Asset not found in this project.");
    need(
      canWorkOnAsset(ctx.actor, assetId, ctx.tasks),
      "Only assigned asset work is available.",
    );
    return asset;
  };
  if (
    command.kind === "publish-equipment-raci" ||
    command.kind === "apply-equipment-raci"
  ) {
    const result = applyRaciCommand(next, command, ctx);
    changes.push(...result.changes);
    requiredTags = result.requiredTags;
  } else if (command.kind === "set-process-roles") {
    need(
      ctx.actor.role === "admin",
      "Only project administrators can edit process roles.",
    );
    const beforeRoles = next.processRoles ?? suggestedProcessRoles;
    if (!same(beforeRoles, command.roles)) {
      next.processRoles = command.roles;
      changes.push(
        `Project process roles changed from ${beforeRoles.join(", ")} to ${command.roles.join(", ")}`,
      );
    }
  } else if (command.kind === "edit-tag-template") {
    need(
      ctx.actor.role === "admin",
      "Only project administrators can publish or edit tag requirements.",
    );
    const current = publishedTagTemplate(next, command.level);
    const draft = next.tagDrafts?.find((item) => item.level === command.level);
    need(
      (current?.revision ?? null) === command.baseRevision &&
        (draft?.draftVersion ?? 0) === command.expectedDraftVersion,
      "The tag draft or published revision changed. Reopen the editor before saving.",
    );
    const roles = next.processRoles ?? suggestedProcessRoles;
    for (const step of command.requirements) {
      need(
        !isTagDocumentStep(step.id),
        "Use the project document catalog to configure tracked documents.",
      );
      need(
        [step.responsibleRole, step.verificationRole].every(
          (r) => !r || roles.includes(r),
        ),
        "Choose a current project role for every assigned step.",
      );
      need(
        [step.assigneeId, step.verifierId].every(
          (person) => !person || ctx.users.some((user) => user.id === person),
        ),
        "Choose an assignee and verifier who belong to the project.",
      );
      need(
        !step.linkedActivityId ||
          ctx.activityIds?.includes(step.linkedActivityId),
        "Choose an available project schedule activity.",
      );
    }
    const remaining = (next.tagDrafts ?? []).filter(
      (item) => item.level !== command.level,
    );
    if (command.action === "save-draft") {
      if (!draft || !sameSteps(draft.requirements, command.requirements)) {
        next.tagDrafts = [
          ...remaining,
          {
            level: command.level,
            baseRevision: command.baseRevision,
            draftVersion: command.expectedDraftVersion + 1,
            requirements: command.requirements,
          },
        ];
        changes.push(
          `${command.level} requirements draft saved with ${command.requirements.length} steps`,
        );
      }
    } else {
      need(
        !current || !sameSteps(current.requirements, command.requirements),
        "Change a requirement before publishing a new revision.",
      );
      const revision = String(Number(current?.revision ?? 0) + 1);
      if (current)
        next.tagRevisionHistory = [...(next.tagRevisionHistory ?? []), current];
      const template = {
        id: tagTemplateId(command.level),
        name: `${command.level} tag requirements`,
        revision,
        tagLevel: command.level,
        requirements: command.requirements,
      };
      next.templates = [
        ...next.templates.filter((t) => t.id !== template.id),
        template,
      ];
      next.tagDrafts = remaining;
      changes.push(
        `${command.level} tag requirements published, revision ${revision}, ${command.requirements.length} steps. Existing sheets retain their assigned revision.`,
      );
    }
  } else if (command.kind === "record-tag-milestones") {
    need(
      ctx.actor.role === "admin",
      "Only project administrators can record tag dates.",
    );
    const sheet = next.sheets.find((s) => s.id === command.sheetId);
    need(sheet?.level, "Choose a checksheet associated with a tag level.");
    assetFor(sheet.assetId);
    const records = next.tagMilestones ?? [];
    const old = records.find(
      (r) => r.assetId === sheet.assetId && r.level === sheet.level,
    );
    if (!same(old?.values ?? {}, command.values)) {
      next.tagMilestones = [
        ...records.filter((r) => r !== old),
        { assetId: sheet.assetId, level: sheet.level, values: command.values },
      ];
      changes.push(
        `Tag dates and delivery record updated for ${sheet.assetId} / ${sheet.level}: ${JSON.stringify(old?.values ?? {})} → ${JSON.stringify(command.values)}`,
      );
    }
  } else if (command.kind === "save-templates") {
    need(manage, "Only project management can edit requirement templates.");
    need(
      new Set(command.templates.map((t) => t.id)).size ===
        command.templates.length,
      "Duplicate template IDs.",
    );
    for (const template of command.templates) {
      need(
        !template.id.startsWith("equipment-raci:") &&
          !template.id.startsWith("fieldtrack-tag-requirements:") &&
          !template.id.startsWith("fieldtrack-tag-documents:") &&
          !template.tagLevel &&
          !template.requirements.some(
            (step) =>
              step.consultedRole ||
              step.informedRole ||
              step.sourceResponsibility ||
              step.assigneeId ||
              step.verifierId ||
              step.responsibleRole ||
              step.verificationRole ||
              step.evidenceRequired ||
              step.linkedActivityId,
          ),
        "Use the tag requirements editor to publish this template.",
      );
      const index = next.templates.findIndex((t) => t.id === template.id);
      if (index < 0) {
        next.templates.push(template);
        changes.push(`Requirement template added: ${template.name}`);
      } else if (!same(next.templates[index], template)) {
        next.templates[index] = template;
        changes.push(
          `Requirement template updated: ${template.name}; existing sheets retain their requirement snapshot`,
        );
      }
    }
  } else if (command.kind === "configure-signatories") {
    need(manage, "Only project management can configure signatories.");
    need(
      new Set(command.slots.map((s) => s.id)).size === command.slots.length,
      "Duplicate signatory slots.",
    );
    for (const slot of command.slots)
      for (const userId of slot.userIds)
        need(
          ctx.users.some((u) => u.id === userId),
          "Choose a signatory who belongs to this project.",
        );
    if (!same(before.signatorySlots, command.slots)) {
      next.signatorySlots = command.slots;
      next.sheets.forEach((sheet) => {
        sheet.signatures = sheet.signatures.map((sig) =>
          sig.invalidatedAt
            ? sig
            : {
                ...sig,
                invalidatedAt: ctx.now,
                invalidationReason: "Project signatories changed",
              },
        );
      });
      changes.push(
        "Project signatory configuration updated; previous signatures retained as invalidated",
      );
    }
  } else if (command.kind === "prepare-document-checklist") {
    const asset = assetFor(command.assetId);
    need(
      canWorkOnTagDocuments(asset.id, command.level, ctx.actor, ctx.tasks),
      "Only your assigned asset and tag work is available.",
    );
    const tracking = buildTagDocumentIndex(
      {
        assets: [asset],
        config: {
          levels: ctx.enabledLevels ?? asset.levels,
          documentRequirements: ctx.documentRequirements,
        },
        checksheets: next,
      },
      ctx.tasks,
    ).forTag(asset.id, command.level);
    need(tracking, "No project documents apply to this asset and tag level.");
    const templateId = tagDocumentChecklistId(command.level);
    const dedicated = next.sheets.find(
      (sheet) =>
        sheet.assetId === asset.id &&
        sheet.level === command.level &&
        isTagDocumentSheet(sheet),
    );
    const pending = tracking.documents.filter((doc) => !doc.sheetId);
    const activeDocs = new Map(
      tracking.documents.map((doc) => [tagWorkDocumentStepId(doc.id), doc]),
    );
    const additions: ChecksheetRequirement[] = pending.map((doc) => ({
      id: tagWorkDocumentStepId(doc.id),
      requirement: doc.title,
      required: doc.required,
      evidenceRequired: true,
    }));
    if (dedicated) {
      sheetId = dedicated.id;
      const current = dedicated.requirements.map((step) => {
        const doc = activeDocs.get(step.id);
        return doc
          ? { ...step, requirement: doc.title, required: doc.required }
          : step;
      });
      if (additions.length || !same(current, dedicated.requirements)) {
        need(
          !protectsTagDocumentHistory(dedicated),
          "This document checklist has a signed or routed history and cannot be changed.",
        );
        dedicated.requirements = [...current, ...additions];
        changes.push(
          `Document checklist updated for ${asset.id} / ${command.level}`,
        );
      }
    } else if (additions.length) {
      need(
        !next.sheets.some((sheet) => sheet.id === command.id),
        "Checksheet ID already exists.",
      );
      sheetId = command.id;
      next.sheets.push({
        id: sheetId,
        assetId: asset.id,
        level: command.level,
        templateId,
        templateName: `${command.level} document evidence`,
        templateRevision: "Project catalog",
        documentEvidence: true,
        requirements: additions,
        responses: [],
        signatures: [],
        createdBy: ctx.actor.id,
        createdAt: ctx.now,
      });
      changes.push(
        `Document checklist prepared for ${asset.id} / ${command.level}`,
      );
    } else {
      sheetId = tracking.documents.find(({ sheetId }) => sheetId)?.sheetId;
    }
  } else if (command.kind === "associate") {
    need(
      manage,
      "Only project management can associate templates with equipment.",
    );
    const asset = assetFor(command.assetId);
    const template = next.templates.find((t) => t.id === command.templateId);
    need(template, "Requirement template not found.");
    if (template.tagLevel)
      need(
        !next.sheets.some(
          (sheet) =>
            sheet.assetId === asset.id &&
            sheet.templateId === template.id &&
            sheet.level === template.tagLevel,
        ),
        "This equipment already has its assigned tag requirements revision.",
      );
    need(
      !template.tagLevel ||
        (command.level === template.tagLevel &&
          asset.levels.includes(template.tagLevel) &&
          (ctx.enabledLevels === undefined ||
            ctx.enabledLevels.includes(template.tagLevel))),
      "Enable the template's tag level in the project and choose equipment with that level.",
    );
    need(
      !next.sheets.some((s) => s.id === command.id),
      "Checksheet ID already exists.",
    );
    need(
      !next.sheets.some(
        (s) =>
          s.assetId === command.assetId &&
          s.templateId === template.id &&
          s.templateRevision === template.revision &&
          s.level === command.level,
      ),
      "This template revision is already associated with the equipment and level.",
    );
    next.sheets.push({
      id: command.id,
      assetId: command.assetId,
      templateId: template.id,
      templateName: template.name,
      templateRevision: template.revision,
      level: command.level,
      requirements: structuredClone(template.requirements),
      responses: [],
      signatures: [],
      createdBy: ctx.actor.id,
      createdAt: ctx.now,
    });
    changes.push(
      `Checksheet associated: ${template.name} → ${command.assetId}; answers and signatures empty`,
    );
  } else if (
    command.kind === "save-response" ||
    command.kind === "approve-raci-tag" ||
    command.kind === "sign" ||
    command.kind === "review-response"
  ) {
    const sheet = next.sheets.find((s) => s.id === command.sheetId);
    need(sheet, "Checksheet not found.");
    if (raciParticipant(sheet, ctx.actor.id))
      need(
        ctx.assets.some((a) => a.id === sheet.assetId),
        "Asset not found in this project.",
      );
    else assetFor(sheet.assetId);
    if (command.kind === "approve-raci-tag") {
      need(
        sheet.raciAssignment &&
          sheet.raciAssignment.approverId === ctx.actor.id,
        "Only the named tag approver can approve this tag.",
      );
      const ready = raciApprovalReadiness(sheet);
      need(
        ready.ready,
        "Record a pass or justified N/A and complete every required step review before approving the tag.",
      );
      if (!sheet.raciApproval) {
        sheet.raciApproval = {
          by: ctx.actor.id,
          name: ctx.actor.name,
          at: ctx.now,
        };
        changes.push(
          `RACI tag approved for ${sheet.assetId} / ${sheet.level} by ${ctx.actor.name}`,
        );
      }
    } else if (command.kind === "review-response") {
      const step = sheet.requirements.find((s) => s.id === command.stepId);
      need(
        step && canReviewChecksheetStep(sheet, step, ctx.actor),
        "Only the assigned verifier or an authorized document reviewer can review this step.",
      );
      const response = sheet.responses.find((r) => r.stepId === command.stepId);
      need(
        response && response.answer.trim(),
        "Record an answer before requesting a review.",
      );
      if (isTrackedTagDocumentStep(sheet, step)) {
        need(
          tagDocumentResponseStatus(response) !== "missing",
          "Submit an equipment document or justify N/A before reviewing.",
        );
        need(
          canEditTagDocumentSheet(sheet, ctx.tasks),
          "Open a document checklist to review evidence for this protected tag.",
        );
      }
      if (response.evidenceId)
        need(
          evidenceForStep(
            sheet.assetId,
            sheet.level,
            ctx.tasks,
            ctx.attachments ?? [],
          ).some((a) => a.id === response.evidenceId) ||
            (sheet.raciAssignment &&
              ctx.routedEvidenceId === response.evidenceId),
          "Access to the submitted evidence is required to review this step.",
        );
      need(
        command.decision !== "returned" || command.note,
        "Explain why the step needs correction.",
      );
      if (
        response.review?.decision !== command.decision ||
        response.review.note !== command.note
      ) {
        response.review = {
          decision: command.decision,
          note: command.note,
          by: ctx.actor.id,
          at: ctx.now,
        };
        invalidate(sheet, "Step review changed");
        changes.push(
          `Step review ${command.decision}: ${sheet.id} / ${step.id}${command.note ? " · " + command.note : ""}`,
        );
      }
    } else if (command.kind === "save-response") {
      const step = sheet.requirements.find((s) => s.id === command.stepId);
      need(step, "Requirement not found in this checksheet.");
      if (isTrackedTagDocumentStep(sheet, step)) {
        need(
          sheet.raciAssignment ||
            canWorkOnTagDocuments(
              sheet.assetId,
              sheet.level,
              ctx.actor,
              ctx.tasks,
            ),
          "Only your assigned asset and tag work is available.",
        );
        need(
          canEditTagDocumentSheet(sheet, ctx.tasks),
          "Open a document checklist to submit evidence for this protected tag.",
        );
        if (isTagDocumentSheet(sheet))
          need(
            !command.result || command.result === "not-applicable",
            "Use document review to approve evidence. Only N/A is recorded as a document result.",
          );
      }
      need(
        sheet.raciAssignment
          ? step.assigneeId === ctx.actor.id
          : ctx.actor.role !== "worker" ||
              !step.assigneeId ||
              step.assigneeId === ctx.actor.id,
        "This step is assigned to another project member.",
      );
      if (sheet.raciAssignment && command.answer.trim())
        need(
          !step.verificationRole || step.verifierId,
          "A named reviewer is required for this step. Ask an administrator to complete its routing.",
        );
      if (command.evidenceId)
        need(
          evidenceForStep(
            sheet.assetId,
            sheet.level,
            ctx.tasks,
            ctx.attachments ?? [],
          ).some((file) => file.id === command.evidenceId),
          "Choose accessible evidence from a task for this equipment and tag.",
        );
      need(
        !step.evidenceRequired ||
          !command.answer.trim() ||
          command.result === "not-applicable" ||
          !!command.evidenceId,
        "Attach evidence to the equipment task, then select it for this step.",
      );
      need(
        !command.result || !!command.answer.trim(),
        "Record an answer before choosing a result.",
      );
      const previous = sheet.responses.find((r) => r.stepId === command.stepId);
      if (
        !previous ||
        previous.answer !== command.answer ||
        previous.result !== command.result ||
        previous.evidenceId !== command.evidenceId
      ) {
        const response = {
          stepId: command.stepId,
          answer: command.answer,
          result: command.result,
          evidenceId: command.evidenceId,
          updatedBy: ctx.actor.id,
          updatedAt: ctx.now,
        };
        sheet.responses = [
          ...sheet.responses.filter((r) => r.stepId !== command.stepId),
          response,
        ];
        invalidate(sheet, "Checksheet answer changed");
        changes.push(
          `Checksheet answer saved: ${sheet.id} / ${command.stepId}`,
        );
        if (previous?.review)
          changes.push(
            `Previous step review invalidated after an answer or evidence change: ${sheet.id} / ${command.stepId}`,
          );
      }
    } else {
      need(
        !isTagDocumentSheet(sheet),
        "Document reviews are recorded separately from tag signatures.",
      );
      const slot = next.signatorySlots.find((s) => s.id === command.slotId);
      need(
        slot && signatoryApplies(slot, sheet),
        "Signatory slot is not configured for this checksheet level.",
      );
      need(
        canSignChecksheet(slot, ctx.actor),
        "You are not a configured signatory for this slot.",
      );
      need(
        !sheet.raciAssignment || sheet.raciApproval,
        "The named tag approver must approve the tag before adding a project signature.",
      );
      const progress = checksheetProgress(sheet);
      need(
        progress.requiredAnswered === progress.requiredTotal,
        "Answer every required requirement before signing.",
      );
      need(
        !sheet.signatures.some((s) => s.slotId === slot.id && !s.invalidatedAt),
        "This slot already has a current signature.",
      );
      sheet.signatures.push({
        slotId: slot.id,
        label: slot.label,
        userId: ctx.actor.id,
        userName: ctx.actor.name,
        signedAt: ctx.now,
      });
      changes.push(
        `Checksheet signed: ${sheet.id} / ${slot.label} by ${ctx.actor.name}`,
      );
    }
  } else if (command.kind === "add-work") {
    need(
      !next.worksToGo.some((w) => w.id === command.id),
      "Works-to-go ID already exists.",
    );
    if (command.assetId) assetFor(command.assetId);
    if (command.taskId) {
      const task = ctx.tasks.find((t) => t.id === command.taskId);
      need(task, "Task not found in this project.");
      need(
        manage || task.assignedTo === ctx.actor.id,
        "Only your assigned tasks are available.",
      );
      need(
        !command.assetId || task.cx?.assetId === command.assetId,
        "Selected task does not belong to this asset.",
      );
    }
    need(
      manage || command.assetId || command.taskId,
      "Choose your assigned equipment or task.",
    );
    const { kind: _kind, ...fields } = command;
    void _kind;
    next.worksToGo.push({
      ...fields,
      status: "open",
      createdBy: ctx.actor.id,
      createdAt: ctx.now,
      updatedBy: ctx.actor.id,
      updatedAt: ctx.now,
    });
    changes.push(`Works to go added: ${command.title}`);
  } else {
    const work = next.worksToGo.find((w) => w.id === command.id);
    need(work, "Works-to-go item not found.");
    need(
      manage ||
        work.createdBy === ctx.actor.id ||
        (work.assetId && canWorkOnAsset(ctx.actor, work.assetId, ctx.tasks)) ||
        (work.taskId &&
          ctx.tasks.some(
            (t) => t.id === work.taskId && t.assignedTo === ctx.actor.id,
          )),
      "Only your assigned work is available.",
    );
    if (work.status !== command.status) {
      work.status = command.status;
      work.updatedBy = ctx.actor.id;
      work.updatedAt = ctx.now;
      changes.push(
        `Works to go ${command.status === "done" ? "completed" : "reopened"}: ${work.title}`,
      );
    }
  }
  return {
    state: projectChecksheetStateSchema.parse(next),
    changes,
    requiredTags,
    sheetId,
  };
}
export function worksToGoSummary(state: ProjectChecksheetState | undefined) {
  const rows = state?.worksToGo ?? [];
  return {
    open: rows.filter((w) => w.status === "open").length,
    done: rows.filter((w) => w.status === "done").length,
    total: rows.length,
  };
}
