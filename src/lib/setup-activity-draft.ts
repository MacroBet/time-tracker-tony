import { z } from "zod";
import {
  runCopilotTurn,
  type CopilotConfig,
  type CopilotFunctionTool,
  type CopilotTransport,
} from "./copilot-provider";

/** A suggested title and optional dates. Identity, progress and assignments remain under user control. */
const draftSchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    start: z.iso.date().nullable(),
    finish: z.iso.date().nullable(),
  })
  .strict()
  .refine(
    (row) => !row.start || !row.finish || row.start <= row.finish,
    "Finish precedes start",
  );
export type SetupActivityDraft = z.infer<typeof draftSchema>;
export const setupBriefSchema = z
  .object({ brief: z.string().trim().min(3).max(1800) })
  .strict();
const draftTool: CopilotFunctionTool = {
  type: "function",
  name: "draft_schedule_fields",
  description:
    "Fill an editable form with a short activity title and only explicitly supplied, unambiguous dates. This is a wording aid before schedule preview. No asset, deadline, start, role, or assignment is required. Null means an unknown date. A deadline is a finish date. Use the tool once when the activity itself is clear, otherwise ask one brief clarification.",
  strict: true,
  parameters: {
    type: "object",
    properties: {
      name: { type: "string" },
      start: { type: ["string", "null"] },
      finish: { type: ["string", "null"] },
    },
    required: ["name", "start", "finish"],
    additionalProperties: false,
  },
};

function dateInBrief(date: string | null, brief: string) {
  if (!date) return null;
  const normalize = (text: string) =>
    " " +
    text
      .toLowerCase()
      .replace(/(\d)(?:st|nd|rd|th)\b/g, "$1")
      .replace(/[^\p{L}\d]+/gu, " ")
      .trim() +
    " ";
  const text = normalize(brief);
  if (text.includes(normalize(date))) return date;
  const value = new Date(date + "T12:00:00Z");
  for (const locale of ["en-GB", "en-US", "it-IT"]) {
    for (const month of ["long", "short"] as const) {
      const written = value.toLocaleDateString(locale, {
        timeZone: "UTC",
        year: "numeric",
        day: "numeric",
        month,
      });
      if (text.includes(normalize(written))) return date;
    }
  }
  return null;
}

export async function suggestSetupActivity(
  brief: string,
  project: { id: string; name: string },
  config: CopilotConfig,
  signal?: AbortSignal,
  transport?: CopilotTransport,
) {
  const input = setupBriefSchema.parse({ brief });
  let draft: SetupActivityDraft | null = null;
  const response = await runCopilotTurn(
    {
      projectName: project.name,
      message:
        "Help fill the first Schedule activity form. Use draft_schedule_fields for a title and explicitly dated fields in my notes. Leave ambiguous dates blank. No asset lookup or save is needed. My notes: " +
        input.brief,
      history: [],
      signal,
      tools: [draftTool],
      executeTool: async (_name, args) => {
        const fields = draftSchema.parse(args);
        draft = {
          name: fields.name,
          start: dateInBrief(fields.start, input.brief),
          finish: dateInBrief(fields.finish, input.brief),
        };
        return { prepared: true };
      },
    },
    { ...config, projectId: project.id },
    transport,
  );
  return {
    draft: draft as SetupActivityDraft | null,
    clarification: draft ? null : response.text,
  };
}
