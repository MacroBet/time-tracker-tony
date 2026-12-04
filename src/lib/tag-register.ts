import { checksheetSummaries } from "./checksheet-summaries";
import {
  commissioning,
  tagRows,
  type Asset,
  type Level,
} from "./commissioning";
import {
  deliveryFilterKeys,
  matchesDeliveryFilters,
  type DeliveryFilters,
} from "./dashboard-delivery";
import { type Project, type Task, type User } from "./domain";
import { hasModule } from "./module-access";

export const registerStatuses = {
  "not-started": "Not started",
  started: "Started",
  "in-progress": "In progress",
  approved: "Approved",
  missing: "Status unconfirmed",
} as const;
export type RegisterStatus = keyof typeof registerStatuses;
export const unassignedTagOwner = "__unassigned__";
export const unconfiguredTagColour = "__unconfigured__";
export type TagRegisterFilters = {
  level?: string;
  colour?: string;
  owner?: string;
  status?: string;
  delivery?: DeliveryFilters;
};
export function canReadTagRegister(user: User) {
  return user.role !== "worker" && hasModule(user, "reports");
}

const hexColour = /^#[\da-f]{6}$/i;
/** Names select shade families; a hex filter always means that exact saved colour. */
export function tagColourName(hex: string) {
  if (!hexColour.test(hex)) return "Colour not set";
  const [r, g, b] = [1, 3, 5].map(
    (at) => parseInt(hex.slice(at, at + 2), 16) / 255,
  );
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    delta = max - min;
  if (max < 0.12) return "Black";
  if (min > 0.92) return "White";
  if (delta < 0.075) return "Grey";
  const hue =
    ((((max === r
      ? (g - b) / delta
      : max === g
        ? 2 + (b - r) / delta
        : 4 + (r - g) / delta) *
      60) %
      360) +
      360) %
    360;
  if (hue < 15 || hue >= 345) return "Red";
  if (hue < 43) return max < 0.54 ? "Brown" : "Orange";
  if (hue < 70) return "Yellow";
  if (hue < 165) return "Green";
  if (hue < 193) return "Teal";
  if (hue < 255) return "Blue";
  if (hue < 305) return "Purple";
  return "Pink";
}
export function matchesTagColour(hex: string | undefined, requested?: string) {
  if (!requested) return true;
  if (requested === unconfiguredTagColour) return !hex;
  if (!hex) return false;
  const value = requested.trim().toLowerCase();
  if (hexColour.test(value)) return hex.toLowerCase() === value;
  return (
    tagColourName(hex).toLowerCase() === (value === "gray" ? "grey" : value)
  );
}

export function configuredTagColours(project: Project) {
  const { config } = commissioning(project);
  const groups = new Map<string, { hex: string; levels: Level[] }>();
  for (const level of config.levels) {
    const hex = config.phasePresentation?.[level]?.color?.toLowerCase();
    if (!hex || !hexColour.test(hex)) continue;
    const group = groups.get(hex) ?? { hex, levels: [] };
    group.levels.push(level);
    groups.set(hex, group);
  }
  return [...groups.values()];
}

export function tagRegisterFilters(
  params: Pick<URLSearchParams, "get" | "has">,
): TagRegisterFilters {
  const delivery: DeliveryFilters = {};
  for (const key of deliveryFilterKeys) {
    const value = params.get(key) ?? params.get("tag-" + key);
    if (value !== null) delivery[key] = value;
  }
  return {
    level: params.get("level") || undefined,
    colour: params.get("colour") || params.get("color") || undefined,
    owner: params.get("owner") || undefined,
    status: params.get("status") || undefined,
    delivery,
  };
}
export function tagRegisterHref(
  projectId: string,
  filters: TagRegisterFilters = {},
) {
  const params = new URLSearchParams({ projectId });
  for (const key of ["level", "colour", "owner", "status"] as const)
    if (filters[key]) params.set(key, filters[key]);
  for (const key of deliveryFilterKeys) {
    const value = filters.delivery?.[key];
    if (value !== undefined) params.set(key, value);
  }
  return `/tags?${params}`;
}

