import { assetSchema, type Asset, type Commissioning } from "./commissioning";
import {
  registerImportSchema,
  type RegisterImport,
} from "./commissioning-import";
import {
  AssetScanDiagnostics,
  jsonScanError,
  scanAssetFields,
  scanError,
  type AssetFileScan,
} from "./asset-file-scan";

export const ASSET_CSV_COLUMNS = [
  "id",
  "name",
  "equipmentType",
  "location",
  "phase",
  "floor",
  "area",
  "discipline",
  "parentAssetId",
  "serialNumber",
  "owner",
  "vendor",
  "clientSupplied",
  "levels",
  "deliveryActivityId",
  "expectedDelivery",
  "levelActivities",
  "programmeId",
  "clientAssetId",
  "programmeActivityId",
] as const;

// Excel interprets leading formula characters even in quoted cells. Prefix them
// (and existing apostrophes) reversibly so downloaded registers remain data.
const formulaLike = /^(?:\s*[=+\-@]|['\t\r\n])/;
function encodeCell(value: string): string {
  const safe = formulaLike.test(value) ? `'${value}` : value;
  return `"${safe.replaceAll('"', '""')}"`;
}
function decodeCell(value: string): string {
  return value.startsWith("'") && formulaLike.test(value.slice(1))
    ? value.slice(1)
    : value;
}

export function exportAssetCsv(assets: Asset[], programmeId?: string): string {
  return [
    ASSET_CSV_COLUMNS.join(","),
    ...assets.map((asset) =>
      ASSET_CSV_COLUMNS.map((column) => {
        const value = column === "programmeId" ? programmeId : asset[column];
        return encodeCell(
          column === "levels"
            ? asset.levels.join(";")
            : column === "levelActivities"
              ? value
                ? JSON.stringify(value)
                : ""
              : value === undefined || value === null
                ? ""
                : String(value),
        );
      }).join(","),
    ),
  ].join("\r\n");
}

export function exportRegisterJson(
  state: Pick<Commissioning, "assets" | "schedule" | "programmeId">,
): string {
  return JSON.stringify(
    {
      assets: state.assets,
      schedule: state.schedule,
      programmeId: state.programmeId,
    },
    null,
    2,
  );
}

function csvRows(text: string) {
  if (text.length > 8 * 1024 * 1024)
    throw new Error("Maximum file size is 8 MB.");
  const input = text.replace(/^\uFEFF/, "");
  const table: string[][] = [];
  const sourceRows: number[] = [];
  const endRows: number[] = [];
  let row: string[] = [];
  let hasValues = false;
  let cell = "";
  let quoted = false;
  let closedQuote = false;
  let line = 1;
  let rowStart = 1;
  let finalRow = 0;
  function endCell() {
    if (cell.trim() !== "") hasValues = true;
    // One extra cell is enough to preserve a width error and bound storage.
    if (row.length <= ASSET_CSV_COLUMNS.length) row.push(decodeCell(cell));
    cell = "";
    closedQuote = false;
  }
  function endRow() {
    endCell();
    finalRow = line;
    if (hasValues) {
      table.push(row);
      sourceRows.push(rowStart);
      endRows.push(line);
    }
    row = [];
    hasValues = false;
    if (table.length > 10001)
      throw new Error("Maximum 10,000 assets per import.");
  }
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"') {
        if (input[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          quoted = false;
          closedQuote = true;
        }
      } else {
        cell += char;
        if (char === "\n" || (char === "\r" && input[i + 1] !== "\n")) line++;
      }
    } else if (char === ",") endCell();
    else if (char === "\r" || char === "\n") {
      endRow();
      rowStart = ++line;
      if (char === "\r" && input[i + 1] === "\n") i++;
    } else if (char === '"' && cell === "" && !closedQuote) quoted = true;
    else {
      if (closedQuote || char === '"')
        throw new Error(`Invalid CSV quoting at line ${line}.`);
      cell += char;
    }
  }
  if (quoted) throw new Error(`Unclosed quoted CSV field at line ${rowStart}.`);
  if (cell || row.length || closedQuote) endRow();
  return { table, sourceRows, endRows, finalRow };
}

