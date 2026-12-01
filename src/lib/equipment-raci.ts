import { z } from "zod";
import { LEVELS, hasModule, type Level } from "./commissioning";
import {
  requirements,
  type ChecksheetRequirement,
} from "./checksheet-requirement";
import type {
  ChecksheetContext,
  ChecksheetInstance,
  ProjectChecksheetState,
} from "./checksheets";
import { sameSteps } from "./tag-requirements";

const id = z.string().trim().min(1).max(150);
const revision = z.number().int().positive();
const equipmentTag = z
  .object({
    level: z.enum(LEVELS),
    steps: requirements,
    approverId: id.optional(),
  })
  .strict();
const tags = z
  .array(equipmentTag)
  .min(1)
  .max(LEVELS.length)
  .refine(
    (rows) => new Set(rows.map((row) => row.level)).size === rows.length,
    "Choose each tag level once.",
  );
export const equipmentRaciDraftSchema = z
  .object({ equipmentType: id, tags })
  .strict();
export type EquipmentRaciDraft = z.infer<typeof equipmentRaciDraftSchema>;
export const equipmentRaciProfileSchema = equipmentRaciDraftSchema
  .extend({
    id,
    revision,
    publishedAt: z.iso.datetime().optional(),
    publishedBy: id.optional(),
  })
  .strict();
export type EquipmentRaciProfile = z.infer<typeof equipmentRaciProfileSchema>;
const publishedSource = z.object({ profileId: id, revision }).strict();
export const raciAssignmentSchema = z
  .object({
    mode: z.enum(["standard", "custom"]),
    equipmentType: id,
    profile: publishedSource.optional(),
    approverId: id.optional(),
  })
  .strict();

const publish = z
  .object({
    kind: z.literal("publish-equipment-raci"),
    profileId: id,
    expectedRevision: z.number().int().nonnegative(),
    draft: equipmentRaciDraftSchema,
  })
  .strict();
const apply = z
  .object({
    kind: z.literal("apply-equipment-raci"),
    assetId: id,
    plan: z.discriminatedUnion("mode", [
      z
        .object({ mode: z.literal("standard"), profile: publishedSource })
        .strict(),
      z
        .object({
          mode: z.literal("custom"),
          profile: publishedSource.optional(),
          draft: equipmentRaciDraftSchema,
        })
        .strict(),
    ]),
  })
  .strict();
export const raciCommands = [publish, apply] as const;

export function raciParticipant(sheet: ChecksheetInstance, personId: string) {
  return (
    !!sheet.raciAssignment &&
    (sheet.raciAssignment.approverId === personId ||
      sheet.requirements.some(
        (step) => step.assigneeId === personId || step.verifierId === personId,
      ))
  );
}

/** Named review is scoped to the file actually submitted against this one step. */
export function routedRaciEvidence(
  sheet: ChecksheetInstance | undefined,
  personId: string,
  stepId: string,
) {
  if (!sheet?.raciAssignment) return;
  const step = sheet.requirements.find((s) => s.id === stepId);
  if (
    !step ||
    (step.verifierId !== personId &&
      sheet.raciAssignment.approverId !== personId)
  )
    return;
  return sheet.responses.find((r) => r.stepId === step.id)?.evidenceId;
}

/** A missing reviewer for an explicitly accountable role cannot waive review. */
export function raciApprovalReadiness(sheet: ChecksheetInstance) {
  const answers = new Map(sheet.responses.map((r) => [r.stepId, r]));
  const required = sheet.requirements.filter((step) => step.required);
  const completed = required.filter((step) => {
    const response = answers.get(step.id);
    return (
      !!step.assigneeId &&
      !!response?.answer.trim() &&
      response.updatedBy === step.assigneeId &&
      (response.result === "passed" || response.result === "not-applicable") &&
      (!(step.verificationRole || step.verifierId) ||
        (!!step.verifierId &&
          response.review?.decision === "accepted" &&
          response.review.by === step.verifierId))
    );
  }).length;
  return {
    completed,
    total: required.length,
    ready: required.length > 0 && required.length === completed,
  };
}

export function changedRecordedRaciStep(
  sheet: ChecksheetInstance,
  next: ChecksheetRequirement[],
) {
  const updated = new Map(next.map((step) => [step.id, step]));
  return sheet.requirements.some((step) => {
    if (
      !sheet.responses.some(
        (r) => r.stepId === step.id && (r.answer.trim() || r.review),
      )
    )
      return false;
    const candidate = updated.get(step.id);
    return !candidate || !sameSteps([step], [candidate]);
  });
}

