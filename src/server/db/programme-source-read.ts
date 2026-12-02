import { sql } from "drizzle-orm";

/** Read the three metadata fields together so a compressed P6 archive is inflated only once. */
export function programmeSourceMetadataQuery(
  projectId: string,
  userId: string,
) {
  return sql`SELECT coalesce(s.version,0) AS version,
    s."sourceProgrammeContentHash" AS "contentHash",s."sourceProgrammeSummary" AS summary
    FROM projects p
    CROSS JOIN LATERAL jsonb_to_record(p.commissioning) AS s(
      version integer,"sourceProgrammeContentHash" text,"sourceProgrammeSummary" jsonb
    )
    WHERE p.id=${projectId}
    AND EXISTS (SELECT 1 FROM project_memberships m WHERE m.project_id=p.id AND m.user_id=${userId})`;
}

/** One record expansion reads the archive and revision together. Only the five
 * source tables used by the schedule cross the database transport.
 * A changed revision or revoked membership returns no row.
 */
export function programmeSourceProjectionQuery(
  projectId: string,
  userId: string,
  version: number,
  contentHash: string | undefined,
) {
  return sql`SELECT jsonb_build_object(
    'format',s."sourceProgramme"->'format','source',s."sourceProgramme"->'source',
    'tables',jsonb_strip_nulls(to_jsonb(t))
    ) AS source FROM projects p
    CROSS JOIN LATERAL jsonb_to_record(p.commissioning) AS s(
      version integer,"sourceProgrammeContentHash" text,"sourceProgramme" jsonb
    )
    CROSS JOIN LATERAL jsonb_to_record(NULLIF(s."sourceProgramme"->'tables','null'::jsonb)) AS t(
      "TASK" jsonb,"TASKPRED" jsonb,"PROJWBS" jsonb,"CALENDAR" jsonb,"PROJECT" jsonb
    )
    WHERE p.id=${projectId}
    AND coalesce(s.version,0)=${version}
    AND coalesce(s."sourceProgrammeContentHash",'')=${contentHash ?? ""}
    AND (s."sourceProgramme" IS NOT NULL OR p.commissioning ? 'sourceProgramme')
    AND EXISTS (SELECT 1 FROM project_memberships m WHERE m.project_id=p.id AND m.user_id=${userId})`;
}
