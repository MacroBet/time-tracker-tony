import { z } from "zod";
import type { Asset } from "./commissioning";

export const BIM_STATUSES = [
  "notStarted",
  "inReview",
  "rejected",
  "approved",
] as const;
export type BimStatus = (typeof BIM_STATUSES)[number];
export const bimStatusLabels: Record<BimStatus, string> = {
  notStarted: "Not started",
  inReview: "In review",
  rejected: "Rejected",
  approved: "Approved",
};
const label = z.string().trim().min(1).max(150);
const groupFields = {
  type: z.enum(["Core", "Non-core"]),
  group: label,
  classification: label,
};
const count = z.number().int().min(0).max(10_000_000);
const rowSchema = z
  .object({
    ...groupFields,
    total: count,
    notStarted: count,
    inReview: count,
    rejected: count,
    approved: count,
  })
  .strict()
  .refine(
    (row) => classifiedCount(row) <= row.total,
    "Status counts exceed the attribute total",
  );
export type BimGroup = z.infer<typeof rowSchema>;
export const bimSnapshotSchema = z
  .object({
    asOf: z.iso.date(),
    source: z.string().trim().min(1).max(255),
    rows: z
      .array(rowSchema)
      .min(1)
      .max(5000)
      .refine(
        (rows) =>
          new Set(
            rows.map((r) =>
              JSON.stringify([
                r.type,
                r.group.toLowerCase(),
                r.classification.toLowerCase(),
              ]),
            ),
          ).size === rows.length,
        "The report contains duplicate groups for the same type and classification",
      ),
  })
  .strict();
const attributeSchema = z
  .object({
    ...groupFields,
    id: z.uuid(),
    assetId: label,
    name: label,
    status: z.enum(BIM_STATUSES),
  })
  .strict();
export type BimSnapshot = z.infer<typeof bimSnapshotSchema>;
export type BimAttribute = z.infer<typeof attributeSchema>;
export interface BimProgress {
  snapshot?: BimSnapshot;
  attributes: BimAttribute[];
}
export const bimEditSchema = z.discriminatedUnion("kind", [
  z
    .object({ kind: z.literal("snapshot"), snapshot: bimSnapshotSchema })
    .strict(),
  z
    .object({ kind: z.literal("attribute"), attribute: attributeSchema })
    .strict(),
]);
export type BimEdit = z.infer<typeof bimEditSchema>;
function classifiedCount(row: Record<BimStatus, number>) {
  return row.notStarted + row.inReview + row.rejected + row.approved;
}
export function summarizeBim(groups: BimGroup[]) {
  const sums = {
    total: 0,
    notStarted: 0,
    inReview: 0,
    rejected: 0,
    approved: 0,
  };
  for (const row of groups) {
    sums.total += row.total;
    for (const key of BIM_STATUSES) sums[key] += row[key];
  }
  return { ...sums, unclassified: sums.total - classifiedCount(sums) };
}

export function changeBimProgress(
  current: BimProgress | undefined,
  edit: BimEdit,
  assets: Asset[],
) {
  const state = current ?? { attributes: [] };
  if (edit.kind === "snapshot") {
    const saved = state.snapshot;
    const changed =
      !saved ||
      saved.asOf !== edit.snapshot.asOf ||
      saved.source !== edit.snapshot.source ||
      saved.rows.length !== edit.snapshot.rows.length ||
      edit.snapshot.rows.some((row, i) =>
        (Object.keys(row) as (keyof BimGroup)[]).some(
          (key) => row[key] !== saved.rows[i][key],
        ),
      );
    return {
      state: { ...state, snapshot: edit.snapshot },
      changes: changed
        ? [
            `BIM progress report for ${edit.snapshot.asOf}: ${edit.snapshot.rows.length} groups, ${summarizeBim(edit.snapshot.rows).total} attributes.`,
          ]
        : [],
    };
  }
  const attribute = edit.attribute;
  if (!assets.some((a) => a.id === attribute.assetId))
    throw Error("The selected asset is unavailable in this project.");
  const old = state.attributes.find((a) => a.id === attribute.id);
  if (old && old.assetId !== attribute.assetId)
    throw Error("An attribute cannot be moved between assets.");
  if (!old && state.attributes.length >= 10000)
    throw Error("This project already has 10,000 recorded BIM attributes.");
  if (
    state.attributes.some(
      (a) =>
        a.id !== attribute.id &&
        a.assetId === attribute.assetId &&
        a.type === attribute.type &&
        a.name.toLowerCase() === attribute.name.toLowerCase() &&
        a.classification.toLowerCase() ===
          attribute.classification.toLowerCase() &&
        a.group.toLowerCase() === attribute.group.toLowerCase(),
    )
  )
    throw Error(
      "This asset already has that attribute in the same classification.",
    );
  const changed =
    !old ||
    Object.keys(attribute).some(
      (k) =>
        attribute[k as keyof BimAttribute] !== old[k as keyof BimAttribute],
    );
  return {
    state: {
      ...state,
      attributes: old
        ? state.attributes.map((a) => (a.id === attribute.id ? attribute : a))
        : [...state.attributes, attribute],
    },
    changes: changed
      ? [
          `BIM attribute ${attribute.name} on ${attribute.assetId}: ${old ? bimStatusLabels[old.status] + " → " : ""}${bimStatusLabels[attribute.status]}.`,
        ]
      : [],
  };
}
