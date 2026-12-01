import type {
  ChecksheetInstance,
  ChecksheetRequirement,
  ProjectChecksheetState,
} from "./checksheets";
import type { Level } from "./commissioning";

export const suggestedProcessRoles = ["Constr", "QA", "Vendor", "CxM", "CxA"];
const l2Steps = [
  "L2B RAMS Approved",
  "Sec Inj Testing",
  "Breaker Settings Report",
  "BMS PTP Testing",
  "L2 Test Equipment Calibration Certs",
  "Torque Report",
  "As Built Drawings",
  "Bus-Bar/LV Cable Dead Testing Complete",
  "HV Cable Pressure Test Complete",
  "Control Cable/Comms Cable Tested",
  "Mech Pressure Testing Complete",
  "Flushing Complete",
  "Water Quality Report",
  "Asset L2 ACC Checklist Complete",
  "Asset Vendor Dead Testing Complete",
  "Panel White Gloved",
  "Room Ready Checklist",
];

export function tagTemplateId(level: Level) {
  return `fieldtrack-tag-requirements:${level}`;
}

export function taskTagChecksheets(
  sheets: readonly ChecksheetInstance[],
  assetId: string,
  level?: Level,
) {
  return sheets.filter(
    (sheet) =>
      sheet.assetId === assetId &&
      (!level || sheet.level === level) &&
      (sheet.raciAssignment ||
        (sheet.level && sheet.templateId === tagTemplateId(sheet.level))),
  );
}

export function initialTagSteps(level: Level): ChecksheetRequirement[] {
  if (level !== "L2") return [];
  return l2Steps.map((requirement, index) => ({
    id: `l2-step-${index + 1}`,
    requirement,
    required: true,
  }));
}

export function applicableChecks(
  sheet: Pick<ChecksheetInstance, "requirements" | "responses">,
) {
  const results = new Map(sheet.responses.map((r) => [r.stepId, r.result]));
  const required = sheet.requirements.filter((step) => step.required);
  const excluded = required.filter(
    (step) => results.get(step.id) === "not-applicable",
  ).length;
  return {
    passed: required.filter((step) => results.get(step.id) === "passed").length,
    applicable: required.length - excluded,
    excluded,
  };
}

export function publishedTagTemplate(
  state: ProjectChecksheetState,
  level: Level,
) {
  return state.templates.find(
    (template) => template.id === tagTemplateId(level),
  );
}

export function stepChanges(
  before: ChecksheetRequirement[],
  after: ChecksheetRequirement[],
) {
  const previous = new Map(before.map((s) => [s.id, s]));
  const current = new Set(after.map((s) => s.id));
  const kept = before.filter((s) => current.has(s.id)).map((s) => s.id);
  const ordered = after.filter((s) => previous.has(s.id)).map((s) => s.id);
  return {
    added: after.filter((s) => !previous.has(s.id)).map((s) => s.requirement),
    edited: after
      .filter((s) => previous.has(s.id) && !sameStep(previous.get(s.id)!, s))
      .map((s) => s.requirement),
    removed: before.filter((s) => !current.has(s.id)).map((s) => s.requirement),
    reordered: kept.some((id, i) => id !== ordered[i]),
  };
}
function sameStep(a: ChecksheetRequirement, b: ChecksheetRequirement) {
  return (Object.keys({ ...a, ...b }) as (keyof ChecksheetRequirement)[]).every(
    (key) => a[key] === b[key],
  );
}
export function sameSteps(
  a: ChecksheetRequirement[],
  b: ChecksheetRequirement[],
) {
  return (
    a.length === b.length && a.every((step, index) => sameStep(step, b[index]))
  );
}
