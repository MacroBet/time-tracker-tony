import type { Commissioning } from "./commissioning";
import { projectProgressDate } from "./project-progress";
import { scheduleAttention, type SourceActivityView } from "./programme-source";
import { scheduleActivityIdentity } from "./schedule-search";
import type { scheduleRegister } from "./schedule-register";
import { calendarDays } from "./scheduling";
import { taskScheduleHref } from "./task-schedule-links";

type Register = ReturnType<typeof scheduleRegister>;
type Section = "packages" | "milestones";
const pageSize = 20;
export type PackageGroup = {
  id: string;
  label: string;
  basis: "WBS" | "Managed phase" | "Unassigned";
  total: number;
  completed: number;
  unreported: number;
};
type ActivityLink = { key: string; code: string; name: string; href: string };
export type PackageActivity = ActivityLink & {
  status: "Complete" | "Open" | "Unreported";
  finish?: string;
};
type Edge = "start" | "finish" | "unknown";
export type MilestoneRecord = {
  key: string;
  name: string;
  code?: string;
  href?: string;
  edge: Edge;
  origin: string;
  planned?: string;
  planBasis?: "P6 target" | "Managed baseline";
  date?: string;
  dateBasis?: "Actual" | "Working date" | "P6 target";
  status: string;
  alert: boolean;
  priority: number;
  difference?: number;
  statusMissing: boolean;
};
type BreakdownResult = {
  asOf: string;
  page: number;
  pages: number;
  total: number;
} & (
  | {
      kind: "packages";
      groups: PackageGroup[];
      activities: number;
      unassigned: number;
    }
  | { kind: "activities"; group?: PackageGroup; rows: PackageActivity[] }
  | {
      kind: "milestones";
      rows: MilestoneRecord[];
      milestones: number;
      alerts: number;
      noTarget: number;
      noDate: number;
      missingLinks: number;
    }
);
export type ProgrammeBreakdownResult = BreakdownResult;

function activityStatus(
  row: SourceActivityView,
  asOf: string,
): PackageActivity["status"] {
  if (scheduleAttention(row, asOf) === "completed") return "Complete";
  return row.status === "TK_NotStart" ||
    row.status === "TK_Active" ||
    (row.progress !== undefined && row.progress < 100)
    ? "Open"
    : "Unreported";
}

function pageOf<T>(rows: T[], requested: number) {
  const pages = Math.ceil(rows.length / pageSize),
    page = Math.min(requested, Math.max(0, pages - 1));
  return {
    page,
    pages,
    total: rows.length,
    items: rows.slice(page * pageSize, (page + 1) * pageSize),
  };
}

function milestoneEdge(type: string): Edge {
  if (type === "TT_FinMile" || /finish.*mile/i.test(type)) return "finish";
  if (type === "TT_Mile" || /start.*mile/i.test(type)) return "start";
  return "unknown";
}

function timing(
  edge: Edge,
  status: PackageActivity["status"],
  started: boolean,
  actual: string | undefined,
  forecast: string | undefined,
  planned: string | undefined,
  asOf: string,
) {
  const occurred =
    !!actual || status === "Complete" || (edge === "start" && started);
  const difference =
    planned && (actual || forecast)
      ? calendarDays(planned, (actual || forecast)!)
      : undefined;
  if (occurred)
    return {
      status: actual ? "Recorded" : "Actual date missing",
      alert: false,
      priority: actual ? 5 : 3,
      difference: actual ? difference : undefined,
    };
  if (status === "Unreported")
    return {
      status: "Status unreported",
      alert: false,
      priority: 3,
      difference,
    };
  const due = forecast ?? planned;
  if (due && due < asOf)
    return { status: "Overdue", alert: true, priority: 0, difference };
  if (difference !== undefined && difference > 0)
    return { status: "Forecast later", alert: true, priority: 1, difference };
  if (due === asOf)
    return { status: "Due today", alert: true, priority: 2, difference };
  return {
    status: due ? "Scheduled" : "Date missing",
    alert: false,
    priority: due ? 4 : 3,
    difference,
  };
}

