import { api } from "@/server/http";
import { getSiteWorkReport } from "@/server/project-reports";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return api((req) => getSiteWorkReport(req, id))(request);
}
