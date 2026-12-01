import { sql } from "drizzle-orm";

/** Read the schedule and its references at one MVCC snapshot. The membership PK and
 * the existing tasks(project_id,status) index cover the two scoped lookups. */
export function dashboardScheduleQuery(
  projectId: string,
  userId: string,
  includeAssetAreas: boolean,
  includeTaskReferences: boolean,
) {
  const areas = includeAssetAreas
    ? sql`(
    SELECT jsonb_agg(jsonb_strip_nulls(to_jsonb(a)))
    FROM jsonb_to_recordset(s.assets) AS a(id text, area text,
      "programmeActivityId" text, "deliveryActivityId" text, "levelActivities" jsonb, levels jsonb)
    WHERE (a.area IS NOT NULL AND btrim(a.area) <> '') OR a."levelActivities" <> '{}'::jsonb
  )`
    : sql`NULL`;
  const tasks = includeTaskReferences
    ? sql`(
    SELECT jsonb_object_agg(ref, n) FROM (
      SELECT t.cx->>'activityId' AS ref, count(*)::int AS n FROM tasks t
      WHERE t.project_id = p.id AND t.cx->>'activityId' IS NOT NULL
      GROUP BY t.cx->>'activityId'
    ) counts
  )`
    : sql`NULL`;
  return sql`SELECT coalesce(s.version,0) AS version, s."sourceProgrammeContentHash",
      jsonb_strip_nulls(s."sourceProgrammeSummary") AS "sourceProgrammeSummary", s."programmeId",
      s.config->'levelMilestones' AS "levelMilestones",
      CASE WHEN s."workingSchedule" IS NOT NULL THEN jsonb_strip_nulls(s."workingSchedule" - 'receipts') || '{"receipts":[]}'::jsonb END AS "workingSchedule",
      coalesce(jsonb_strip_nulls(s.schedule), '[]'::jsonb) AS schedule, coalesce(${areas}, '[]'::jsonb) AS assets,
      ${tasks} AS "taskCounts"
    FROM projects p
    LEFT JOIN LATERAL jsonb_to_record(p.commissioning) AS s(
      version integer, "sourceProgrammeContentHash" text, "sourceProgrammeSummary" jsonb,
      "programmeId" text, "workingSchedule" jsonb, schedule jsonb, assets jsonb, config jsonb
    ) ON true
    WHERE p.id=${projectId} AND EXISTS (
      SELECT 1 FROM project_memberships m WHERE m.user_id=${userId} AND m.project_id=p.id
    )`;
}
