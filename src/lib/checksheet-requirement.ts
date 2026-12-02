import { z } from "zod";
const id = z.string().trim().min(1).max(150);
const processRole = z.string().trim().min(1).max(80);
export const checksheetRequirementSchema = z
  .object({
    id,
    item: z.string().max(100).optional(),
    requirement: z
      .string()
      .min(1)
      .max(20000)
      .refine((v) => !!v.trim(), "Requirement is empty"),
    equipment: z.string().max(500).optional(),
    discipline: z.string().max(500).optional(),
    notes: z.string().max(30000).optional(),
    sourceRef: z.string().max(300).optional(),
    responsibleRole: processRole.optional(),
    verificationRole: processRole.optional(),
    consultedRole: processRole.optional(),
    informedRole: processRole.optional(),
    sourceResponsibility: z.string().trim().min(1).max(2000).optional(),
    evidenceRequired: z.boolean().optional(),
    customTagAddon: z.literal(true).optional(),
    assigneeId: id.optional(),
    verifierId: id.optional(),
    linkedActivityId: id.optional(),
    required: z.boolean().default(true),
  })
  .strict();
export const requirements = z
  .array(checksheetRequirementSchema)
  .min(1)
  .max(500)
  .refine(
    (rows) => new Set(rows.map((r) => r.id)).size === rows.length,
    "Duplicate requirement IDs",
  );
export type ChecksheetRequirement = z.infer<typeof checksheetRequirementSchema>;
