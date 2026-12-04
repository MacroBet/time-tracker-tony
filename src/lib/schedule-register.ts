import { z } from "zod";
import type { Asset, Commissioning } from "./commissioning";
import type {
  SourceProgrammeIndex,
  SourceRelationshipView,
} from "./programme-source";
import {
  managedWorkingSourceIndex,
  resolveWorkingSourceIndex,
} from "./schedule-working";
import { criticalityCoverage } from "./source-criticality";
import { scheduleActivityIdentity } from "./schedule-search";

export const l3FilterSchema = z.enum(["yes", "no", "unknown"]);
export type L3Filter = z.infer<typeof l3FilterSchema>;
export const l3Labels = {
  yes: "Signed off",
  no: "Not signed off",
  unknown: "Not recorded",
} as const;
export const scheduleReadFilters = z.object({
  focus: z.string().max(512).optional(),
  l3: l3FilterSchema.optional(),
  attention: z.enum(["late", "completed"]).optional(),
  area: z.string().max(250).optional(),
  areaMatch: z.literal("exact").optional(),
  q: z.string().max(500).optional(),
  dueFrom: z.iso.date().optional(),
  dueTo: z.iso.date().optional(),
  lookaheadFrom: z.iso.date().optional(),
  wbs: z.string().max(500).optional(),
  calendar: z.string().max(500).optional(),
  status: z.string().max(150).optional(),
  critical: z.enum(["yes", "no", "all", "unknown"]).optional(),
});

export type ScheduleAreaAsset = Pick<
  Asset,
  | "id"
  | "area"
  | "programmeActivityId"
  | "deliveryActivityId"
  | "levelActivities"
> & { levels?: Asset["levels"] };
type RegisterState = Pick<Commissioning, "workingSchedule" | "schedule"> & {
  assets: ScheduleAreaAsset[];
};

/** Reading a mixed programme must retain managed activities that predate the P6 import. */
export function scheduleRegister(
  state: RegisterState,
  original?: SourceProgrammeIndex,
  projection: "working" | "source" = "working",
) {
  // Original is independently readable when a previous import's working overlay is stale.
  const currentState =
    projection === "source" &&
    original &&
    state.workingSchedule &&
    state.workingSchedule.sourceSha256 !== original.summary.sha256
      ? { ...state, workingSchedule: undefined }
      : state;
  const working = workingScheduleRegister(currentState, original);
  const index = projection === "source" && original ? original : working;
  const byCode = new Map<string, string[]>();
  const areas = new Map<string, Set<string>>();
  const aliases = new Map<string, string>();
  // A legacy display code must be unique across the entire programme, even in Original.
  for (const row of working.activities) {
    const ids = byCode.get(row.activityId) ?? [];
    ids.push(row.internalId);
    byCode.set(row.activityId, ids);
    aliases.set(
      scheduleActivityIdentity(row, working.summary.sha256),
      row.internalId,
    );
  }
  for (const added of currentState.workingSchedule?.addedActivities ?? [])
    if (
      working.byId.get(added.internalId)?.activity.activityId ===
      added.activityId
    )
      aliases.set("managed:" + added.activityId, added.internalId);
  const resolveReference = (ref: string) => {
    const candidates = byCode.get(ref);
    const id =
      aliases.get(ref) ??
      (!/^(?:managed:|source:[a-f0-9]{64}:)/.test(ref) &&
      candidates?.length === 1
        ? candidates[0]
        : undefined);
    return id && index.byId.has(id) ? id : undefined;
  };
  const attach = (id: string | undefined, area: string | undefined) => {
    if (!id || !area?.trim()) return;
    const set = areas.get(id) ?? new Set<string>();
    set.add(area.trim());
    areas.set(id, set);
  };
  const areaByAsset = new Map(state.assets.map((a) => [a.id, a.area]));
  const mapped =
    projection === "working" &&
    state.workingSchedule?.sourceSha256 === index.summary.sha256
      ? state.workingSchedule
      : undefined;
  const overrides = new Map<string, readonly string[]>();
  for (const added of mapped?.addedActivities ?? [])
    if (
      index.byId.get(added.internalId)?.activity.activityId === added.activityId
    )
      overrides.set(added.internalId, [added.assetId]);
  for (const patch of mapped?.activityPatches ?? [])
    if (patch.assetIds !== undefined)
      overrides.set(patch.internalId, patch.assetIds);
  for (const [id, assetIds] of overrides)
    for (const assetId of assetIds) attach(id, areaByAsset.get(assetId));
  for (const asset of state.assets) {
    for (const [ref, primary] of [
      [asset.programmeActivityId, true],
      [asset.deliveryActivityId, false],
      ...Object.values(asset.levelActivities ?? {}).map((value) => [
        value,
        false,
      ]),
    ] as [string | undefined, boolean][]) {
      if (!ref) continue;
      const id = resolveReference(ref);
      if (primary && id && overrides.has(id)) continue;
      attach(id, asset.area);
    }
  }
  if (!areas.size) return { ...index, resolveReference };
  return {
    ...index,
    resolveReference,
    activities: index.activities.map((row) => ({
      ...row,
      areas: [...(areas.get(row.internalId) ?? [])].sort(),
    })),
  };
}