function assertOk(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

export function applyRaciCommand(
  state: ProjectChecksheetState,
  command: z.infer<typeof publish> | z.infer<typeof apply>,
  ctx: ChecksheetContext,
) {
  assertOk(
    ctx.actor.role === "admin",
    "Only a project administrator can configure equipment RACI.",
  );
  const profiles = state.equipmentRaci ?? [];
  const changes: string[] = [];
  let requiredTags: { assetId: string; levels: Level[] } | undefined;
  const validateMembers = (draft: EquipmentRaciDraft) => {
    const members = new Set(
      ctx.users
        .filter((user) => hasModule(user, "commissioning"))
        .map((user) => user.id),
    );
    for (const tag of draft.tags) {
      assertOk(
        !tag.approverId || members.has(tag.approverId),
        "Choose a tag approver with commissioning access in this project.",
      );
      for (const step of tag.steps) {
        assertOk(
          [step.assigneeId, step.verifierId].every(
            (person) => !person || members.has(person),
          ),
          "Choose project members with commissioning access for the responsible person and reviewer.",
        );
        assertOk(
          !step.linkedActivityId ||
            ctx.activityIds?.includes(step.linkedActivityId),
          "Choose an available project schedule activity.",
        );
      }
    }
  };
  if (command.kind === "publish-equipment-raci") {
    const current = profiles.find((p) => p.id === command.profileId);
    assertOk(
      (current?.revision ?? 0) === command.expectedRevision,
      "The equipment standard changed. Reopen its current revision.",
    );
    assertOk(
      !profiles.some(
        (p) =>
          p.id !== command.profileId &&
          p.equipmentType.toLowerCase() ===
            command.draft.equipmentType.toLowerCase(),
      ),
      "An equipment standard with this name already exists.",
    );
    validateMembers(command.draft);
    const unchanged =
      current &&
      current.equipmentType === command.draft.equipmentType &&
      current.tags.length === command.draft.tags.length &&
      current.tags.every((tag, index) => {
        const proposed = command.draft.tags[index];
        return (
          tag.level === proposed.level &&
          tag.approverId === proposed.approverId &&
          sameSteps(tag.steps, proposed.steps)
        );
      });
    if (!unchanged) {
      if (current)
        state.equipmentRaciHistory = [
          ...(state.equipmentRaciHistory ?? []),
          current,
        ];
      const updated = {
        ...command.draft,
        id: command.profileId,
        revision: command.expectedRevision + 1,
        publishedAt: ctx.now,
        publishedBy: ctx.actor.id,
      };
      state.equipmentRaci = [
        ...profiles.filter((p) => p.id !== updated.id),
        updated,
      ];
      changes.push(
        `Equipment RACI published for ${updated.equipmentType}, revision ${updated.revision} with ${updated.tags.length} tag levels`,
      );
    }
  } else {
    const asset = ctx.assets.find((a) => a.id === command.assetId);
    assertOk(asset, "Equipment is unavailable in this project.");
    const { plan } = command;
    const profile = profiles.find((p) => p.id === plan.profile?.profileId);
    if (plan.profile)
      assertOk(
        profile?.revision === plan.profile.revision,
        "This equipment standard changed. Review the current revision.",
      );
    const draft = plan.mode === "standard" ? profile : plan.draft;
    assertOk(draft, "Choose a published equipment standard.");
    validateMembers(draft);
    const levels = new Set(asset.levels);
    for (const tag of draft.tags) {
      assertOk(
        !ctx.enabledLevels || ctx.enabledLevels.includes(tag.level),
        `Enable ${tag.level} in project setup before applying its RACI.`,
      );
      assertOk(
        tag.steps.some((step) => step.required),
        `Select at least one required step for ${tag.level}, or remove the level from this plan.`,
      );
      const assignment = {
        mode: plan.mode,
        equipmentType: draft.equipmentType,
        profile: plan.profile,
        approverId: tag.approverId,
      };
      const current = state.sheets.find(
        (s) =>
          s.assetId === asset.id && s.level === tag.level && s.raciAssignment,
      );
      const prior = current?.raciAssignment;
      const samePlan =
        prior &&
        prior.mode === assignment.mode &&
        prior.equipmentType === assignment.equipmentType &&
        prior.approverId === assignment.approverId &&
        prior.profile?.profileId === assignment.profile?.profileId &&
        prior.profile?.revision === assignment.profile?.revision &&
        sameSteps(current.requirements, tag.steps);
      if (!samePlan) {
        if (current) {
          assertOk(
            !current.raciApproval &&
              !current.signatures.some((s) => !s.invalidatedAt),
            `${tag.level} has a current approval or signature. Its assigned revision is protected.`,
          );
          assertOk(
            !changedRecordedRaciStep(current, tag.steps),
            `${tag.level} has recorded work. Keep answered steps and their routing unchanged.`,
          );
        }
        const sheet: ChecksheetInstance = {
          id: current?.id ?? crypto.randomUUID(),
          assetId: asset.id,
          level: tag.level,
          templateId: "equipment-raci:" + tag.level,
          templateName: `${tag.level} · ${draft.equipmentType}`,
          templateRevision:
            plan.mode === "standard"
              ? String(profile!.revision)
              : `custom-${(Number(current?.templateRevision.replace("custom-", "")) || 0) + 1}`,
          requirements: structuredClone(tag.steps),
          raciAssignment: assignment,
          responses:
            current?.responses.filter((r) =>
              tag.steps.some((s) => s.id === r.stepId),
            ) ?? [],
          signatures: current?.signatures ?? [],
          createdBy: current?.createdBy ?? ctx.actor.id,
          createdAt: current?.createdAt ?? ctx.now,
        };
        if (current) state.sheets[state.sheets.indexOf(current)] = sheet;
        else state.sheets.push(sheet);
        changes.push(
          `${asset.id} / ${tag.level}: ${plan.mode} equipment RACI assigned, ${sheet.templateName}, revision ${sheet.templateRevision}, ${tag.steps.length} steps`,
        );
      }
      levels.add(tag.level);
    }
    if (levels.size !== asset.levels.length) {
      requiredTags = { assetId: asset.id, levels: [...levels] };
      changes.push(
        `${asset.id}: required tags now include ${[...levels].join(", ")}`,
      );
    }
  }
  return { changes, requiredTags };
}
