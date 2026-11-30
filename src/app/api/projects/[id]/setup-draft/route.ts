import { z } from "zod";
import { requireUser } from "@/server/auth";
import { loadCopilotProjectAccess } from "@/server/repository";
import { api, json, readJson } from "@/server/http";
import { requireCondition, HttpError } from "@/server/errors";
import {
  getCopilotRuntimeStatus,
  getCopilotConfig,
} from "@/server/copilot-config";
import { CopilotProviderError } from "@/lib/copilot-provider";
import {
  setupBriefSchema,
  suggestSetupActivity,
} from "@/lib/setup-activity-draft";
import { tagNotesSchema } from "@/lib/tag-step-suggestions";
import { suggestTagSteps } from "@/lib/tag-step-draft";

type Context = { params: Promise<{ id: string }> };
const draftRequest = z.union([setupBriefSchema, tagNotesSchema]);
async function authorized(id: string) {
  const user = await requireUser();
  requireCondition(
    user.role === "admin",
    403,
    "Only an administrator can prepare project setup drafts.",
  );
  return { user, project: await loadCopilotProjectAccess(user, id) };
}
export async function GET(request: Request, context: Context) {
  const { id } = await context.params;
  return api(async () => {
    await authorized(id);
    return json({ ready: (await getCopilotRuntimeStatus()).state === "ready" });
  })(request);
}
export async function POST(request: Request, context: Context) {
  const { id } = await context.params;
  return api(async (req) => {
    const { user, project } = await authorized(id);
    const input = draftRequest.parse(await readJson(req, 16_000));
    requireCondition(
      (await getCopilotRuntimeStatus()).state === "ready",
      503,
      "AI suggestions are unavailable. Continue manually.",
    );
    try {
      const config = getCopilotConfig();
      const result =
        "kind" in input
          ? await suggestTagSteps(input, project, config, req.signal)
          : await suggestSetupActivity(
              input.brief,
              project,
              config,
              req.signal,
            );
      const { user: current } = await authorized(id);
      requireCondition(
        current.id === user.id,
        403,
        "Your project access changed.",
      );
      return json(result);
    } catch (error) {
      if (error instanceof CopilotProviderError)
        throw new HttpError(
          503,
          "AI could not prepare a suggestion. Continue manually or try again.",
        );
      throw error;
    }
  })(request);
}