/** Read-only union; edits still address their original register. */
export function workingScheduleRegister(
  state: Pick<Commissioning, "schedule" | "workingSchedule">,
  original?: SourceProgrammeIndex,
): SourceProgrammeIndex {
  if (!original)
    return managedWorkingSourceIndex(state.schedule, state.workingSchedule);
  const working = resolveWorkingSourceIndex(original, state.workingSchedule);
  if (!state.schedule.length) return working;
  const managed = managedWorkingSourceIndex(
    state.schedule,
    state.workingSchedule,
  );
  const mirrors = new Map(
    (state.workingSchedule?.addedActivities ?? [])
      .filter(
        (row) =>
          working.byId.get(row.internalId)?.activity.activityId ===
          row.activityId,
      )
      .map((row) => [row.activityId, row.internalId]),
  );
  const byId = new Map(working.byId);
  const identity = new Map<string, string>();
  const occupied = new Set(byId.keys());
  // Register identifiers live in a separate namespace. Never merge rows by their display code.
  for (const row of managed.activities) {
    const mirror = mirrors.get(row.activityId);
    if (mirror && working.byId.has(mirror)) {
      identity.set(row.internalId, mirror);
    } else {
      let id = "managed:" + row.activityId;
      while (occupied.has(id)) id = "managed:" + id;
      identity.set(row.internalId, id);
      occupied.add(id);
    }
  }
  const managedLinks: SourceRelationshipView[] = [];
  let linkId = 0;
  for (const link of working.links) linkId = Math.min(linkId, link.sourceLine);
  const existingLinks = new Set(
    working.links.map((link) =>
      JSON.stringify([
        link.predecessorId,
        link.successorId,
        link.type,
        Number(link.lagHours),
      ]),
    ),
  );
  for (const link of managed.links) {
    const predecessorId = identity.get(link.predecessorId),
      successorId = identity.get(link.successorId);
    if (!predecessorId || !successorId) continue;
    const key = JSON.stringify([
      predecessorId,
      successorId,
      link.type,
      Number(link.lagHours),
    ]);
    if (existingLinks.has(key)) continue;
    managedLinks.push({
      ...link,
      sourceLine: --linkId,
      predecessorId,
      successorId,
    });
  }
  const addedLinks = new Map<string, SourceRelationshipView[]>();
  for (const link of managedLinks)
    for (const id of new Set([link.predecessorId, link.successorId])) {
      const rows = addedLinks.get(id) ?? [];
      rows.push(link);
      addedLinks.set(id, rows);
    }
  const additionById = new Map(
    managed.activities.map((row) => [identity.get(row.internalId)!, row]),
  );
  const rows = [
    ...working.activities,
    ...managed.activities
      .filter((row) => !mirrors.has(row.activityId))
      .map((row) => ({ ...row, internalId: identity.get(row.internalId)! })),
  ];
  const activities = rows.map((row) => {
    const managedRow = additionById.get(row.internalId);
    const registered = managedRow
      ? managed.byId.get(managedRow.internalId)
      : undefined;
    const entry = working.byId.get(row.internalId);
    const links = [
      ...(entry?.relationships ?? []),
      ...(addedLinks.get(row.internalId) ?? []),
    ];
    const activity = {
      ...row,
      status:
        !entry?.sourceLine && managedRow?.status
          ? managedRow.status
          : row.status,
      actualFinish: row.actualFinish ?? managedRow?.actualFinish,
      progress: row.progress ?? managedRow?.progress,
      l3SignedOff: managedRow?.l3SignedOff ?? row.l3SignedOff,
      predecessorCount: links.filter(
        (link) => link.successorId === row.internalId,
      ).length,
      successorCount: links.filter(
        (link) => link.predecessorId === row.internalId,
      ).length,
    };
    byId.set(row.internalId, {
      activity,
      fields: { ...registered?.fields, ...entry?.fields },
      sourceLine: entry?.sourceLine ?? 0,
      relationships: links,
    });
    return activity;
  });
  const calendars = new Map(
    [...working.filters.calendars, ...managed.filters.calendars].map(
      (calendar) => [calendar.id, calendar],
    ),
  );
  const links = [...working.links, ...managedLinks];
  return {
    ...working,
    activities,
    byId,
    links,
    summary: {
      ...working.summary,
      activities: activities.length,
      relationships: links.length,
    },
    filters: {
      calendars: [...calendars.values()],
      statuses: [
        ...new Set(activities.map((row) => row.status).filter(Boolean)),
      ],
    },
    search: activities.map((row) =>
      [row.internalId, row.activityId, row.name].join(" ").toLowerCase(),
    ),
    wbsSearch: [
      ...working.wbsSearch,
      ...rows
        .slice(working.activities.length)
        .map((row) => row.wbsPath.toLowerCase()),
    ],
    ...(working.criticality
      ? {
          criticality: {
            ...working.criticality,
            coverage: criticalityCoverage(activities),
          },
        }
      : {}),
  };
}

export function scheduleL3Counts(rows: SourceProgrammeIndex["activities"]) {
  const counts = { yes: 0, no: 0, unknown: 0 };
  for (const row of rows) counts[row.l3SignedOff ?? "unknown"]++;
  return counts;
}