function requireAssetData(
  scan: AssetFileScan<RegisterImport>,
  format: "CSV" | "XLSX",
): RegisterImport {
  if (scan.data) return scan.data;
  const first = scan.diagnostics.find((issue) => issue.severity === "error");
  const row = /^(?:Line|Row) (\d+)$/.exec(first?.location ?? "")?.[1];
  throw new Error(
    `${row ? `${format} row ${row}: ` : ""}${first?.message ?? "No assets found."}`,
  );
}

/** Missing optional columns preserve existing fields; an explicitly blank cell clears them. */
export function parseAssetCsv(
  text: string,
  existingAssets: Asset[] = [],
): RegisterImport {
  return requireAssetData(scanAssetCsv(text, existingAssets), "CSV");
}

function scanAssetCsv(
  text: string,
  existingAssets: Asset[],
): AssetFileScan<RegisterImport> {
  try {
    const { table, sourceRows, endRows, finalRow } = csvRows(text);
    return scanAssetRows(
      table,
      existingAssets,
      sourceRows,
      "CSV",
      endRows,
      finalRow,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    const line = /\bat line (\d+)\.$/.exec(message)?.[1];
    return {
      data: null,
      diagnostics: [
        line
          ? scanError(message.replace(/ at line \d+\.$/, "."), `Line ${line}`)
          : scanError(error),
      ],
    };
  }
}

/** Shared table validation for CSV and XLSX. Each row keeps its original coordinate. */
export function scanAssetRows(
  table: string[][],
  existingAssets: Asset[],
  sourceRows: readonly number[],
  format: "CSV" | "XLSX" = "CSV",
  endRows = sourceRows,
  finalRow = endRows.at(-1) ?? 0,
): AssetFileScan<RegisterImport> {
  const [rawHeaders, ...rows] = table;
  const diagnostics = new AssetScanDiagnostics();
  const coordinate = format === "CSV" ? "Line" : "Row";
  const location = (index: number) =>
    `${coordinate} ${sourceRows[index] ?? index + 1}`;
  function recordBlankRows(first: number, last: number) {
    if (first > last) return;
    const single = first === last;
    diagnostics.add({
      severity: "warning",
      location: single
        ? `${coordinate} ${first}`
        : `${coordinate}s ${first}–${last}`,
      message: single ? "Blank row skipped." : "Blank rows skipped.",
    });
  }
  if (rows.length > 10000)
    return {
      data: null,
      diagnostics: [scanError("Maximum 10,000 assets per import.")],
    };
  if (!rawHeaders || !rows.length)
    return {
      data: null,
      diagnostics: [
        scanError(`${format} needs a header and at least one asset.`),
      ],
    };
  const headers = rawHeaders.map((h) => h.trim());
  if (new Set(headers).size !== headers.length)
    diagnostics.add(
      scanError(
        `Duplicate ${format} column names. Give each column a unique heading.`,
        location(0),
      ),
    );
  for (const header of new Set(headers))
    if (!(ASSET_CSV_COLUMNS as readonly string[]).includes(header))
      diagnostics.add(
        scanError(
          `Unknown ${format} column: ${header.length > 100 ? `${header.slice(0, 100)}…` : header || "(blank)"}. Use the asset template headings.`,
          location(0),
        ),
      );
  for (const required of ["id", "name", "equipmentType", "levels"])
    if (!headers.includes(required))
      diagnostics.add(
        scanError(
          `Missing required ${format} column: ${required}.`,
          location(0),
        ),
      );
  if (diagnostics.hasErrors)
    return { data: null, diagnostics: diagnostics.list() };

  const existing = new Map(existingAssets.map((a) => [a.id, a]));
  const seenIds = new Map<string, string>();
  let programme: { value: string; location: string } | undefined;
  const assets: Asset[] = [];
  for (const [index, row] of rows.entries()) {
    const position = index + 1;
    const at = location(position);
    const sourceRow = sourceRows[position] ?? position + 1;
    const firstBlank = (endRows[position - 1] ?? position) + 1;
    recordBlankRows(firstBlank, sourceRow - 1);
    if (row.length !== headers.length) {
      const actual =
        row.length > ASSET_CSV_COLUMNS.length
          ? `more than ${ASSET_CSV_COLUMNS.length}`
          : row.length;
      diagnostics.add(
        scanError(
          `This row has ${actual} cells; expected ${headers.length}. Check the separators and column headings.`,
          at,
        ),
      );
      continue;
    }
    const fields = Object.fromEntries(headers.map((h, i) => [h, row[i]]));
    diagnostics.addAll(scanAssetFields(fields, at, seenIds));
    const id = fields.id.trim();
    const { programmeId, ...assetFields } = fields;
    const programmeValue = programmeId?.trim();
    if (programmeValue) {
      if (programmeValue.length > 150)
        diagnostics.add(
          scanError("programmeId must contain at most 150 characters.", at),
        );
      if (!programme) programme = { value: programmeValue, location: at };
      else if (programmeValue !== programme.value)
        diagnostics.add(
          scanError(
            `The file contains more than one programme ID. This value differs from ${programme.location}. Use one programme ID per file.`,
            at,
          ),
        );
    }

    const saved = existing.get(id);
    const asset: Record<string, unknown> = {
      ...saved,
      ...assetFields,
      id,
      levels: fields.levels
        .split(";")
        .map((v) => v.trim())
        .filter(Boolean),
    };
    for (const optional of [
      "clientAssetId",
      "programmeActivityId",
      "discipline",
      "parentAssetId",
      "serialNumber",
      "owner",
      "vendor",
      "phase",
      "floor",
      "area",
    ] as const) {
      if (
        optional in fields &&
        !fields[optional].trim() &&
        saved?.[optional] === undefined
      )
        delete asset[optional];
    }
    for (const optional of ["deliveryActivityId", "expectedDelivery"])
      if (optional in fields)
        asset[optional] = fields[optional].trim() || undefined;

    if ("clientSupplied" in fields) {
      const value = fields.clientSupplied.trim().toLowerCase();
      if (value && value !== "true" && value !== "false") {
        diagnostics.add(
          scanError(
            "clientSupplied must be true, false or blank (unclassified).",
            at,
          ),
        );
        delete asset.clientSupplied;
      } else
        asset.clientSupplied =
          value === ""
            ? saved?.clientSupplied === undefined
              ? undefined
              : null
            : value === "true";
    }
    if ("levelActivities" in fields) {
      try {
        asset.levelActivities = fields.levelActivities.trim()
          ? JSON.parse(fields.levelActivities)
          : undefined;
      } catch {
        diagnostics.add(
          scanError("levelActivities must be a JSON object.", at),
        );
        delete asset.levelActivities;
      }
    }
    const result = assetSchema.safeParse(asset);
    if (result.success) assets.push(result.data);
    else
      for (const issue of result.error.issues) {
        const field = issue.path.join(".");
        const value = fields[field];
        diagnostics.add(
          scanError(
            typeof value === "string" &&
              !value.trim() &&
              ["id", "name", "equipmentType"].includes(field)
              ? `${field} is blank. Enter a value.`
              : `${field}: ${issue.message}`,
            at,
          ),
        );
      }
  }
  recordBlankRows((endRows.at(-1) ?? table.length) + 1, finalRow);
  return {
    data: diagnostics.hasErrors
      ? null
      : {
          assets,
          schedule: [],
          ...(programme ? { programmeId: programme.value } : {}),
        },
    diagnostics: diagnostics.list(),
  };
}

export function parseAssetRows(
  table: string[][],
  existingAssets: Asset[] = [],
): RegisterImport {
  return requireAssetData(
    scanAssetRows(
      table,
      existingAssets,
      table.map((_, index) => index + 1),
    ),
    "CSV",
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function inheritSavedAssetFields(input: unknown, existingAssets: Asset[]) {
  if (!isRecord(input) || !Array.isArray(input.assets)) return input;
  const existing = new Map(existingAssets.map((asset) => [asset.id, asset]));
  return {
    ...input,
    assets: input.assets.map((row: unknown) => {
      if (!isRecord(row)) return row;
      const saved = existing.get(
        typeof row.id === "string" ? row.id.trim() : "",
      );
      if (!saved) return row;
      // Preserve omitted metadata before schema defaults are applied.
      const fields = Object.fromEntries(
        Object.entries(saved).filter(
          ([key]) => !["id", "name", "equipmentType", "levels"].includes(key),
        ),
      );
      return { ...fields, ...row };
    }),
  };
}

function jsonPath(parts: PropertyKey[]) {
  return (
    parts.reduce<string>(
      (path, part) =>
        typeof part === "number"
          ? `${path}[${part}]`
          : `${path ? `${path}.` : ""}${String(part)}`,
      "",
    ) || "File"
  );
}

export function scanRegisterFile(
  name: string,
  text: string,
  existingAssets: Asset[] = [],
): AssetFileScan<RegisterImport> {
  const filename = name.toLowerCase();
  if (filename.endsWith(".csv")) return scanAssetCsv(text, existingAssets);
  if (!filename.endsWith(".json"))
    return {
      data: null,
      diagnostics: [scanError("Choose an exported .csv or .json register.")],
    };
  if (text.length > 8 * 1024 * 1024)
    return {
      data: null,
      diagnostics: [scanError("Maximum file size is 8 MB.")],
    };

  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch (error) {
    return { data: null, diagnostics: [jsonScanError(error, text)] };
  }

  const diagnostics = new AssetScanDiagnostics();
  if (isRecord(input)) {
    for (const [collection, maximum] of [
      ["assets", 10000],
      ["schedule", 15000],
    ] as const) {
      const records = input[collection];
      if (Array.isArray(records) && records.length > maximum)
        diagnostics.add(
          scanError(
            `Maximum ${maximum.toLocaleString("en-GB")} records per import.`,
            collection,
          ),
        );
    }
    if (diagnostics.hasErrors)
      return { data: null, diagnostics: diagnostics.list() };
    diagnostics.addAll(
      scanAssetFields({ programmeId: input.programmeId }, "programmeId"),
    );
    for (const [collection, key] of [
      ["assets", "id"],
      ["schedule", "activityId"],
    ] as const) {
      const records = input[collection];
      if (!Array.isArray(records)) continue;
      const seen = new Map<string, string>();
      records.forEach((row: unknown, index) => {
        if (isRecord(row))
          diagnostics.addAll(
            scanAssetFields(row, `${collection}[${index}]`, seen, key),
          );
      });
    }
  }
  const result = registerImportSchema.safeParse(
    inheritSavedAssetFields(input, existingAssets),
  );
  if (!result.success)
    for (const issue of result.error.issues)
      diagnostics.add(scanError(issue.message, jsonPath(issue.path)));
  return {
    data: result.success && !diagnostics.hasErrors ? result.data : null,
    diagnostics: diagnostics.list(),
  };
}

export function parseRegisterFile(
  name: string,
  text: string,
  existingAssets: Asset[] = [],
): RegisterImport {
  if (name.toLowerCase().endsWith(".csv"))
    return parseAssetCsv(text, existingAssets);
  if (name.toLowerCase().endsWith(".json"))
    return registerImportSchema.parse(
      inheritSavedAssetFields(JSON.parse(text), existingAssets),
    );
  throw new Error("Choose an exported .csv or .json register.");
}
