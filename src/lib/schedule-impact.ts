import type { Asset, Commissioning, ScheduleActivity } from "./commissioning";
import type { Task } from "./domain";
import type { scheduleRegister } from "./schedule-register";
import {
  matchesSavedScheduleQuery,
  scheduleActivityIdentity,
} from "./schedule-search";
import { shiftSourceDate } from "./source-gantt";
import {
  addWorkdays,
  isWorkday,
  nextWorkday,
  recalculateSchedule,
  workingDuration,
} from "./scheduling";

type Register = ReturnType<typeof scheduleRegister>;
type Choice = { id: string; code: string; name: string };
export type ImpactRow = Choice & {
  before?: string;
  after?: string;
  milestone: boolean;
  milestoneLabel?: string;
  criticalBefore?: boolean;
  criticalAfter?: boolean;
  savedCritical?: boolean;
};
export type DelayScenario = {
  kind: "forecast" | "links";
  note: string;
  finish?: { before: string; after: string; delay: number };
  critical?: { before: number; after: number };
  changed: number;
  milestones: number;
  rows: ImpactRow[];
};
export type ImpactResponse = {
  equipment: EquipmentResolution;
  choices: Choice[];
  matching: number;
  selected: Choice | null;
  scenario: (DelayScenario & { total: number; page: number }) | null;
};
type EquipmentResolution =
  | { status: "all" | "missing" }
  | { status: "resolved"; id: string }
  | { status: "ambiguous"; ids: string[] };

/** A canonical ID always wins. Names and client references are accepted only
 * when exactly one project asset matches the entire value. */
export function resolveScenarioEquipment(
  assets: readonly Asset[],
  requested?: string,
): EquipmentResolution {
  if (!requested) return { status: "all" };
  const exact = assets.find((row) => row.id === requested);
  if (exact) return { status: "resolved", id: exact.id };
  const value = requested.trim().toLocaleLowerCase("en-GB");
  if (!value) return { status: "missing" };
  const matches = assets.filter((row) =>
    [row.clientAssetId, row.name].some(
      (alias) => alias?.trim().toLocaleLowerCase("en-GB") === value,
    ),
  );
  if (matches.length === 1) return { status: "resolved", id: matches[0].id };
  if (matches.length > 1)
    return { status: "ambiguous", ids: matches.map((row) => row.id) };
  return { status: "missing" };
}

/** Match only exact project links. The working assignment replaces a legacy
 * primary link; delivery, level and task assignments remain independent. */
export function scheduleEquipmentActivities(
  index: Register,
  assets: readonly Asset[],
  working: Commissioning["workingSchedule"],
  tasks: readonly Task[],
) {
  const links = new Map(assets.map((asset) => [asset.id, new Set<string>()]));
  const workingAssignments = new Map<string, readonly string[]>();
  for (const added of working?.addedActivities ?? []) {
    if (
      index.byId.get(added.internalId)?.activity.activityId === added.activityId
    )
      workingAssignments.set(added.internalId, [added.assetId]);
  }
  for (const patch of working?.activityPatches ?? []) {
    if (patch.assetIds !== undefined)
      workingAssignments.set(patch.internalId, patch.assetIds);
  }
  for (const [activityId, ids] of workingAssignments)
    if (index.byId.has(activityId))
      for (const id of ids) links.get(id)?.add(activityId);
  for (const asset of assets) {
    const ids = links.get(asset.id)!;
    const primary =
      asset.programmeActivityId &&
      index.resolveReference(asset.programmeActivityId);
    if (primary && !workingAssignments.has(primary)) ids.add(primary);
    for (const ref of [
      asset.deliveryActivityId,
      ...Object.values(asset.levelActivities ?? {}),
    ]) {
      const id = ref && index.resolveReference(ref);
      if (id) ids.add(id);
    }
  }
  for (const task of tasks) {
    const ref = task.cx?.activityId;
    const ids = task.cx?.assetId && links.get(task.cx.assetId);
    const id = ids && ref && index.resolveReference(ref);
    if (ids && id) ids.add(id);
  }
  return links;
}

function open(row: ScheduleActivity) {
  return !row.actualFinish && row.progress !== 100;
}

function finishDate(rows: readonly ScheduleActivity[]) {
  return rows.reduce((last, row) => {
    const finish = row.actualFinish ?? row.finish ?? "";
    return finish > last ? finish : last;
  }, "");
}

/** With fixed durations and FS lags on one work calendar, an open predecessor
 * drives finish when its link to a finish-driving successor has no slack. */
function drivingActivities(rows: readonly ScheduleActivity[], finish: string) {
  const byId = new Map(rows.map((row) => [row.activityId, row]));
  const path = new Set(
    rows
      .filter((row) => open(row) && row.finish === finish)
      .map((row) => row.activityId),
  );
  for (const id of path) {
    const row = byId.get(id)!;
    for (const link of row.predecessors ?? []) {
      const pred = byId.get(link.activityId);
      if (!pred?.finish || !open(pred)) continue;
      const release = addWorkdays(
        nextWorkday(shiftSourceDate(pred.finish, 1)),
        link.lagDays,
      );
      if (release === row.start) path.add(pred.activityId);
    }
  }
  return path;
}

