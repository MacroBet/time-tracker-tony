import { readReferenceWorksheet, XLSX_LIMITS } from "./asset-xlsx";
import { LEVELS, type Level } from "./commissioning";
import type { EquipmentRaciDraft } from "./equipment-raci";

function columnName(index: number) {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  }
  return name;
}

export async function readEquipmentRaciWorkbook(file: File) {
  if (file.size > XLSX_LIMITS.fileBytes)
    throw Error("Maximum workbook size is 8 MB.");
  const { sheet, rows } = readReferenceWorksheet(
    new Uint8Array(await file.arrayBuffer()),
    "LLE Responsibility Matrix",
  );
  const at = rows.findIndex(
    ({ values }) =>
      values.includes("Item") &&
      values.includes("Procurement Method") &&
      values.includes("RFP Ref"),
  );
  if (at < 1)
    throw Error("The equipment headings or commissioning stages are missing.");
  const headers = rows[at].values;
  const itemIndex = headers.indexOf("Item");
  const groups = rows[at - 1].values;
  const excluded = new Set<string>();
  const stages = groups.flatMap((stage, col) => {
    if (!stage || col <= headers.indexOf("Procurement Method")) return [];
    const match = /^(?:Level\s+|L)([1-6](?:A|B)?)(?=\s|$)/i.exec(stage.trim());
    if (!match) {
      excluded.add(stage);
      return [];
    }
    const label = headers[col];
    if (!label)
      throw Error(
        `The requirement heading is missing at ${columnName(col)}${rows[at].row}.`,
      );
    const variant =
      match[1] === "1"
        ? /\b(RT|OT)\b/i.exec(stage)?.[1]?.toUpperCase()
        : undefined;
    const level = ("L" +
      match[1].toUpperCase() +
      (variant ? "-" + variant : "")) as Level;
    if (!LEVELS.includes(level))
      throw Error(`Unsupported commissioning stage: ${stage}.`);
    return [{ level, stage, col, label }];
  });
  if (!stages.length)
    throw Error("No commissioning stages were found in this matrix.");
  const profiles: EquipmentRaciDraft[] = [];
  let unassigned = 0;
  for (const { row, values } of rows.slice(at + 1)) {
    const equipmentType = values[itemIndex]?.trim();
    if (!equipmentType) throw Error(`Row ${row} needs an equipment type.`);
    const tags: EquipmentRaciDraft["tags"] = [];
    for (const { level, stage, col, label } of stages) {
      const party = values[col]?.trim();
      if (!party) {
        unassigned++;
        continue;
      }
      let tag = tags.find((t) => t.level === level);
      if (!tag) {
        tag = { level, steps: [] };
        tags.push(tag);
      }
      const cell = columnName(col) + row;
      tag.steps.push({
        id: "matrix-" + cell,
        requirement: label,
        required: !/^(?:n\/?a|not applicable)$/i.test(party),
        sourceRef: `${sheet}!${cell} · ${stage}`,
        item: stage,
        sourceResponsibility: party,
      });
    }
    if (!tags.length)
      throw Error(`Row ${row} contains no tag responsibilities.`);
    profiles.push({ equipmentType, tags });
  }
  if (
    !profiles.length ||
    new Set(profiles.map((p) => p.equipmentType.toLowerCase())).size !==
      profiles.length
  )
    throw Error("Use one row per distinct equipment type.");
  const warnings = [
    "Source parties are retained on each step. Confirm the responsible person and approver before applying a profile.",
  ];
  if (stages.some((s) => s.level === "L1-OT"))
    warnings.push(
      "The factory red tag (L1-RT) and integrator orange tag (L1-OT) each have a separate checklist and sign-off.",
    );
  if (excluded.size)
    warnings.push(`Outside the tag checklist: ${[...excluded].join(", ")}.`);
  if (unassigned)
    warnings.push(
      `${unassigned} blank responsibility cells were omitted. Review applicability before publishing.`,
    );
  return { profiles, warnings };
}
