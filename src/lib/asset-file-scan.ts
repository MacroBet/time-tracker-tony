export type AssetScanDiagnostic = {
  severity: "error" | "warning";
  location: string;
  message: string;
  count?: number;
};

export type AssetFileScan<T> = {
  data: T | null;
  diagnostics: AssetScanDiagnostic[];
};

const detailLimit = 100;

/** Keep both severities visible and remember findings omitted from the table. */
export class AssetScanDiagnostics {
  private readonly details: AssetScanDiagnostic[] = [];
  private readonly counts = { error: 0, warning: 0 };

  add(issue: AssetScanDiagnostic) {
    if (++this.counts[issue.severity] <= detailLimit) this.details.push(issue);
  }

  addAll(issues: Iterable<AssetScanDiagnostic>) {
    for (const issue of issues) this.add(issue);
  }

  get hasErrors() {
    return this.counts.error > 0;
  }

  list(): AssetScanDiagnostic[] {
    const result = [...this.details];
    for (const severity of ["error", "warning"] as const) {
      const count = this.counts[severity] - detailLimit;
      if (count > 0)
        result.push({
          severity,
          count,
          location: "File",
          message: `${count.toLocaleString("en-GB")} more ${severity}${count === 1 ? "" : "s"}. Showing the first ${detailLimit}.`,
        });
    }
    return result;
  }
}

export function scanError(
  error: unknown,
  location = "File",
): AssetScanDiagnostic {
  return {
    severity: "error",
    location,
    message: error instanceof Error ? error.message : String(error),
  };
}

export function jsonScanError(
  error: unknown,
  source: string,
): AssetScanDiagnostic {
  const message = error instanceof Error ? error.message : "";
  const reportedLine = /\bline (\d+) column \d+(?:\)| of the JSON data)$/i.exec(
    message,
  )?.[1];
  const reportedPosition =
    /\bposition (\d+)(?:$| \(line \d+ column \d+\)$)/i.exec(message)?.[1];
  let position = reportedPosition ? Number(reportedPosition) : undefined;
  if (position === undefined && /unexpected end of json/i.test(message))
    position = source.length;
  if (position === undefined && !reportedLine) {
    // Some engines report a token and excerpt in place of an offset.
    const context =
      /^Unexpected token '([\s\S]+?)', (?:\.\.\.)?"([\s\S]*)"(?:\.\.\.)? is not valid JSON$/.exec(
        message,
      );
    if (context) {
      const [, token, excerpt] = context;
      const excerptStart = source.indexOf(excerpt);
      const tokenStart = excerpt.indexOf(token);
      if (
        excerptStart >= 0 &&
        excerptStart === source.lastIndexOf(excerpt) &&
        tokenStart >= 0 &&
        !/[\r\n]/.test(excerpt.slice(tokenStart, excerpt.lastIndexOf(token)))
      )
        position = excerptStart + tokenStart;
    }
  }
  const line =
    reportedLine ??
    (position === undefined
      ? undefined
      : source.slice(0, position).split(/\r\n|\r|\n/).length);
  return scanError(
    "Invalid JSON. Check the quotes, commas and brackets.",
    line ? `Line ${line}` : "File",
  );
}

const referenceFields = [
  "id",
  "clientAssetId",
  "programmeId",
  "programmeActivityId",
  "parentAssetId",
  "deliveryActivityId",
  "activityId",
];

export function scanAssetFields(
  fields: Readonly<Record<string, unknown>>,
  location: string,
  seenIds?: Map<string, string>,
  primaryKey = "id",
): AssetScanDiagnostic[] {
  const diagnostics: AssetScanDiagnostic[] = [];
  const identity = fields[primaryKey];
  if (seenIds && typeof identity === "string" && identity.trim()) {
    const key = identity.trim();
    const first = seenIds.get(key);
    if (first) {
      const noun = primaryKey === "activityId" ? "activity" : "asset";
      diagnostics.push(
        scanError(
          `Duplicate ${noun} IDs. The first occurrence is at ${first}. Use a unique ${primaryKey} for each record.`,
          location,
        ),
      );
    } else seenIds.set(key, location);
  }
  for (const field of referenceFields) {
    const value = fields[field];
    if (typeof value !== "string" || !value.trim().endsWith(".")) continue;
    diagnostics.push({
      severity: "warning",
      location,
      message: `${field} ends with a full stop. Check that the punctuation is part of the identifier.`,
    });
  }
  return diagnostics;
}
