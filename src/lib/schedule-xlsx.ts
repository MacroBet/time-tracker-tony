import { readRegisterWorksheet } from "./asset-xlsx";
import { scheduleSchema, type ScheduleActivity } from "./commissioning";

export function parseScheduleXlsx(bytes: Uint8Array) {
  const { table, sourceRows, sheet } = readRegisterWorksheet(bytes, "schedule");
  const headers = table[0]?.map((value) => value.trim()) ?? [];
  const required = [
    "Activity ID",
    "Activity Name",
    "Assets L3 Signed off",
    "Current Start",
    "Current Finish",
  ];
  if (
    new Set(headers).size !== headers.length ||
    required.some((key) => !headers.includes(key))
  )
    throw Error(
      "Use unique column headings including " + required.join(", ") + ".",
    );
  const known = new Set([
    ...required,
    "MOP",
    "L4 Script Approved",
    "SOO Staus",
    "SOO Status",
    "% Complete",
    "Duration",
    "Comments",
    "DCBS_Project Phase",
    "Predecessors",
  ]);
  const ignoredColumns = headers.filter((header) => !known.has(header));
  const activities: ScheduleActivity[] = [];
  const headings: { row: number; title: string }[] = [];
  const ids = new Set<string>();
  for (let i = 1; i < table.length; i++) {
    const row = sourceRows[i],
      values = table[i];
    const field = (name: string) =>
      values[headers.indexOf(name)]?.trim() || undefined;
    const activityId = field("Activity ID"),
      name = field("Activity Name");
    if (
      activityId &&
      !name &&
      !/^(?:[A-Z]+[-_]?)?\d+$/i.test(activityId) &&
      ![
        "Assets L3 Signed off",
        "DCBS_Project Phase",
        "MOP",
        "L4 Script Approved",
        "SOO Staus",
        "SOO Status",
        "Comments",
        "Predecessors",
      ].some((key) => field(key))
    ) {
      headings.push({ row, title: activityId });
      continue;
    }
    if (!activityId || !name)
      throw Error(
        `Row ${row} needs both an Activity ID and Activity Name. Review this row before importing.`,
      );
    if (ids.has(activityId))
      throw Error(`Duplicate Activity ID at row ${row}: ${activityId}.`);
    ids.add(activityId);
    const l3 = field("Assets L3 Signed off")?.toLowerCase();
    if (l3 && l3 !== "yes" && l3 !== "no")
      throw Error(`Row ${row}: L3 sign-off must be Yes, No or blank.`);
    const value = field("% Complete");
    if (value && !/^\d+(?:\.\d+)?%$/.test(value))
      throw Error(
        `Row ${row}: use an Excel percentage, or text with a % sign.`,
      );
    const percent = value ? Number.parseFloat(value) : undefined;
    const result = scheduleSchema.safeParse({
      activityId,
      name,
      start: field("Current Start"),
      finish: field("Current Finish"),
      progress: percent,
      worksheet: {
        sheet,
        row,
        l3SignedOff: l3,
        phase: field("DCBS_Project Phase"),
        mop: field("MOP"),
        script: field("L4 Script Approved"),
        soo: field("SOO Status") ?? field("SOO Staus"),
        comments: field("Comments"),
        predecessorText: field("Predecessors"),
        duration: field("Duration"),
      },
    });
    if (!result.success)
      throw Error(
        `Row ${row}: ${result.error.issues.map((issue) => issue.path.join(".") + " " + issue.message).join(", ")}`,
      );
    activities.push(result.data);
  }
  if (!activities.length) throw Error("No Schedule activity rows found.");
  return { activities, headings, sheet, ignoredColumns };
}
