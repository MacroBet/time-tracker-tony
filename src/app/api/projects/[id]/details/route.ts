import { requireCondition } from "@/server/errors";
import { requireUser } from "@/server/auth";
import { api, json, readJson } from "@/server/http";
import { projectDetailsInput } from "@/server/project-details-input";
import { readProjectDetails, updateProjectDetails } from "@/server/repository";

type Context = { params: Promise<{ id: string }> };
export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  return api(async () =>
    json(await readProjectDetails(id, await requireUser())),
  )(request);
}
export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  return api(async (req) => {
    const actor = await requireUser();
    requireCondition(
      actor.role === "admin",
      403,
      "Only project administrators can edit project details.",
    );
    const input = projectDetailsInput.parse(await readJson(req, 90000));
    return json(await updateProjectDetails(id, actor, input));
  })(request);
}
