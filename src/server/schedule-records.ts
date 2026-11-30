import "server-only";
import { z } from "zod";
import { loadScheduleData } from "./project-progress";
import { json } from "./http";
import { requireCondition } from "./errors";
import { projectDate } from "@/lib/domain";
import {
  matchingScheduleActivities,
  scheduleAttention,
} from "@/lib/programme-source";
import {
  scheduleReadFilters,
  scheduleL3Counts,
  scheduleRegister,
} from "@/lib/schedule-register";
import { csvCell } from "@/lib/csv";
import { hasModule } from "@/lib/commissioning";
import { loadCopilotData } from "./repository";

export async function getScheduleRecords(request: Request, projectId: string) {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const query = scheduleReadFilters
    .extend({
      mode: z.enum(["summary", "records", "csv"]).default("records"),
      projection: z.enum(["working", "source"]).default("working"),
      page: z.coerce.number().int().nonnegative().default(0),
      version: z.coerce.number().int().nonnegative().optional(),
    })
    .parse(params);
  requireCondition(
    query.mode !== "csv" || query.version !== undefined,
    400,
    "Review the current Schedule revision before exporting.",
  );
  const { state, source, user } = await loadScheduleData(
    projectId,
    query.mode === "summary" ? "dashboard" : "reports",
    query.projection,
  );
  requireCondition(
    query.version === undefined || query.version === state.version,
    409,
    "Schedule changed. Refresh before exporting.",
  );
  requireCondition(
    query.projection !== "source" || source,
    404,
    "This project has no original P6 schedule.",
  );
  const index = scheduleRegister(state, source ?? undefined, query.projection);
  const matching = matchingScheduleActivities(index, query);
  const asOf = projectDate();
  const counted = query.mode === "summary" ? matching : index.activities;
  const completed = counted.filter(
    (row) => scheduleAttention(row, asOf) === "completed",
  ).length;
  const late = counted.filter(
    (row) => scheduleAttention(row, asOf) === "late",
  ).length;
  const areas = [
    ...new Set(index.activities.flatMap((row) => row.areas ?? [])),
  ].sort();
  const totals = {
    completed,
    late,
    areas,
    asOf,
    total: index.activities.length,
    matching: matching.length,
    l3: scheduleL3Counts(counted),
    version: state.version,
    hasOriginal: Boolean(source),
  };
  if (query.mode === "summary") return json(totals);
  const pageSize = 50;
  const page = Math.min(
    query.page,
    Math.max(0, Math.ceil(matching.length / pageSize) - 1),
  );
  const selected =
    query.mode === "csv"
      ? matching
      : matching.slice(page * pageSize, (page + 1) * pageSize);
  const managedByCode = new Map(
    state.schedule.map((row) => [row.activityId, row]),
  );
  const tasks = hasModule(user, "tasks")
    ? (await loadCopilotData(user, projectId)).tasks
    : null;
  const counts = new Map<string, number>();
  for (const task of tasks ?? []) {
    if (task.projectId !== projectId || !task.cx?.activityId) continue;
    const id = index.resolveReference(task.cx.activityId);
    if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  const rows = selected.map((row) => {
    const detail = index.byId.get(row.internalId)!;
    const managed =
      row.registerActivity || !detail.sourceLine
        ? managedByCode.get(row.activityId)
        : undefined;
    const id = row.registerActivity
      ? "managed:" + row.activityId
      : "source:" + index.summary.sha256 + ":" + row.internalId;
    return {
      id,
      internalId: row.internalId,
      activityId: row.activityId,
      name: row.name,
      start: row.start,
      finish: row.finish,
      l3: row.l3SignedOff ?? "unknown",
      basis: row.registerActivity
        ? "Managed register"
        : detail.sourceLine
          ? "P6"
          : "Working addition",
      baselineStart:
        managed?.baselineStart ?? detail.fields.target_start_date?.slice(0, 10),
      baselineFinish:
        managed?.baselineFinish ?? detail.fields.target_end_date?.slice(0, 10),
      actualFinish:
        managed?.actualFinish ?? detail.fields.act_end_date?.slice(0, 10),
      percent:
        managed?.progress ??
        (detail.fields.phys_complete_pct?.trim() &&
        Number.isFinite(Number(detail.fields.phys_complete_pct))
          ? Number(detail.fields.phys_complete_pct)
          : undefined),
      areas: row.areas ?? [],
      phase: managed?.worksheet?.phase,
      mop: managed?.worksheet?.mop,
      script: managed?.worksheet?.script,
      soo: managed?.worksheet?.soo,
      tasks: tasks ? (counts.get(row.internalId) ?? 0) : null,
      href: hasModule(user, "commissioning")
        ? "/schedule?" +
          new URLSearchParams({
            projectId,
            ...(source
              ? { activity: row.internalId, projection: query.projection }
              : { activityId: row.activityId }),
          })
        : null,
    };
  });
  if (query.mode === "csv") {
    const headers = [
      "Activity ID",
      "Activity",
      "Identity",
      "Source",
      "Current start",
      "Current finish",
      "Baseline start",
      "Baseline finish",
      "Actual finish",
      "Reported progress %",
      "Assets L3 signed off",
      "Area",
      "Phase",
      "MOP",
      "L4 Script",
      "SOO",
      "Linked tasks",
      "Schedule ID",
    ];
    const lines = rows.map((row) => [
      row.activityId,
      row.name,
      row.id,
      row.basis,
      row.start,
      row.finish,
      row.baselineStart,
      row.baselineFinish,
      row.actualFinish,
      row.percent,
      row.l3,
      row.areas.join(", "),
      row.phase,
      row.mop,
      row.script,
      row.soo,
      row.tasks,
      state.programmeId,
    ]);
    return new Response(
      "\uFEFF" +
        [headers, ...lines]
          .map((line) => line.map(csvCell).join(","))
          .join("\r\n"),
      {
        headers: {
          "content-type": "text/csv; charset=utf-8",
          "content-disposition":
            'attachment; filename="fieldtrack-schedule-records.csv"',
          "cache-control": "private, no-store",
          "X-Report-Total": String(matching.length),
        },
      },
    );
  }
  return json({ ...totals, rows, page, pageSize });
}