function delayImpact(
  index: Register,
  state: Commissioning,
  target: string,
  days: number,
): DelayScenario {
  const successors = new Map<string, string[]>();
  for (const link of index.links) {
    const next = successors.get(link.predecessorId) ?? [];
    next.push(link.successorId);
    successors.set(link.predecessorId, next);
  }
  const downstream = new Set([target]);
  for (const id of downstream)
    for (const succ of successors.get(id) ?? [])
      if (index.byId.has(succ)) downstream.add(succ);
  const milestones = new Map<
    string,
    { edge: "start" | "finish"; label: string }[]
  >();
  for (const [level, pins] of Object.entries(
    state.config.levelMilestones ?? {},
  ))
    for (const edge of ["start", "finish"] as const) {
      const ref = pins?.[edge];
      const id = ref && index.resolveReference(ref);
      if (id)
        milestones.set(id, [
          ...(milestones.get(id) ?? []),
          { edge, label: level + " " + edge },
        ]);
    }
  const baseRow = (id: string): ImpactRow => {
    const row = index.byId.get(id)!.activity;
    return {
      id: scheduleActivityIdentity(row, index.summary.sha256),
      code: row.activityId,
      name: row.name,
      before: row.actualFinish ?? row.finish,
      milestone: row.milestone || milestones.has(id),
      milestoneLabel: milestones
        .get(id)
        ?.map((pin) => pin.label)
        .join(", "),
      savedCritical:
        row.criticality && row.criticality.state !== "unknown"
          ? row.criticality.state === "critical"
          : undefined,
    };
  };
  const linked = (note: string): DelayScenario => {
    const rows = [...downstream].map(baseRow);
    return {
      kind: "links",
      note,
      rows,
      changed: 0,
      milestones: rows.filter((row) => row.milestone).length,
    };
  };
  const selected = index.byId.get(target)!.activity;
  if (selected.status === "TK_Complete" || selected.actualFinish)
    return linked(
      "This activity is complete. Select open work to forecast a delay.",
    );
  if (index.summary.sha256 !== "managed")
    return linked(
      "The working P6 network identifies linked successors. Forecast dates and a new critical path require the source scheduling calendars and constraints. Critical labels refer to the saved P6 classification." +
        (index.criticality?.workingStale
          ? " Working changes may have altered that classification."
          : ""),
    );

  const reachableRows = state.schedule.filter((row) =>
    downstream.has(index.resolveReference("managed:" + row.activityId)!),
  );
  const reachableCodes = new Set(reachableRows.map((row) => row.activityId));
  const allCodes = new Set(state.schedule.map((row) => row.activityId));
  if (
    reachableRows.some((row) =>
      row.predecessors?.some((link) => !allCodes.has(link.activityId)),
    )
  )
    return linked(
      "A dependency refers to an activity missing from the working schedule. Review its connections before forecasting dates.",
    );
  const validCalendar = (row: ScheduleActivity) =>
    Boolean(
      row.start &&
      row.finish &&
      isWorkday(row.start) &&
      isWorkday(row.finish) &&
      (!row.notBefore || row.notBefore <= row.start) &&
      (!row.worksheet || row.durationDays) &&
      !row.worksheet?.predecessorText?.trim(),
    );
  if (!reachableRows.every(validCalendar))
    return linked(
      "A linked activity needs working dates, a managed duration or verified dependencies. Review the saved links below.",
    );

  // External predecessors cannot move in this scenario. The saved start is a
  // floor which preserves their constraints and any existing gap in the plan.
  const before = reachableRows.map((row) => ({
    ...row,
    notBefore: row.start,
    predecessors: row.predecessors?.filter((link) =>
      reachableCodes.has(link.activityId),
    ),
  }));
  const unchanged = recalculateSchedule(before);
  if (
    unchanged.errors.length ||
    unchanged.schedule.some(
      (row, i) =>
        row.start !== before[i].start || row.finish !== before[i].finish,
    )
  )
    return linked(
      unchanged.errors[0] ??
        "The saved dates conflict with the recorded working durations or dependencies. Review the linked activities.",
    );
  let delayedDuration: number;
  try {
    delayedDuration = workingDuration(selected.start!, selected.finish!) + days;
  } catch {
    return linked(
      "The selected activity's recorded date range exceeds the supported working calendar.",
    );
  }
  const forecast = recalculateSchedule(
    before.map((row) =>
      row.activityId === selected.activityId
        ? {
            ...row,
            durationDays: delayedDuration,
          }
        : row,
    ),
  );
  if (forecast.errors.length) return linked(forecast.errors[0]);
  const changedRows = new Map(
    forecast.schedule.map((row) => [row.activityId, row]),
  );
  const after = state.schedule.map(
    (row) => changedRows.get(row.activityId) ?? row,
  );
  const affected = after.filter(
    (row, i) =>
      row.finish !== state.schedule[i].finish ||
      row.start !== state.schedule[i].start,
  );
  if (
    affected.some(
      (row) =>
        !open(row) ||
        (row.activityId !== selected.activityId && (row.progress ?? 0) > 0),
    )
  )
    return linked(
      "The delay reaches work already started or completed. Review actual progress before forecasting new downstream dates.",
    );
  const resultRows = new Map<string, ImpactRow>();
  function resultRow(code: string) {
    let row = resultRows.get(code);
    if (!row) {
      row = baseRow(index.resolveReference("managed:" + code)!);
      row.after = changedRows.get(code)?.finish ?? row.before;
      resultRows.set(code, row);
    }
    return row;
  }
  let movedMilestones = 0;
  for (const row of affected) {
    resultRow(row.activityId);
    const internal = index.resolveReference("managed:" + row.activityId)!;
    const saved = index.byId.get(internal)!.activity;
    for (const { edge } of milestones.get(internal) ?? [])
      if (row[edge] !== saved[edge]) movedMilestones++;
  }
  const result: DelayScenario = {
    kind: "forecast",
    note: "Finish-to-start links and recorded lag on the Monday–Friday calendar. The delay extends the selected activity from its saved start.",
    changed: affected.length,
    milestones: movedMilestones,
    rows: [],
  };
  if (state.schedule.every(validCalendar)) {
    // Validate the entire network before attributing a project-wide path.
    const checked = recalculateSchedule(
      state.schedule.map((row) => ({ ...row, notBefore: row.start })),
    );
    if (
      !checked.errors.length &&
      checked.schedule.every(
        (row, i) =>
          row.start === state.schedule[i].start &&
          row.finish === state.schedule[i].finish,
      )
    ) {
      const initialFinish = finishDate(state.schedule),
        finalFinish = finishDate(after);
      const originalPath = drivingActivities(state.schedule, initialFinish);
      const scenarioPath = drivingActivities(after, finalFinish);
      result.finish = {
        before: initialFinish,
        after: finalFinish,
        delay:
          finalFinish === initialFinish
            ? 0
            : workingDuration(
                nextWorkday(shiftSourceDate(initialFinish, 1)),
                finalFinish,
              ),
      };
      result.critical = { before: originalPath.size, after: scenarioPath.size };
      for (const code of new Set([...originalPath, ...scenarioPath]))
        if (originalPath.has(code) !== scenarioPath.has(code)) resultRow(code);
      for (const row of resultRows.values()) {
        row.criticalBefore = originalPath.has(row.code);
        row.criticalAfter = scenarioPath.has(row.code);
      }
    }
  }
  if (!result.finish)
    result.note +=
      " The complete programme needs verified dates, durations and links to establish the project finish and critical path.";
  result.rows = [...resultRows.values()];
  return result;
}

