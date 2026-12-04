import { sql, type SQL } from "drizzle-orm";
import { hasModule } from "../../lib/commissioning";
import type { User } from "../../lib/domain";
import { canReadProjectDetails } from "../../lib/project-details";

/** Keep the public row shape and empty collections identical to individual SELECTs. */
function rows(select: SQL) {
  return sql`(SELECT coalesce(json_agg(r), '[]'::json) FROM (${select}) r)`;
}

/** One PostgreSQL snapshot for the workspace. Keep evidence bodies, passwords,
 * archived programmes and audit history out of the database response.
 * Timestamps use the same text representation as Drizzle's timestamp string columns.
 */
export function workspaceBootstrapQuery(user: User) {
  const worker = user.role === "worker";
  return sql`WITH mine AS MATERIALIZED (
      SELECT project_id FROM project_memberships WHERE user_id = ${user.id}
    ), team AS MATERIALIZED (
      SELECT user_id AS "userId", project_id AS "projectId"
      FROM project_memberships
      WHERE project_id IN (SELECT project_id FROM mine)
        AND (${!worker} OR user_id = ${user.id})
    ), people AS MATERIALIZED (
      SELECT id, name, email, role, company_id AS "companyId", modules
      FROM users WHERE id IN (SELECT "userId" FROM team)
    ), work AS MATERIALIZED (
      SELECT id, title, description, project_id AS "projectId", company_id AS "companyId",
        assigned_to AS "assignedTo", created_by AS "createdBy", status, priority, cx,
        import_data AS "importData", discipline, location, source, external_id AS "externalId",
        due_date::text AS "dueDate", notes, completed_at::text AS "completedAt",
        created_at::text AS "createdAt", updated_at::text AS "updatedAt", version
      FROM tasks WHERE ${hasModule(user, "tasks")}
        AND project_id IN (SELECT project_id FROM mine)
        AND (${!worker} OR assigned_to = ${user.id})
    )
    SELECT
      ${rows(sql`SELECT id, name, location, company_id AS "companyId",
        ${canReadProjectDetails(user) ? sql`(commissioning#>>'{_projectDetails,version}')::integer AS "detailsVersion",` : sql``}
        commissioning - ARRAY['sourceProgramme', '_audit', '_projectDetails']::text[] AS commissioning
        FROM projects WHERE id IN (SELECT project_id FROM mine)`)} AS projects,
      ${rows(sql`SELECT * FROM team`)} AS memberships,
      ${rows(sql`SELECT * FROM people`)} AS users,
      ${rows(sql`SELECT id, name, logo FROM companies WHERE id IN (
        SELECT "companyId" FROM people UNION ALL SELECT "companyId" FROM work
        UNION ALL SELECT ${user.companyId}::text WHERE ${user.role === "admin"}
      )`)} AS companies,
      ${rows(sql`SELECT * FROM work`)} AS tasks,
      ${rows(sql`SELECT id, user_id AS "userId", project_id AS "projectId",
        start_time::text AS "startTime", end_time::text AS "endTime", check_in_method AS "checkInMethod",
        status, manual_hours AS "manualHours", notes, location, approved_by AS "approvedBy",
        approved_at::text AS "approvedAt", rejection_reason AS "rejectionReason", version
        FROM shifts WHERE ${hasModule(user, "time")} AND project_id IN (SELECT project_id FROM mine)
        AND (${!worker} OR user_id = ${user.id})`)} AS shifts,
      ${rows(sql`SELECT id, task_id AS "taskId", actor_id AS "actorId", actor_name AS "actorName",
        action, note, created_at::text AS "createdAt" FROM task_activities WHERE task_id = ANY(ARRAY(SELECT id FROM work))`)} AS activities,
      ${rows(sql`SELECT id, task_id AS "taskId", uploaded_by AS "uploadedBy", name, content_type AS "contentType",
        size, created_at::text AS "createdAt" FROM attachments WHERE task_id = ANY(ARRAY(SELECT id FROM work))`)} AS attachments,
      ${rows(sql`SELECT id, user_id AS "userId", project_id AS "projectId", description, page,
        created_at::text AS "createdAt", has_screenshot AS "hasScreenshot" FROM feedback
        WHERE project_id IN (SELECT project_id FROM mine)
        AND (${user.role === "admin" || user.role === "manager"} OR user_id = ${user.id})`)} AS feedback`;
}
