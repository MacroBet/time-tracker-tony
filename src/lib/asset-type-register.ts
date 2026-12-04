import { filterAssetRegister } from "./asset-register";
import { commissioning, tagRows, taskKind, type Asset } from "./commissioning";
import type { ChecksheetInstance } from "./checksheets";
import { matchesCopilotAssetFilters } from "./copilot";
import { isClosed, type Attachment, type Project, type Task } from "./domain";

const order = new Intl.Collator("en-GB", {
  sensitivity: "base",
  numeric: true,
});

export function assetTypeKey(value?: string | null) {
  return value?.trim().normalize("NFKC").toLocaleLowerCase("en-GB") ?? "";
}

export type AssetStatusRecord = {
  asset: Asset;
  tags: ReturnType<typeof tagRows>;
  approved: number;
  applicable: number;
  issues: Task[];
  sheets: ChecksheetInstance[];
  files: (Attachment & { taskTitle: string })[];
};

/** All counts and links are built from the same authorized project projection. */
export function assetStatusRecords(
  project: Project,
  tasks: Task[],
  attachments: Attachment[],
) {
  const state = commissioning(project);
  const rows = new Map<string, AssetStatusRecord>();
  const byTask = new Map<string, { row: AssetStatusRecord; title: string }>();
  for (const asset of state.assets)
    rows.set(asset.id, {
      asset,
      tags: [],
      approved: 0,
      applicable: 0,
      issues: [],
      sheets: [],
      files: [],
    });
  for (const tag of tagRows(project, tasks)) {
    const row = rows.get(tag.asset.id)!;
    row.tags.push(tag);
    if (tag.applicable) {
      row.applicable++;
      if (tag.approved) row.approved++;
    }
  }
  for (const task of tasks) {
    if (task.projectId !== project.id || !task.cx?.assetId) continue;
    const row = rows.get(task.cx.assetId);
    if (!row) continue;
    byTask.set(task.id, { row, title: task.title });
    if (taskKind(task) === "issue" && !isClosed(task)) row.issues.push(task);
  }
  for (const sheet of state.checksheets?.sheets ?? [])
    rows.get(sheet.assetId)?.sheets.push(sheet);
  for (const file of attachments) {
    const task = byTask.get(file.taskId);
    if (task) task.row.files.push({ ...file, taskTitle: task.title });
  }
  return rows;
}

export type AssetTypeFilters = {
  type?: string;
  typeMissing?: boolean;
  query?: string;
  area?: string;
  phase?: string;
  phaseField?: string;
  supply?: string;
  unconfigured?: boolean;
  location?: string;
  equipmentType?: string;
};

export type AssetTypeGroup = {
  key: string;
  label: string;
  rows: AssetStatusRecord[];
  approved: number;
  applicable: number;
  openIssues: number;
  sheets: number;
};

/** UI field options use "value:…" and "missing"; existing assistant phase links are substring filters. */
export function assetTypeGroups(
  assets: Asset[],
  records: Map<string, AssetStatusRecord>,
  filters: AssetTypeFilters = {},
  programmeId?: string,
) {
  const type = assetTypeKey(filters.type);
  const area = filters.area || "all";
  const matches = filterAssetRegister(assets, {
    query: filters.query ?? "",
    programmeId,
    supply: filters.supply || "all",
    area:
      area === "all" || area === "missing" || area.startsWith("value:")
        ? area
        : "value:" + area,
    phase: filters.phaseField || "all",
  });
  const groups = new Map<string, AssetTypeGroup>();
  for (const asset of matches) {
    const key = assetTypeKey(asset.equipmentType);
    if (
      (filters.typeMissing && key) ||
      (type && key !== type) ||
      (filters.unconfigured && asset.levels.length)
    )
      continue;
    if (
      !matchesCopilotAssetFilters(asset, {
        equipmentType: filters.equipmentType,
        location: filters.location,
        phase: filters.phase,
      })
    )
      continue;
    const row = records.get(asset.id);
    if (!row) continue;
    let group = groups.get(key);
    if (!group) {
      group = {
        key,
        label: asset.equipmentType?.trim() || "Type not recorded",
        rows: [],
        approved: 0,
        applicable: 0,
        openIssues: 0,
        sheets: 0,
      };
      groups.set(key, group);
    }
    group.rows.push(row);
    group.approved += row.approved;
    group.applicable += row.applicable;
    group.openIssues += row.issues.length;
    group.sheets += row.sheets.length;
  }
  for (const group of groups.values())
    group.rows.sort(
      (a, b) =>
        order.compare(
          a.asset.clientAssetId || a.asset.id,
          b.asset.clientAssetId || b.asset.id,
        ) ||
        order.compare(a.asset.id, b.asset.id) ||
        a.asset.id.localeCompare(b.asset.id),
    );
  return [...groups.values()].sort((a, b) =>
    a.key === "" ? 1 : b.key === "" ? -1 : order.compare(a.label, b.label),
  );
}

export function assetRegisterPage<T>(
  records: T[],
  requested: number,
  pageSize: number,
  focusIndex = -1,
) {
  const pages = Math.max(1, Math.ceil(records.length / pageSize));
  const page =
    focusIndex >= 0
      ? Math.floor(focusIndex / pageSize)
      : Math.min(Math.max(0, Math.trunc(requested) || 0), pages - 1);
  const offset = page * pageSize;
  return { page, pages, rows: records.slice(offset, offset + pageSize) };
}
