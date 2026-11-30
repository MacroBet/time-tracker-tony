import { api } from "@/server/http";
import { getDashboardMetrics } from "@/server/schedule-records";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return api(() => getDashboardMetrics(id))(request);
}
