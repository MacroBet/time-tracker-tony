import { sql, type SQL } from "drizzle-orm";

const taskColumns = [
  "task_id",
  "task_code",
  "task_name",
  "proj_id",
  "status_code",
  "phys_complete_pct",
  "total_float_hr_cnt",
  "free_float_hr_cnt",
  "act_start_date",
  "restart_date",
  "early_start_date",
  "target_start_date",
  "act_end_date",
  "reend_date",
  "early_end_date",
  "target_end_date",
] as const;
const projectColumns = [
  "proj_id",
  "critical_path_type",
  "critical_drtn_hr_cnt",
  "last_recalc_date",
] as const;

/** Source columns are ordered by each XER export. Locate each header once,
 * then gather its cells without expanding every row into a table of cells. */
function projectTable(table: SQL, columns: readonly string[]) {
  const positions = columns.map(
    (name) =>
      sql`(max(f.ordinal) FILTER (WHERE f.name = ${name}) - 1)::int AS ${sql.identifier(name)}`,
  );
  const position = (name: string) => sql`p.${sql.identifier(name)}`;
  const names = columns.map(
    (name) =>
      sql`CASE WHEN ${position(name)} IS NOT NULL THEN ${name}::text END`,
  );
  // An absent header is omitted. A missing cell under a retained header stays
  // blank, so a legacy JSON null cannot shift subsequent values into other fields.
  const cells = columns.map(
    (name) =>
      sql`CASE WHEN ${position(name)} IS NOT NULL THEN coalesce(r.cells ->> ${position(name)}, '') END`,
  );
  return sql`(
    WITH sheet AS MATERIALIZED (
      SELECT * FROM jsonb_to_record(NULLIF(${table}, 'null'::jsonb)) AS t(fields jsonb, rows jsonb, lines jsonb)
    ), positions AS MATERIALIZED (
      SELECT ${sql.join(positions, sql`, `)} FROM sheet
      CROSS JOIN LATERAL jsonb_array_elements_text(NULLIF(sheet.fields, 'null'::jsonb)) WITH ORDINALITY AS f(name, ordinal)
    )
    SELECT json_build_object(
      'fields', array_remove(ARRAY[${sql.join(names, sql`, `)}], NULL),
      'lines', coalesce(NULLIF(sheet.lines, 'null'::jsonb), '[]'::jsonb),
      'rows', COALESCE((
        SELECT json_agg(array_remove(ARRAY[${sql.join(cells, sql`, `)}], NULL) ORDER BY r.ordinal)
        FROM jsonb_array_elements(NULLIF(sheet.rows, 'null'::jsonb)) WITH ORDINALITY AS r(cells, ordinal)
      ), '[]'::json)
    ) FROM sheet CROSS JOIN positions p
    WHERE ${sql.join(
      columns.map((name) => sql`${position(name)} IS NOT NULL`),
      sql` OR `,
    )}
  )`;
}

/** Overview uses saved dates, completion and criticality. Gantt and report
 * detail continue to read the full programme index and its relationships. */
export function dashboardSourceProjectionQuery(
  projectId: string,
  userId: string,
  version: number,
  contentHash: string | undefined,
) {
  return sql`WITH source AS MATERIALIZED (
    SELECT s."sourceProgramme"->'format' AS format, s."sourceProgramme"->'source' AS metadata,
      t."TASK" AS task, t."PROJECT" AS project
    FROM projects p
    CROSS JOIN LATERAL jsonb_to_record(p.commissioning) AS s(
      version integer, "sourceProgrammeContentHash" text, "sourceProgramme" jsonb
    )
    CROSS JOIN LATERAL jsonb_to_record(NULLIF(s."sourceProgramme"->'tables', 'null'::jsonb)) AS t("TASK" jsonb, "PROJECT" jsonb)
    WHERE p.id=${projectId} AND coalesce(s.version,0)=${version}
      AND coalesce(s."sourceProgrammeContentHash",'')=${contentHash ?? ""}
      AND (s."sourceProgramme" IS NOT NULL OR p.commissioning ? 'sourceProgramme')
      AND EXISTS (SELECT 1 FROM project_memberships m WHERE m.project_id=p.id AND m.user_id=${userId})
  )
  SELECT json_build_object('format', source.format, 'source', source.metadata, 'tables', (
    SELECT coalesce(json_object_agg(name, payload), '{}'::json)
    FROM (VALUES
      ('TASK', ${projectTable(sql`source.task`, taskColumns)}),
      ('PROJECT', ${projectTable(sql`source.project`, projectColumns)})
    ) AS projected(name, payload) WHERE payload IS NOT NULL
  )) AS source FROM source`;
}