const pageSize = 50;
export function scheduleImpactReport(
  index: Register,
  state: Commissioning,
  tasks: Task[],
  query: {
    asset?: string;
    focus?: string;
    q?: string;
    days: number;
    page: number;
  },
): ImpactResponse {
  const equipment = resolveScenarioEquipment(state.assets, query.asset);
  const asset =
    equipment.status === "resolved" &&
    state.assets.find((row) => row.id === equipment.id);
  const ids = asset
    ? scheduleEquipmentActivities(
        index,
        [asset],
        state.workingSchedule,
        tasks,
      ).get(asset.id)
    : null;
  const candidates = index.activities.filter(
    (row) =>
      (equipment.status === "all" || ids?.has(row.internalId)) &&
      matchesSavedScheduleQuery(row, query.q ?? ""),
  );
  const requested = query.focus && index.resolveReference(query.focus);
  const selected = query.focus
    ? candidates.find((row) => row.internalId === requested)
    : candidates.length === 1
      ? candidates[0]
      : undefined;
  function choice(row: Register["activities"][number]): Choice {
    return {
      id: scheduleActivityIdentity(row, index.summary.sha256),
      code: row.activityId,
      name: row.name,
    };
  }
  const choices = candidates.slice(0, pageSize).map(choice);
  if (selected && !choices.some((row) => row.id === choice(selected).id))
    choices.push(choice(selected));
  const result =
    selected && delayImpact(index, state, selected.internalId, query.days);
  const page = Math.min(
    query.page,
    Math.max(0, Math.ceil((result?.rows.length ?? 0) / pageSize) - 1),
  );
  return {
    equipment,
    choices,
    matching: candidates.length,
    selected: selected ? choice(selected) : null,
    scenario: result
      ? {
          ...result,
          total: result.rows.length,
          page,
          rows: result.rows.slice(page * pageSize, (page + 1) * pageSize),
        }
      : null,
  };
}
