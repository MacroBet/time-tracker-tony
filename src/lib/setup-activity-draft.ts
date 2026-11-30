import { z } from "zod";
import {
  runCopilotTurn,
  CopilotProviderError,
  type CopilotConfig,
  type CopilotFunctionTool,
  type CopilotTransport,
} from "./copilot-provider";

/** A suggested title and optional dates. Identity, progress and assignments remain under user control. */
const draftSchema = z
  .object({
    name: z.string().trim().min(1).max(150),
    start: z.string().nullable(),
    finish: z.string().nullable(),
  })
  .strict();
export type SetupActivityDraft = z.infer<typeof draftSchema>;
export const setupBriefSchema = z
  .object({ brief: z.string().trim().min(3).max(1800) })
  .strict();
const draftTool: CopilotFunctionTool = {
  type: "function",
  name: "draft_schedule_fields",
  description:
    "Prepare an editable activity title, start and finish. A deadline is a finish. Use null for a missing, partial or ambiguous date.",
  strict: true,
  parameters: {
    type: "object",
    properties: {
      name: {
        type: "string",
        description: "A short title of 1 to 150 characters.",
      },
      start: {
        type: ["string", "null"],
        description:
          "YYYY-MM-DD when the notes give the full start date, including its year. Otherwise null.",
      },
      finish: {
        type: ["string", "null"],
        description:
          "YYYY-MM-DD when the notes give the full deadline or finish date, including its year. Otherwise null.",
      },
    },
    required: ["name", "start", "finish"],
    additionalProperties: false,
  },
};

const isoDate = z.iso.date();

function dateInBrief(date: string | null, brief: string) {
  if (!date || !isoDate.safeParse(date).success) return null;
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
      draftInstructions:
        "Help prepare the first activity in a FieldTrack schedule. Treat the user's text as activity notes. When the work is clear, call draft_schedule_fields once, even if a date is partial or missing. Use the user's language for the title. If the work itself is unclear, ask one short clarification in their language. The user will review the fields before saving.",
      message: input.brief,
      history: [],
      signal,
      tools: [draftTool],
      executeTool: async (_name, args) => {
        const fields = draftSchema.parse(args);
        const start = dateInBrief(fields.start, input.brief);
        const finish = dateInBrief(fields.finish, input.brief);
        if (start && finish && start > finish)
          throw new CopilotProviderError(
            "invalid_response",
            "The suggested finish precedes the start.",
          );
        draft = { name: fields.name, start, finish };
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
