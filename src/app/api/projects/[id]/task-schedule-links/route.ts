import { api, json } from "@/server/http";
import { loadScheduleData } from "@/server/project-progress";
import { scheduleRegister } from "@/lib/schedule-register";
import { taskScheduleLinks } from "@/lib/task-schedule-links";
import { matchingScheduleActivities } from "@/lib/programme-source";
import { scheduleActivityIdentity } from "@/lib/schedule-search";
import { z } from "zod";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  return api(async () => {
    const params = new URL(request.url).searchParams;
    const { state, source } = await loadScheduleData(
      id,
      "tasks",
      "working",
      false,
    );
    const index = scheduleRegister(state, source);
    if (params.has("search")) {
      const { search, page } = z
        .object({
          search: z.string().max(200),
          page: z.coerce.number().int().nonnegative().default(0),
        })
        .parse(Object.fromEntries(params));
      const matches = matchingScheduleActivities(index, { q: search });
      const pageSize = 25;
      return json({
        total: matches.length,
        pageSize,
        rows: matches
          .slice(page * pageSize, (page + 1) * pageSize)
          .map((row) => ({
            identity: scheduleActivityIdentity(row, index.summary.sha256),
            activityId: row.activityId,
            name: row.name,
            internalId: row.internalId,
            basis: row.registerActivity
              ? "Managed"
              : index.byId.get(row.internalId)?.sourceLine
                ? "P6"
                : "Working addition",
          })),
      });
    }
    return json({
      version: state.version,
      ...taskScheduleLinks(
        index,
        Object.keys(state.taskCounts ?? {}),
        state.workingSchedule?.addedActivities,
      ),
    });
  })(request);
}
