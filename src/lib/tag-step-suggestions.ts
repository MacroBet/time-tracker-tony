import { z } from "zod";
import { LEVELS } from "./commissioning";
import type { ChecksheetRequirement } from "./checksheets";

export const tagNotesSchema = z
  .object({
    kind: z.literal("tag-steps"),
    level: z.enum(LEVELS),
    sourceName: z.string().trim().min(1).max(120),
    notes: z
      .string()
      .min(3)
      .max(3000)
      .refine((value) => value.trim().length >= 3),
  })
  .strict();

export type TagNotes = z.infer<typeof tagNotesSchema>;
export type TagStepSuggestion = { excerpt: string; line: number };
export function tagStepSource(
  notes: string,
  excerpts: readonly string[],
): TagStepSuggestion[] {
  const lines = notes.split(/\r?\n/);
  const unique = [...new Set(excerpts.map((text) => text.trim()))];
  return unique.map((excerpt) => {
    if (excerpt.length < 3 || excerpt.length > 400)
      throw new Error(
        "Each step needs a source excerpt between 3 and 400 characters.",
      );
    const index = lines.findIndex((line) => line.includes(excerpt));
    if (index === -1)
      throw new Error(
        "A suggested step does not appear in the supplied source. Review the source lines manually.",
      );
    return { excerpt, line: index + 1 };
  });
}

export function makeTagDraftSteps(
  sourceName: string,
  suggestions: readonly TagStepSuggestion[],
): ChecksheetRequirement[] {
  return suggestions.map(({ excerpt, line }) => ({
    id: crypto.randomUUID(),
    requirement: excerpt,
    required: false,
    sourceRef: sourceName.trim() + " · line " + line,
    notes: excerpt,
  }));
}