type BaseRow = ReturnType<typeof tagRows>[number];
type Sheet = ReturnType<typeof checksheetSummaries>[number];
export type RegisterRow = {
  asset: Asset;
  level: Level;
  colour?: string;
  owner?: string;
  task?: Task;
  status: RegisterStatus;
  basis: string;
};
function workflow(
  row: BaseRow,
  sheets: Sheet[],
  taskVisible: boolean,
): Pick<RegisterRow, "status" | "basis"> {
  if (row.approved)
    return {
      status: "approved",
      basis: row.raci
        ? "Signed RACI tag approval"
        : row.review === "approved"
          ? "Approved tag review"
          : "Legacy tag task marked complete",
    };
  if (row.raci)
    return row.raci.started
      ? { status: "in-progress", basis: "RACI checklist response recorded" }
      : {
          status: "not-started",
          basis: "RACI checklist awaiting its first response",
        };
  if (sheets.some((sheet) => sheet.answered > 0))
    return { status: "in-progress", basis: "Checklist response recorded" };
  const task = row.task;
  if (row.review || task?.status === "review")
    return {
      status: "in-progress",
      basis:
        row.review === "approved-comments"
          ? "Tag review approved with comments"
          : row.review === "rejected"
            ? "Tag review returned"
            : "Tag issued for review",
    };
  const progress = task?.cx?.progress;
  if (progress !== undefined && progress > 0)
    return {
      status: "in-progress",
      basis: `${progress}% progress recorded on tag task`,
    };
  if (task?.cx?.result && task.cx.result !== "untested")
    return {
      status: "in-progress",
      basis: `Recorded test outcome · ${task.cx.result}`,
    };
  if (task?.status === "in-progress")
    return {
      status: "started",
      basis: "Tag task marked in progress, awaiting the first progress record",
    };
  if (task?.status === "blocked")
    return {
      status: "missing",
      basis: "Tag task blocked, work start unconfirmed",
    };
  if (task?.status === "pending")
    return { status: "not-started", basis: "Tag task awaiting start" };
  if (!taskVisible)
    return {
      status: "missing",
      basis: "Task evidence unavailable with your permissions",
    };
  if (sheets.length)
    return {
      status: "not-started",
      basis: "Checklist awaiting its first response",
    };
  return {
    status: "missing",
    basis: "No tag task or working checklist recorded",
  };
}

function counts() {
  return {
    total: 0,
    open: 0,
    "not-started": 0,
    started: 0,
    "in-progress": 0,
    approved: 0,
    missing: 0,
  };
}
function addCount(group: ReturnType<typeof counts>, status: RegisterStatus) {
  group.total++;
  group[status]++;
  if (status !== "approved") group.open++;
}

/** Each applicable equipment/level pair contributes once. Ownership is the named tag task assignee. */
export function buildTagRegister(
  project: Project,
  tasks: Task[],
  filters: TagRegisterFilters = {},
  taskVisible = true,
) {
  const state = commissioning(project);
  const sheetsByTag = new Map<string, Sheet[]>();
  for (const sheet of checksheetSummaries(state.checksheets)) {
    if (!sheet.level || sheet.documents?.dedicated) continue;
    const key = `${sheet.assetId}\0${sheet.level}`;
    const list = sheetsByTag.get(key) ?? [];
    list.push(sheet);
    sheetsByTag.set(key, list);
  }
  const scoped = counts(),
    selected = counts();
  const owners = new Map<string, { id: string; count: number; open: number }>();
  const colours = new Map<
    string,
    { hex: string; levels: Level[]; count: number; open: number }
  >();
  const rows: RegisterRow[] = [];
  let uncoloured = 0;
  for (const row of tagRows(project, taskVisible ? tasks : [])) {
    const { asset, level, task } = row;
    if (
      !row.applicable ||
      (filters.level && level !== filters.level) ||
      (filters.delivery && !matchesDeliveryFilters(asset, filters.delivery))
    )
      continue;
    const colour =
      state.config.phasePresentation?.[level]?.color?.toLowerCase();
    const owner = task?.assignedTo;
    if (
      !matchesTagColour(colour, filters.colour) ||
      (filters.owner &&
        (!taskVisible || (owner || unassignedTagOwner) !== filters.owner))
    )
      continue;
    const result = workflow(
      row,
      sheetsByTag.get(`${asset.id}\0${level}`) ?? [],
      taskVisible,
    );
    const open = result.status !== "approved";
    addCount(scoped, result.status);
    if (
      filters.status &&
      (filters.status === "open" ? !open : filters.status !== result.status)
    )
      continue;
    addCount(selected, result.status);
    rows.push({ asset, level, colour, owner, task, ...result });
    if (taskVisible) {
      const id = owner || unassignedTagOwner;
      const person = owners.get(id) ?? { id, count: 0, open: 0 };
      person.count++;
      if (open) person.open++;
      owners.set(id, person);
    }
    if (colour) {
      const group = colours.get(colour) ?? {
        hex: colour,
        levels: [],
        count: 0,
        open: 0,
      };
      group.count++;
      if (open) group.open++;
      if (!group.levels.includes(level)) group.levels.push(level);
      colours.set(colour, group);
    } else uncoloured++;
  }
  return {
    rows,
    counts: selected,
    scopeCounts: scoped,
    owners: [...owners.values()],
    colours: [...colours.values()],
    uncoloured,
  };
}
