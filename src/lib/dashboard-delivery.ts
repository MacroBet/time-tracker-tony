import { checksheetSummaries } from "./checksheet-summaries";
import {
  commissioning,
  tagRows,
  type Asset,
  type Level,
} from "./commissioning";
import type { Project, Task } from "./domain";

export const deliveryDimensions = {
  phase: "Phase",
  area: "Area",
  discipline: "Discipline",
  equipmentType: "Equipment type",
  vendor: "Equipment supplier",
} as const;
export type DeliveryFilters = Partial<
  Record<keyof typeof deliveryDimensions, string>
>;
export const deliveryFilterKeys = Object.keys(
  deliveryDimensions,
) as (keyof DeliveryFilters)[];

export function matchesDeliveryFilters(asset: Asset, filters: DeliveryFilters) {
  return deliveryFilterKeys.every(
    (key) =>
      filters[key] === undefined || (asset[key]?.trim() ?? "") === filters[key],
  );
}
export const deliveryLabels = {
  required: "Required",
  unrecorded: "No record",
  notStarted: "Not started",
  underway: "In progress",
  approved: "Approved",
  passed: "Tests passed",
} as const;
export type DeliveryMetric = keyof typeof deliveryLabels;
export type DeliveryRecord = {
  asset: Asset;
  level: Level;
  state: "approved" | "underway" | "notStarted" | "unrecorded";
  approvalBasis?: "raci" | "review" | "legacy";
  passed: boolean;
  stepsPassed: number;
  stepsApplicable: number;
  sheetIds: string[];
  task?: Task;
};
type TestSheets = ReturnType<typeof checksheetSummaries>;

/** Every required asset/level pair contributes once. Test results are independent of tag approval. */
export function dashboardDelivery(
  project: Project,
  tasks: Task[],
  filters: DeliveryFilters = {},
) {
  const state = commissioning(project);
  const scopedAssets = state.assets.filter((asset) =>
    matchesDeliveryFilters(asset, filters),
  );
  const selected = new Set(scopedAssets.map((a) => a.id));
  const sheetsByTag = new Map<string, TestSheets>();
  const keyOf = (assetId: string, level: Level) => assetId + "\u0000" + level;
  for (const sheet of checksheetSummaries(state.checksheets)) {
    if (
      !sheet.level ||
      !selected.has(sheet.assetId) ||
      sheet.documents?.dedicated
    )
      continue;
    const key = keyOf(sheet.assetId, sheet.level);
    const sheets = sheetsByTag.get(key) ?? [];
    sheets.push(sheet);
    sheetsByTag.set(key, sheets);
  }
  const records: DeliveryRecord[] = [];
  const notApplicable: { asset: Asset; level: Level; task?: Task }[] = [];
  for (const row of tagRows(project, tasks)) {
    if (!selected.has(row.asset.id)) continue;
    if (!row.applicable) {
      notApplicable.push({
        asset: row.asset,
        level: row.level,
        task: row.task,
      });
      continue;
    }
    const sheets = sheetsByTag.get(keyOf(row.asset.id, row.level)) ?? [];
    const activeSheets = row.raci
      ? sheets.filter((s) => s.id === row.raci!.sheetId)
      : sheets;
    const applicable = activeSheets.reduce(
      (n, s) => n + s.required - s.notApplicable,
      0,
    );
    const passed = activeSheets.reduce((n, s) => n + s.passed, 0);
    const result = row.task?.cx?.result;
    const underway = row.raci
      ? row.raci.started
      : activeSheets.some((s) => s.answered > 0) ||
        Boolean(
          row.task &&
          (row.status !== "pending" ||
            row.task.cx?.tagReview ||
            (result && result !== "untested") ||
            (row.task.cx?.progress ?? 0) > 0),
        );
    records.push({
      asset: row.asset,
      level: row.level,
      task: row.task,
      approvalBasis: row.approved
        ? row.raci
          ? "raci"
          : row.review === "approved"
            ? "review"
            : "legacy"
        : undefined,
      state: row.approved
        ? "approved"
        : underway
          ? "underway"
          : row.task || row.raci || sheets.length
            ? "notStarted"
            : "unrecorded",
      passed:
        activeSheets.length || row.raci
          ? applicable > 0 && passed === applicable
          : result === "passed",
      stepsPassed: passed,
      stepsApplicable: applicable,
      sheetIds: row.raci ? [row.raci.sheetId] : sheets.map((s) => s.id),
    });
  }
  const counts = new Map(
    state.config.levels.map((level) => [
      level,
      {
        required: 0,
        unrecorded: 0,
        notStarted: 0,
        underway: 0,
        approved: 0,
        passed: 0,
      },
    ]),
  );
  for (const row of records) {
    const at = counts.get(row.level)!;
    at.required++;
    at[row.state]++;
    if (row.passed) at.passed++;
  }
  return {
    records,
    counts,
    notApplicable,
    scopedAssets,
    withoutLevels: scopedAssets.filter(
      (asset) =>
        !asset.levels.some((level) => state.config.levels.includes(level)),
    ),
  };
}

export function matchingDeliveryRecords(
  records: DeliveryRecord[],
  level: Level,
  metric: DeliveryMetric,
) {
  return records.filter(
    (row) =>
      row.level === level &&
      (metric === "required" ||
        (metric === "passed" ? row.passed : row.state === metric)),
  );
}
