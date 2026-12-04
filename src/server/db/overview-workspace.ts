import { sql } from "drizzle-orm";
import type { User } from "../../lib/domain";
import { hasModule } from "../../lib/module-access";
import { canReadProjectDetails } from "../../lib/project-details";

export type OverviewSelection = {
  projectId?: string;
  recentProject?: string;
  resolveRecent?: boolean;
};

/** Read the membership directory and one project's records in a single PostgreSQL snapshot. */
export function overviewWorkspaceQuery(
  user: User,
  selection: OverviewSelection,
  detailed: boolean,
  includeMetrics: boolean,
) {
  const explicit = selection.projectId ?? null;
  const preferred = selection.recentProject ?? null;
  // Only the overview metric calculation and explicit detail views need the full managed register.
  // Light refreshes still resolve authoritative deadlines for linked tasks, including duplicate IDs.
  const register =
    detailed || includeMetrics
      ? sql`p.commissioning->'schedule'`
      : sql`CASE WHEN EXISTS (SELECT 1 FROM work WHERE cx->>'activityId' IS NOT NULL) THEN
          (SELECT jsonb_agg(jsonb_build_object('activityId', a.value->'activityId', 'finish', a.value->'finish') ORDER BY a.ordinality)
           FROM jsonb_array_elements(p.commissioning->'schedule') WITH ORDINALITY AS a(value,ordinality)
           WHERE a.value->>'activityId' IN (SELECT cx->>'activityId' FROM work))
        ELSE '[]'::jsonb END`;
  const state = detailed
    ? sql`p.commissioning - ARRAY['sourceProgramme','_audit','_projectDetails']::text[]`
    : sql`(p.commissioning - ARRAY['sourceProgramme','_audit','_projectDetails','schedule','workingSchedule','inventoryBatches','lessons','revisions']::text[]) ||
      jsonb_build_object('schedule',coalesce(${register},'[]'::jsonb),'revisions','[]'::jsonb)
      ${
        includeMetrics
          ? sql`|| CASE WHEN p.commissioning->'workingSchedule' IS NOT NULL THEN
        jsonb_build_object('workingSchedule', ((p.commissioning->'workingSchedule') - 'receipts') || '{"receipts":[]}'::jsonb)
        ELSE '{}'::jsonb END`
          : sql``
      }`;
  return sql`WITH directory AS MATERIALIZED (
      SELECT p.id,p.name,p.location,p.company_id AS "companyId"
      FROM project_memberships m JOIN projects p ON p.id=m.project_id
      WHERE m.user_id=${user.id}
    ), chosen AS MATERIALIZED (
      SELECT id FROM directory
      WHERE (${!selection.resolveRecent} OR (SELECT count(*) FROM directory)=1)
        AND (${explicit}::text IS NULL OR id=${explicit})
      ORDER BY CASE WHEN id=${preferred} THEN 0 ELSE 1 END,id LIMIT 1
    ), team AS MATERIALIZED (
      SELECT user_id AS "userId",project_id AS "projectId" FROM project_memberships
      WHERE project_id=(SELECT id FROM chosen) OR user_id=${user.id}
    ), people AS MATERIALIZED (
      SELECT id,name,email,role,company_id AS "companyId",modules FROM users
      WHERE id IN (SELECT "userId" FROM team) OR id=${user.id}
    ), work AS MATERIALIZED (
      SELECT id,title,description,project_id AS "projectId",company_id AS "companyId",
        assigned_to AS "assignedTo",created_by AS "createdBy",status,priority,cx,
        import_data AS "importData",discipline,location,source,external_id AS "externalId",
        due_date::text AS "dueDate",notes,completed_at::text AS "completedAt",
        created_at::text AS "createdAt",updated_at::text AS "updatedAt",version
      FROM tasks WHERE ${hasModule(user, "tasks")} AND project_id=(SELECT id FROM chosen)
    ), selected_state AS MATERIALIZED (
      -- pg_column_size reads the stored size without inflating the value. On large
      -- project records strip the archive once, before the schedule and overlay reads.
      -- Small managed registers retain their original TOAST reference without an extra JSON copy.
      SELECT p.id,${canReadProjectDetails(user) ? sql`(p.commissioning#>>'{_projectDetails,version}')::integer` : sql`NULL::integer`} AS "detailsVersion",
        CASE WHEN pg_column_size(p.commissioning) >= 1048576
        THEN p.commissioning - ARRAY['sourceProgramme','_audit','_projectDetails']::text[]
        ELSE p.commissioning END AS commissioning
      FROM projects p JOIN chosen c ON p.id=c.id
    ), active AS MATERIALIZED (
      SELECT p.id,p."detailsVersion",${state} AS commissioning,coalesce(jsonb_array_length(p.commissioning->'schedule'),0) AS managed
      FROM selected_state p
    ) SELECT (SELECT id FROM chosen) AS "projectId",coalesce((SELECT managed FROM active),0) AS managed,
       coalesce((SELECT json_agg(row_to_json(d)::jsonb || CASE WHEN a."detailsVersion" IS NOT NULL THEN
           jsonb_build_object('detailsVersion',a."detailsVersion") ELSE '{}'::jsonb END || CASE WHEN a.commissioning IS NOT NULL
           THEN jsonb_build_object('commissioning',a.commissioning) ELSE '{}'::jsonb END ORDER BY d.id)
           FROM directory d LEFT JOIN active a ON a.id=d.id),'[]'::json) AS projects,
       coalesce((SELECT json_agg(t) FROM team t),'[]'::json) AS memberships,
       coalesce((SELECT json_agg(p) FROM people p),'[]'::json) AS users,
       coalesce((SELECT json_agg(c) FROM (SELECT id,name,logo FROM companies
           WHERE id IN (SELECT "companyId" FROM people UNION SELECT "companyId" FROM work)) c),'[]'::json) AS companies,
       coalesce((SELECT json_agg(w) FROM work w),'[]'::json) AS tasks`;
}
