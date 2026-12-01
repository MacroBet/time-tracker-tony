import { readReferenceWorksheet } from "./asset-xlsx";
import { BIM_STATUSES, bimStatusLabels, type BimGroup } from "./bim-progress";

export function parseBimWorkbook(bytes: Uint8Array) {
  const { rows } = readReferenceWorksheet(bytes);
  const at = rows.findIndex(
    ({ values }) =>
      values.includes("Asset Attribute Type") &&
      values.includes("Classification"),
  );
  if (at < 0)
    throw Error(
      "Choose the BIM progress workbook with its asset attribute table.",
    );
  const headers = rows[at].values.map((v) => v.toLowerCase().trim());
  const columns = [
    "Asset Attribute Type",
    "Attribute Group",
    "Classification",
    "# of Asset Attributes",
    ...BIM_STATUSES.map((k) => "# of " + bimStatusLabels[k]),
  ].map((label) => {
    const index = headers.indexOf(label.toLowerCase());
    if (index < 0 || headers.lastIndexOf(label.toLowerCase()) !== index)
      throw Error("Missing or repeated BIM column: " + label);
    return index;
  });
  const result: BimGroup[] = [];
  for (const { row, values } of rows.slice(at + 1)) {
    const fields = columns.map((index) => values[index] ?? "");
    if (fields.every((v) => !v)) continue;
    const [label, group, classification, ...counts] = fields;
    const type = /^(?:core)(?: asset attributes)?$/i.test(label)
      ? "Core"
      : /^(?:non[- ]core)(?: asset attributes)?$/i.test(label)
        ? "Non-core"
        : undefined;
    if (!type || !group || !classification)
      throw Error(`Row ${row} needs a type, group and classification.`);
    if (counts.some((n) => !/^\d+(?:\.0+)?$/.test(n) || Number(n) > 10_000_000))
      throw Error(
        `Row ${row} needs a saved whole number in each count column.`,
      );
    const [total, notStarted, inReview, rejected, approved] =
      counts.map(Number);
    if (notStarted + inReview + rejected + approved > total)
      throw Error(`Row ${row}: the four status counts exceed the total.`);
    result.push({
      type,
      group,
      classification,
      total,
      notStarted,
      inReview,
      rejected,
      approved,
    });
  }
  if (!result.length)
    throw Error("There are no attribute groups in this workbook.");
  return result;
}
