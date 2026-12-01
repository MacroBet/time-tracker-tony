/** Undefined selects every area; null selects activities with no recorded area. */
export type ScheduleArea = string | null | undefined;
export const missingScheduleArea = "__missing__";

export function emptyAreaCounts(area: string | null) {
  return {
    area,
    matching: 0,
    completed: 0,
    late: 0,
    l3: { yes: 0, no: 0, unknown: 0 },
  };
}
export type ScheduleAreaCounts = ReturnType<typeof emptyAreaCounts>;

export function readScheduleArea(
  value?: string | null,
  match?: string | null,
): ScheduleArea {
  if (!value) return undefined;
  return value === missingScheduleArea && match !== "exact" ? null : value;
}

/** Keep all existing deep links, including the historic missing-area bookmark. */
export function scheduleAreaQuery(area: ScheduleArea): {
  area?: string;
  areaMatch?: "exact";
} {
  if (area === undefined) return {};
  if (area === missingScheduleArea) return { area, areaMatch: "exact" };
  return { area: area ?? missingScheduleArea };
}

export function matchesScheduleArea(
  assigned: readonly string[] | undefined,
  area: ScheduleArea,
) {
  return (
    area === undefined ||
    (area === null ? !assigned?.length : Boolean(assigned?.includes(area)))
  );
}

/** A select's single value also has to distinguish a literal name from its missing option. */
export function scheduleAreaOption(area: ScheduleArea): string {
  if (area === undefined) return "";
  if (area === null) return missingScheduleArea;
  return area === missingScheduleArea || area.startsWith("=")
    ? "=" + area
    : area;
}

export function areaFromOption(value: string) {
  return value.startsWith("=") ? value.slice(1) : readScheduleArea(value);
}
