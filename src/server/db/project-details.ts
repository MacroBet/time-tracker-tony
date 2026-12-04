import { sql } from "drizzle-orm";
import type { Commissioning } from "@/lib/commissioning";
import type {
  ProfileAudit,
  ProjectDetailsInput,
  StoredDetails,
} from "../project-details-input";
import { projectFinancialKeys } from "@/lib/project-details";

/** Read only the project profile. Recheck the live role and membership inside this snapshot. */
export function projectDetailsQuery(id: string, userId: string) {
  // Extract the small profile once from a project that may also hold a large archived programme.
  return sql`WITH selected AS MATERIALIZED (
    SELECT p.id,p.name,p.location,p.company_id AS "companyId",p.commissioning->'_projectDetails' AS profile,u.role
    FROM projects p JOIN project_memberships m ON m.project_id=p.id JOIN users u ON u.id=m.user_id
    WHERE p.id=${id} AND u.id=${userId} AND u.role<>'worker'
      AND (u.role='admin' OR u.modules IS NULL OR u.modules ?| ARRAY['dashboard','commissioning','reports'])
  ) SELECT id,name,location,"companyId",coalesce((profile->>'version')::integer,0) AS version,
    CASE WHEN role IN ('manager','admin') THEN coalesce(profile->'details','{}'::jsonb)
      ELSE coalesce(profile->'details','{}'::jsonb) - ARRAY[${sql.join(
        projectFinancialKeys.map((k) => sql`${k}::text`),
        sql`,`,
      )}] END AS details,
    role='admin' AS "canEdit",role IN ('manager','admin') AS "canReadFinancials" FROM selected`;
}

/** Version, membership, retry identity and the audit entry are checked with the row update. */
export function saveProjectDetailsQuery(
  id: string,
  userId: string,
  input: ProjectDetailsInput,
  next: StoredDetails,
  event: ProfileAudit,
  fallback: Commissioning,
) {
  const prior = sql`jsonb_array_elements(coalesce(commissioning->'_audit','[]'::jsonb)) entry`;
  const replay = sql`EXISTS(SELECT 1 FROM ${prior} WHERE entry->>'id'=${event.id} AND entry->>'requestHash'=${event.requestHash})`;
  return sql`UPDATE projects SET
    name=${input.section === "project" ? sql`CASE WHEN ${replay} THEN name ELSE ${input.values.name} END` : sql`name`},
    location=${input.section === "project" ? sql`CASE WHEN ${replay} THEN location ELSE ${input.values.location} END` : sql`location`},
    commissioning=CASE WHEN ${replay} THEN commissioning ELSE
      coalesce(commissioning,${JSON.stringify(fallback)}::jsonb) || jsonb_build_object(
        '_projectDetails',${JSON.stringify(next)}::jsonb,
        '_audit',coalesce(commissioning->'_audit','[]'::jsonb) || ${JSON.stringify([event])}::jsonb) END
    WHERE id=${id} AND EXISTS(SELECT 1 FROM users u JOIN project_memberships m ON u.id=m.user_id
      WHERE u.id=${userId} AND u.role='admin' AND m.project_id=projects.id)
      AND (${replay} OR (coalesce((commissioning#>>'{_projectDetails,version}')::integer,0)=${input.expectedVersion}
        ${input.section === "project" ? sql`AND name=${input.expectedName}` : sql``}
        AND NOT EXISTS(SELECT 1 FROM ${prior} WHERE entry->>'id'=${event.id})))
    RETURNING id,name,location,company_id AS "companyId",(commissioning#>>'{_projectDetails,version}')::integer AS version,
      commissioning#>'{_projectDetails,details}' AS details, true AS "canEdit", true AS "canReadFinancials"`;
}