/** Every calculation uses one project-scoped working register before pagination. */
export function programmeBreakdown(
  projectId: string,
  index: Register,
  state: Pick<Commissioning, "schedule" | "config">,
  query: {
    section: Section;
    group?: string;
    page: number;
    alertsOnly?: boolean;
  },
  asOf: string,
): BreakdownResult {
  const managed = new Map(state.schedule.map((row) => [row.activityId, row]));
  const link = (row: SourceActivityView): ActivityLink => {
    const key = scheduleActivityIdentity(row, index.summary.sha256);
    return {
      key,
      code: row.activityId,
      name: row.name,
      href: taskScheduleHref(
        projectId,
        key,
        index.summary.sha256 === "managed"
          ? undefined
          : { activity: row.internalId, projection: "working" },
      ),
    };
  };
  if (query.section === "packages") {
    const groups = new Map<string, PackageGroup>(),
      activities: SourceActivityView[] = [];
    for (const row of index.activities) {
      const source = !!index.byId.get(row.internalId)?.sourceLine;
      const wbs = source && row.wbsId.trim();
      const phase =
        !source && managed.get(row.activityId)?.worksheet?.phase?.trim();
      const id = wbs ? "wbs:" + wbs : phase ? "phase:" + phase : "unassigned";
      let group = groups.get(id);
      if (!group) {
        group = {
          id,
          label: wbs ? row.wbsPath || wbs : phase || "No WBS or phase",
          basis: wbs ? "WBS" : phase ? "Managed phase" : "Unassigned",
          total: 0,
          completed: 0,
          unreported: 0,
        };
        groups.set(id, group);
      }
      const status = activityStatus(row, asOf);
      group.total++;
      if (status === "Complete") group.completed++;
      if (status === "Unreported") group.unreported++;
      if (id === query.group) activities.push(row);
    }
    if (query.group) {
      const { items, ...paging } = pageOf(activities, query.page);
      return {
        kind: "activities",
        asOf,
        ...paging,
        group: groups.get(query.group),
        rows: items.map((row) => ({
          ...link(row),
          status: activityStatus(row, asOf),
          finish: row.actualFinish ?? row.finish,
        })),
      };
    }
    const ordered = [...groups.values()].sort(
      (a, b) =>
        Number(a.id === "unassigned") - Number(b.id === "unassigned") ||
        a.label.localeCompare(b.label, "en-GB") ||
        a.id.localeCompare(b.id, "en-GB"),
    );
    const { items, ...paging } = pageOf(ordered, query.page);
    return {
      kind: "packages",
      asOf,
      ...paging,
      groups: items,
      activities: index.activities.length,
      unassigned: groups.get("unassigned")?.total ?? 0,
    };
  }

  const points = new Map<
    string,
    { row: SourceActivityView; edge: Edge; labels: Set<string> }
  >();
  const records: MilestoneRecord[] = [];
  function add(row: SourceActivityView, edge: Edge, label: string) {
    const key = JSON.stringify([row.internalId, edge]);
    const point = points.get(key) ?? { row, edge, labels: new Set() };
    point.labels.add(label);
    points.set(key, point);
  }
  for (const row of index.activities)
    if (row.milestone) add(row, milestoneEdge(row.taskType), "P6 milestone");
  let missingLinks = 0;
  for (const level of state.config.levels) {
    const pins = state.config.levelMilestones?.[level];
    for (const edge of ["start", "finish"] as const) {
      const ref = pins?.[edge];
      if (!ref) continue;
      const internal = index.resolveReference(ref);
      const row = internal ? index.byId.get(internal)?.activity : undefined;
      if (row) add(row, edge, level);
      else {
        missingLinks++;
        records.push({
          key: JSON.stringify(["unresolved", level, edge]),
          name: "Activity link unavailable",
          edge,
          origin: level,
          status: "Link missing",
          alert: false,
          priority: 3,
          statusMissing: true,
        });
      }
    }
  }
  for (const { row, edge, labels } of points.values()) {
    const detail = index.byId.get(row.internalId)!;
    const base = link(row),
      status = activityStatus(row, asOf);
    const identity = {
      key: JSON.stringify([base.key, edge]),
      name: base.name,
      href: base.href,
      code: base.code,
      edge,
      origin: [...labels].join(" · "),
    };
    if (edge === "unknown") {
      records.push({
        ...identity,
        status: "Milestone edge unrecorded",
        alert: false,
        priority: 3,
        statusMissing: true,
      });
      continue;
    }
    const start = edge === "start";
    const managedRow = !detail.sourceLine
      ? managed.get(row.activityId)
      : undefined;
    const sourceTarget = projectProgressDate(
      detail.fields[start ? "target_start_date" : "target_end_date"],
    );
    const planned =
      sourceTarget ?? managedRow?.[start ? "baselineStart" : "baselineFinish"];
    const actual =
      projectProgressDate(
        detail.fields[start ? "act_start_date" : "act_end_date"],
      ) ?? (!start ? row.actualFinish : undefined);
    const current = row[edge];
    const fromTarget =
      row[start ? "startField" : "finishField"] ===
      (start ? "target_start_date" : "target_end_date");
    const started =
      row.status === "TK_Active" ||
      (!detail.sourceLine && (row.progress ?? 0) > 0);
    const occurred = status === "Complete" || (start && started);
    // Recorded progress proves that an edge happened but cannot supply its actual date.
    const date = actual ?? (occurred ? undefined : current);
    const dates = timing(
      edge,
      status,
      started,
      actual,
      fromTarget ? undefined : current,
      planned,
      asOf,
    );
    records.push({
      ...identity,
      planned,
      planBasis: planned
        ? sourceTarget
          ? "P6 target"
          : "Managed baseline"
        : undefined,
      date,
      dateBasis: date
        ? actual
          ? "Actual"
          : fromTarget
            ? "P6 target"
            : "Working date"
        : undefined,
      ...dates,
      statusMissing: status === "Unreported" && !actual,
    });
  }
  records.sort(
    (a, b) =>
      a.priority - b.priority ||
      (a.date ?? a.planned ?? "9999").localeCompare(
        b.date ?? b.planned ?? "9999",
      ) ||
      a.name.localeCompare(b.name) ||
      a.key.localeCompare(b.key),
  );
  const alerts = records.filter((record) => record.alert);
  const { items, ...paging } = pageOf(
    query.alertsOnly ? alerts : records,
    query.page,
  );
  return {
    kind: "milestones",
    asOf,
    ...paging,
    rows: items,
    milestones: records.length,
    alerts: alerts.length,
    noTarget: records.filter((row) => !row.planned).length,
    noDate: records.filter((row) => !row.date).length,
    missingLinks,
  };
}
