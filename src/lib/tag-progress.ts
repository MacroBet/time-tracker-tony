import {
  tagRows,
  isTagApproved,
  TAG_REVIEWS,
  type TagReview,
  type Level,
} from "./commissioning";
import type { Project, Task } from "./domain";
import {
  matchesDeliveryFilters,
  type DeliveryFilters,
} from "./dashboard-delivery";

export const MISSING_TAG_VALUE = "__missing__";
export function matchesTagAttribute(
  value: string | undefined,
  filter?: string,
) {
  const identity = (text?: string) =>
    text?.trim().toLocaleLowerCase("en-GB") ?? "";
  return (
    !filter ||
    (filter === MISSING_TAG_VALUE
      ? !identity(value)
      : identity(value) === identity(filter))
  );
}

export type TagProgressRow = ReturnType<typeof tagRows>[number];
const approvedRow = (row: TagProgressRow) =>
  row.raci ? row.approved : isTagApproved(row.task);
export type TagProgressFilter = {
  vendor?: string;
  discipline?: string;
  assetLocation?: string;
  deliveryScope?: DeliveryFilters;
  supply?: "client";
  applicableOnly?: boolean;
  tagReview?: string;
  approval?: "approved";
};

export function isClientSupplied(asset: TagProgressRow["asset"]) {
  return "clientSupplied" in asset && asset.clientSupplied === true;
}

export function filterTagProgress(
  rows: TagProgressRow[],
  filter: TagProgressFilter,
) {
  return rows.filter(
    (row) =>
      matchesTagAttribute(row.asset.vendor, filter.vendor) &&
      matchesTagAttribute(row.asset.discipline, filter.discipline) &&
      (filter.assetLocation === undefined ||
        row.asset.location === filter.assetLocation) &&
      (!filter.deliveryScope ||
        matchesDeliveryFilters(row.asset, filter.deliveryScope)) &&
      (filter.supply !== "client" || isClientSupplied(row.asset)) &&
      (!filter.tagReview || row.review === filter.tagReview) &&
      (filter.approval !== "approved" || approvedRow(row)) &&
      (!filter.applicableOnly || row.applicable),
  );
}

export function summarizeTagProgress(rows: TagProgressRow[], level?: Level) {
  const applicable = rows.filter(
    (row) => row.applicable && (!level || row.level === level),
  );
  const approved = applicable.filter((row) => approvedRow(row)).length;
  const legacyApproved = applicable.filter(
    (row) => !row.raci && row.review === undefined && approvedRow(row),
  ).length;
  const reviews = Object.fromEntries(
    TAG_REVIEWS.map((review) => [
      review,
      applicable.filter((row) => row.review === review).length,
    ]),
  ) as Record<TagReview, number>;
  return {
    total: applicable.length,
    approved,
    legacyApproved,
    reviews,
    percent: applicable.length
      ? Math.round((100 * approved) / applicable.length)
      : null,
    complete: applicable.length > 0 && approved === applicable.length,
  };
}

export function tagProgressGroups(
  project: Project,
  tasks: Task[],
  groupBy: "equipmentType" | "location",
  filter: TagProgressFilter = {},
) {
  const rows = filterTagProgress(tagRows(project, tasks), filter);
  const groups = new Map<string, TagProgressRow[]>();
  for (const row of rows) {
    const key = row.asset[groupBy];
    const group = groups.get(key) ?? [];
    group.push(row);
    groups.set(key, group);
  }
  return {
    rows,
    groups: [...groups.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, records]) => ({ key, rows: records })),
  };
}
