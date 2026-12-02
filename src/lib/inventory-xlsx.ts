import {
  AssetScanDiagnostics,
  scanError,
  type AssetFileScan,
} from "./asset-file-scan";
import { readReferenceWorksheet } from "./asset-xlsx";
import type { Asset } from "./commissioning";
import {
  inventoryAssetSchema,
  inventoryFingerprint,
  type InventoryScanData,
} from "./inventory-batch";

const sourceColumns = {
  name: "Commissionable Asset",
  equipmentType: "Product/System",
  area: "Location / Area",
  discipline: "Discipline",
  phase: "FR Zone",
  location: "Room",
} as const;

/** Source rows may share a name; a QCx flag never specifies which levels apply. */
export async function scanInventoryWorkbook(
  bytes: Uint8Array,
  projectId: string,
  existingAssets: readonly Pick<Asset, "id" | "name">[] = [],
): Promise<AssetFileScan<InventoryScanData>> {
  let worksheet: ReturnType<typeof readReferenceWorksheet>;
  try {
    worksheet = readReferenceWorksheet(bytes, "Simplified list");
  } catch (error) {
    return { data: null, diagnostics: [scanError(error)] };
  }
  const { sheet, rows } = worksheet;
  const [header, ...records] = rows;
  if (!header)
    return {
      data: null,
      diagnostics: [scanError("The Simplified list has no column headings.")],
    };

  const diagnostics = new AssetScanDiagnostics();
  const columns = Object.values(sourceColumns).map((label) => {
    const index = header.values.indexOf(label);
    if (index === -1) {
      diagnostics.add(
        scanError(
          `The ${label} column is missing. Add this heading.`,
          `Row ${header.row}`,
        ),
      );
    } else if (header.values.lastIndexOf(label) !== index) {
      diagnostics.add(
        scanError(
          `The ${label} column is repeated. Keep one heading.`,
          `Row ${header.row}`,
        ),
      );
    }
    return index;
  });
  if (diagnostics.hasErrors)
    return { data: null, diagnostics: diagnostics.list() };

  const assets: Asset[] = [];
  const notes: number[] = [];
  const occurrences = new Map<string, { firstRow: number; count: number }>();
  const existingIds = new Set(existingAssets.map((asset) => asset.id));
  const existingNames = new Set(
    existingAssets.map((asset) => asset.name.trim().toLowerCase()),
  );
  let previousRow = header.row;
  for (const { row, values } of records) {
    const location = `Row ${row}`;
    if (row > previousRow + 1) {
      const start = previousRow + 1;
      const end = row - 1;
      diagnostics.add({
        severity: "warning",
        location: start === end ? `Row ${start}` : `Rows ${start}–${end}`,
        message:
          start === end
            ? "Blank row will be skipped."
            : "Blank rows will be skipped.",
      });
    }
    previousRow = row;

    const [name, equipmentType, area, discipline, phase, room] = columns.map(
      (c) => values[c]?.trim() ?? "",
    );
    if (!equipmentType && !area && !discipline && !phase && !room) {
      notes.push(row);
      diagnostics.add({
        severity: "warning",
        location,
        message:
          "Row has no equipment details and will be skipped. Add Product/System if this row belongs in the inventory.",
      });
      continue;
    }
    if (name.endsWith(".")) {
      diagnostics.add({
        severity: "warning",
        location,
        message:
          "Commissionable Asset ends with a full stop. Check that the punctuation is part of the name.",
      });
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
    const first = occurrences.get(identity);
    if (first) {
      diagnostics.add({
        severity: "warning",
        location,
        message: `Possible duplicate of row ${first.firstRow}. Confirm that the rows represent separate assets.`,
      });
    }
    const n = (first?.count ?? 0) + 1;
    occurrences.set(identity, { firstRow: first?.firstRow ?? row, count: n });
    const id =
      "inventory-" + (await inventoryFingerprint([identity, n])).slice(0, 32);
    const result = inventoryAssetSchema.safeParse({ id, ...raw, levels: [] });
    if (!result.success) {
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof typeof sourceColumns;
        const label = sourceColumns[key] ?? "Equipment";
        const message =
          (key === "name" && !name) ||
          (key === "equipmentType" && !equipmentType)
            ? `${label} is blank. Enter a value.`
            : `${label}. ${issue.message}.`;
        diagnostics.add(scanError(message, location));
      }
      continue;
    }
    if (!existingIds.has(id) && existingNames.has(name.toLowerCase())) {
      diagnostics.add(
        scanError(
          "This name matches an existing asset with a different internal ID. Verify its identity in the register before importing.",
          location,
        ),
      );
    }
    assets.push(result.data);
  }
  if (!assets.length && !diagnostics.hasErrors)
    diagnostics.add(scanError("The Simplified list has no equipment rows."));
  return {
    data: diagnostics.hasErrors ? null : { assets, notes },
    diagnostics: diagnostics.list(),
  };
}

export async function readInventoryWorkbook(
  bytes: Uint8Array,
  projectId: string,
) {
  const scan = await scanInventoryWorkbook(bytes, projectId);
  if (!scan.data) {
    const issue = scan.diagnostics.find((item) => item.severity === "error");
    throw Error(
      issue
        ? `${issue.location}. ${issue.message}`
        : "The inventory workbook could not be read.",
    );
  }
  return scan.data;
}
