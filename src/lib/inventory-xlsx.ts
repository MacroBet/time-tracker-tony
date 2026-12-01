import { readReferenceWorksheet } from "./asset-xlsx";
import { assetSchema, type Asset } from "./commissioning";
import { inventoryFingerprint } from "./inventory-batch";

/** Source rows may share a name; a QCx flag never specifies which levels apply. */
export async function readInventoryWorkbook(
  bytes: Uint8Array,
  projectId: string,
) {
  const { sheet, rows } = readReferenceWorksheet(bytes, "Simplified list");
  const headers = rows[0]?.values ?? [];
  const columns = [
    "Commissionable Asset",
    "Product/System",
    "Location / Area",
    "Discipline",
    "FR Zone",
    "Room",
  ].map((label) => {
    const index = headers.indexOf(label);
    if (index === -1 || headers.lastIndexOf(label) !== index)
      throw Error("Missing or repeated inventory column: " + label);
    return index;
  });
  const assets: Asset[] = [];
  const notes: number[] = [];
  const occurrences = new Map<string, number>();
  for (const { row, values } of rows.slice(1)) {
    const [name, equipmentType, area, discipline, phase, room] = columns.map(
      (c) => values[c]?.trim() ?? "",
    );
    if (!equipmentType && !area && !discipline && !phase && !room) {
      notes.push(row);
      continue;
    }
    const raw = {
      name,
      equipmentType,
      area,
      discipline,
      phase,
      location: room,
    };
    const identity = JSON.stringify([
      projectId,
      sheet,
      name,
      equipmentType,
      area,
      discipline,
      phase,
      room,
    ]);
    const n = (occurrences.get(identity) ?? 0) + 1;
    occurrences.set(identity, n);
    const id =
      "inventory-" + (await inventoryFingerprint([identity, n])).slice(0, 32);
    const result = assetSchema.safeParse({ id, ...raw, levels: [] });
    if (!result.success)
      throw Error(
        `Inventory row ${row}: ${result.error.issues.map((i) => i.path.join(".") + " " + i.message).join(", ")}`,
      );
    assets.push(result.data);
  }
  if (!assets.length) throw Error("The Simplified list has no equipment rows.");
  return { assets, notes };
}
