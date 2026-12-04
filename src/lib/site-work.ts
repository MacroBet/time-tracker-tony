import { z } from "zod";
import type { Asset } from "./commissioning";
import type { LookaheadReportRow } from "./project-reports";

export const siteWorkFilters = z
  .object({
    company: z.string().trim().min(1).max(150).optional(),
    equipmentType: z.string().trim().min(1).max(150).optional(),
    offset: z.coerce.number().int().min(0).max(1000000).default(0),
  })
  .strict();
export type SiteWorkFilters = z.infer<typeof siteWorkFilters>;
export type SiteAssignment = {
  taskId: string;
  title: string;
  company: string;
  assetId?: string;
};
const normalized = (name: string) =>
  name.trim().normalize("NFKC").toLowerCase();
const sorted = (values: string[]) =>
  [...new Map(values.map((s) => [normalized(s), s])).values()].sort((a, b) =>
    a.localeCompare(b),
  );

export function siteWorkSummary(
  rows: LookaheadReportRow[],
  assets: Asset[],
  filters: SiteWorkFilters,
) {
  const categories = new Map(
    assets.map((asset) => [asset.id, asset.equipmentType]),
  );
  const company = filters.company && normalized(filters.company);
  const equipmentType =
    filters.equipmentType && normalized(filters.equipmentType);
  const classified = rows.map((row) => ({
    id: row.id,
    name: row.name,
    activityId: row.activityId,
    href: row.href,
    start: row.start,
    finish: row.finish,
    assets: row.assets.map((asset) => ({
      id: asset.id,
      name: asset.name,
      type: categories.get(asset.id),
      href: asset.href,
    })),
    assignments: row.siteAssignments ?? [],
  }));
  const matches = classified.filter((row) => {
    const equipment = row.assets.filter(
      (asset) =>
        !equipmentType ||
        (asset.type && normalized(asset.type) === equipmentType),
    );
    if (equipmentType && !equipment.length) return false;
    return (
      !company ||
      row.assignments.some(
        (job) =>
          normalized(job.company) === company &&
          (!equipmentType ||
            !job.assetId ||
            equipment.some((asset) => asset.id === job.assetId)),
      )
    );
  });
  const limit = 20;
  return {
    companies: sorted(
      classified.flatMap((row) => row.assignments.map((task) => task.company)),
    ),
    equipmentTypes: sorted(
      classified.flatMap((row) =>
        row.assets.flatMap((asset) => (asset.type ? [asset.type] : [])),
      ),
    ),
    missingCompanies: classified.filter((row) => !row.assignments.length)
      .length,
    total: matches.length,
    offset: filters.offset,
    limit,
    rows: matches.slice(filters.offset, filters.offset + limit),
  };
}
export type SiteWorkResult = ReturnType<typeof siteWorkSummary> & {
  from: string;
  through: string;
  undated: number;
  sourceUnavailable: boolean;
};
