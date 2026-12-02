"use client";

import { useId, useRef, useState } from "react";
import { toast } from "sonner";
import { apiRequest } from "@/lib/api-client";
import type { AssetFileScan, AssetScanDiagnostic } from "@/lib/asset-file-scan";
import {
  ASSET_CSV_COLUMNS,
  exportAssetCsv,
  scanRegisterFile,
} from "@/lib/asset-transfer";
import type { Commissioning } from "@/lib/commissioning";
import type { RegisterImport } from "@/lib/commissioning-import";
import {
  inventoryApplySchema,
  inventoryFingerprint,
  inventoryFileIdentity,
  scanInventoryJson,
  type InventoryApply,
  type InventoryScanData,
} from "@/lib/inventory-batch";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";
import { FieldSelect } from "./ui/field-select";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

type ImportType = "register" | "inventory";

type TransferCommand =
  | { action: "import"; data: RegisterImport }
  | { action: "inventory-apply"; data: InventoryApply }
  | { action: "inventory-restore"; data: { batchId: string } };

type TransferPreview = {
  changes: string[];
  errors: string[];
  assets: number;
  schedule: number;
  programmeId?: string;
  insertedCount?: number;
  removedCount?: number;
};

type TransferPlan = TransferCommand & TransferPreview & { version: number };

const IMPORT_TYPES = [
  { value: "register", label: "Asset register" },
  { value: "inventory", label: "Add-only inventory" },
];
const EXCEL_MIME_TYPE =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

async function readWorkbook(
  buffer: ArrayBuffer,
  projectId: string,
  existingAssets: { id: string; name: string }[],
): Promise<AssetFileScan<InventoryScanData>> {
  const worker = new Worker(
    new URL("../../lib/inventory-xlsx.worker.ts", import.meta.url),
  );
  try {
    return await new Promise((resolve, reject) => {
      worker.onmessage = (event) =>
        event.data.error
          ? reject(new Error(event.data.error))
          : resolve(event.data.result);
      worker.onerror = () =>
        reject(new Error("The inventory workbook could not be opened."));
      worker.postMessage({ buffer, projectId, existingAssets }, [buffer]);
    });
  } finally {
    worker.terminate();
  }
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function AssetTransferControls({
  projectId,
  state,
  inventoryOnly = false,
  onAssetImported,
}: {
  projectId: string;
  state: Commissioning;
  inventoryOnly?: boolean;
  onAssetImported?: (assetId: string) => void;
}) {
  const { isOnline, mutate, refreshData } = useApp();
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [operation, setOperation] = useState<"import" | "export">("import");
  const [kind, setKind] = useState<ImportType>(
    inventoryOnly ? "inventory" : "register",
  );
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [diagnostics, setDiagnostics] = useState<AssetScanDiagnostic[] | null>(
    null,
  );
  const [projectError, setProjectError] = useState("");
  const [plan, setPlan] = useState<TransferPlan | null>(null);
  const [reason, setReason] = useState("");
  const register = kind === "register";
  const endpoint = `/api/projects/${projectId}/commissioning`;

  function clearReview() {
    setDiagnostics(null);
    setProjectError("");
    setPlan(null);
    setReason("");
  }

  function clearFile() {
    clearReview();
    setFile(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function review(command: TransferCommand) {
    try {
      const result = await apiRequest<TransferPreview>(endpoint, {
        method: "PATCH",
        body: JSON.stringify({
          ...command,
          version: state.version,
          preview: true,
          reason: "Review project changes before saving",
        }),
      });
      setPlan({ ...command, ...result, version: state.version });
    } catch (error) {
      setProjectError(
        error instanceof Error
          ? error.message
          : "The project could not be checked. Try again.",
      );
    }
  }

  async function scan() {
    if (!file || busy || !isOnline) return;
    clearReview();
    setBusy(true);
    setScanning(true);
    try {
      const extension = file.name.split(".").at(-1)?.toLowerCase();
      const workbook = extension === "xlsx";
      const limit = register || workbook ? 8 : 4;
      if (file.size > limit * 1024 * 1024)
        throw new Error(
          `The file exceeds ${limit} MiB. Choose a smaller file.`,
        );
      if (register) {
        const result = workbook
          ? (await import("@/lib/asset-xlsx")).scanAssetXlsx(
              new Uint8Array(await file.arrayBuffer()),
              state.assets,
            )
          : scanRegisterFile(file.name, await file.text(), state.assets);
        setDiagnostics(result.diagnostics);
        if (result.data) await review({ action: "import", data: result.data });
      } else {
        if (!workbook && extension !== "json")
          throw new Error(
            "Choose an Excel workbook or an inventory JSON file.",
          );
        const bytes = await file.arrayBuffer();
        const hash = await crypto.subtle.digest("SHA-256", bytes);
        const fileHash = Array.from(new Uint8Array(hash), (byte) =>
          byte.toString(16).padStart(2, "0"),
        ).join("");
        const result = workbook
          ? await readWorkbook(
              bytes,
              projectId,
              state.assets.map(({ id, name }) => ({ id, name })),
            )
          : scanInventoryJson(new TextDecoder().decode(bytes));
        setDiagnostics(result.diagnostics);
        if (result.data) {
          const { assets } = result.data;
          const payloadSha256 = workbook
            ? await inventoryFingerprint(assets)
            : fileHash;
          const batches = state.inventoryBatches ?? [];
          const identity = inventoryFileIdentity(payloadSha256, batches);
          const data = inventoryApplySchema.parse({
            ...identity,
            sourceSha256: workbook
              ? (batches.find((batch) => batch.id === identity.batchId)
                  ?.sourceSha256 ?? fileHash)
              : identity.sourceSha256,
            payloadSha256,
            assets,
          });
          await review({ action: "inventory-apply", data });
        }
      }
    } catch (error) {
      setDiagnostics([
        {
          severity: "error",
          location: "File",
          message:
            error instanceof Error
              ? error.message
              : "The file could not be read.",
        },
      ]);
    } finally {
      setScanning(false);
      setBusy(false);
    }
  }

  async function reviewRemoval(batchId: string) {
    clearReview();
    setBusy(true);
    try {
      await review({ action: "inventory-restore", data: { batchId } });
    } finally {
      setBusy(false);
    }
  }

  const stale = plan !== null && plan.version !== state.version;
  const canSave =
    plan &&
    !stale &&
    !plan.errors.length &&
    plan.changes.length > 0 &&
    (plan.action !== "import" || reason.trim().length >= 10);

  async function save() {
    if (!plan || !canSave || busy || !isOnline) return;
    setBusy(true);
    try {
      await mutate(endpoint, {
        method: "PATCH",
        body: JSON.stringify({
          action: plan.action,
          data: plan.data,
          version: plan.version,
          reason:
            plan.action === "import"
              ? reason
              : plan.action === "inventory-restore"
                ? "Remove unchanged assets from the selected inventory import"
                : "Import equipment from the reviewed inventory file",
          preview: false,
        }),
      });
      if (plan.action === "import" && plan.data.assets.length === 1)
        onAssetImported?.(plan.data.assets[0].id);
      toast.success(
        plan.action === "import"
          ? "Register saved"
          : plan.action === "inventory-restore"
            ? "Imported assets removed. History retained."
            : "Inventory imported",
      );
      clearFile();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function downloadTemplate(format: "csv" | "xlsx") {
    setBusy(true);
    try {
      const blob =
        format === "xlsx"
          ? new Blob(
              [(await import("@/lib/asset-xlsx")).exportAssetXlsxTemplate()],
              { type: EXCEL_MIME_TYPE },
            )
          : new Blob(["\uFEFF" + exportAssetCsv([])], {
              type: "text/csv;charset=utf-8;",
            });
      download(blob, `fieldtrack-assets-template.${format}`);
    } catch {
      toast.error("Unable to prepare the template. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function exportRegister(format: "json" | "csv") {
    setBusy(true);
    try {
      const response = await fetch(`/api/projects/${projectId}/audit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "export", format }),
      });
      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new Error(
          error?.error ?? "Export failed. Refresh the project and try again.",
        );
      }
      download(await response.blob(), `asset-register-${projectId}.${format}`);
      toast.success(`${format.toUpperCase()} export downloaded`);
      void refreshData().catch(() => {});
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {!inventoryOnly && (
        <fieldset
          disabled={busy}
          className="inline-flex max-w-full rounded-lg border bg-muted p-0.5"
        >
          <legend className="sr-only">Asset transfer</legend>
          {(["import", "export"] as const).map((value) => (
            <label key={value} className="relative">
              <input
                type="radio"
                name={`${id}-operation`}
                value={value}
                checked={value === operation}
                className="peer absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-default"
                onChange={() => {
                  clearFile();
                  setOperation(value);
                }}
              />
              <span className="flex min-h-11 items-center rounded-md px-4 text-sm font-medium text-foreground peer-hover:bg-accent peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:opacity-70">
                {value === "import" ? "Import" : "Export"}
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {operation === "import" ? (
        <>
          <div className="flex flex-wrap items-end gap-x-3 gap-y-3">
            {!inventoryOnly && (
              <div className="w-full min-w-0 sm:w-48">
                <label
                  htmlFor={`${id}-kind`}
                  className="mb-1.5 block text-sm font-medium"
                >
                  Import type
                </label>
                <FieldSelect
                  id={`${id}-kind`}
                  value={kind}
                  options={IMPORT_TYPES}
                  disabled={busy}
                  onValueChange={(value) => {
                    clearFile();
                    setKind(value === "inventory" ? "inventory" : "register");
                  }}
                />
              </div>
            )}
            <label className="w-full min-w-0 text-sm font-medium sm:max-w-96 sm:flex-1">
              File to scan
              <Input
                ref={inputRef}
                type="file"
                accept={
                  register
                    ? `.xlsx,.csv,.json,${EXCEL_MIME_TYPE},text/csv,application/json`
                    : `.xlsx,.json,${EXCEL_MIME_TYPE},application/json`
                }
                disabled={busy || !isOnline}
                aria-describedby={`${id}-file-help`}
                className="mt-1.5 h-11"
                onChange={(event) => {
                  clearReview();
                  setFile(event.currentTarget.files?.[0] ?? null);
                }}
              />
            </label>
            <Button
              type="button"
              disabled={busy || !isOnline || !file}
              onClick={() => void scan()}
            >
              {scanning ? "Scanning file…" : "Scan file"}
            </Button>
          </div>
          <p
            id={`${id}-file-help`}
            className="max-w-prose text-sm text-muted-foreground"
          >
            {register
              ? "Excel or CSV merges assets by ID. Register JSON can also include schedule activities."
              : "Add equipment from an Excel workbook with a Simplified list sheet or from an inventory JSON."}
          </p>
          {!isOnline && (
            <p className="text-sm text-muted-foreground">
              Connect to the project to scan and import a file.
            </p>
          )}
          {diagnostics && <ScanResults diagnostics={diagnostics} />}
          {projectError && (
            <p role="alert" className="text-sm text-destructive">
              {projectError}
            </p>
          )}
          {plan && plan.action !== "inventory-restore" && (
            <section
              aria-label="Review import"
              className="space-y-3 border-t pt-4"
            >
              <h3 className="font-semibold">Review import</h3>
              <p className="text-sm text-muted-foreground">
                {plan.action === "import"
                  ? `${plan.assets.toLocaleString()} assets and ${plan.schedule.toLocaleString()} schedule activities after import · ${plan.changes.length.toLocaleString()} changes`
                  : `${(plan.insertedCount ?? 0).toLocaleString()} equipment additions. Choose standard or custom RACI on each added asset to configure its required tags.`}
              </p>
              <PlanStatus plan={plan} stale={stale} />
              {plan.action === "import" && !!plan.changes.length && (
                <details className="text-sm">
                  <summary className="min-h-11 content-center cursor-pointer font-medium">
                    View project changes
                  </summary>
                  <p className="text-muted-foreground">
                    Schedule ID after import{" "}
                    {plan.programmeId || "· No reference"}
                  </p>
                  <ul className="max-h-64 list-disc space-y-1 overflow-y-auto break-words py-2 pl-5 text-muted-foreground">
                    {plan.changes.slice(0, 100).map((change, index) => (
                      <li key={index}>{change}</li>
                    ))}
                  </ul>
                  {plan.changes.length > 100 && (
                    <p className="text-muted-foreground">
                      First 100 changes shown.
                    </p>
                  )}
                </details>
              )}
              {plan.action === "inventory-apply" && (
                <details className="text-sm text-muted-foreground">
                  <summary className="min-h-11 content-center cursor-pointer">
                    Technical details
                  </summary>
                  <BatchIdentity
                    batchId={plan.data.batchId}
                    sourceSha256={plan.data.sourceSha256}
                    payloadSha256={plan.data.payloadSha256}
                  />
                </details>
              )}
              {plan.action === "import" &&
                !plan.errors.length &&
                !!plan.changes.length && (
                  <RevisionReason value={reason} onChange={setReason} />
                )}
              <Button
                type="button"
                disabled={busy || !isOnline || !canSave}
                onClick={() => void save()}
              >
                {plan.action === "import"
                  ? "Import register"
                  : "Import inventory"}
              </Button>
            </section>
          )}
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy || !isOnline || !state.assets.length}
              onClick={() => void exportRegister("csv")}
            >
              Export assets CSV
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={
                busy ||
                !isOnline ||
                !(
                  state.assets.length ||
                  state.schedule.length ||
                  state.programmeId
                )
              }
              onClick={() => void exportRegister("json")}
            >
              Export register JSON
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            The register JSON includes schedule activities.
          </p>
        </>
      )}
      {operation === "import" && !!state.inventoryBatches?.length && (
        <details className="space-y-2 border-t pt-2">
          <summary className="min-h-11 content-center cursor-pointer text-sm font-medium">
            Previous imports and removal
          </summary>
          <p className="text-sm text-muted-foreground">
            Remove only unchanged imported assets with no task or checksheet
            links. History is retained.
          </p>
          {state.inventoryBatches.map((batch) => (
            <div key={batch.id} className="space-y-3 border-t py-2">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 break-words text-sm">
                  {new Date(batch.appliedAt).toLocaleDateString()} ·{" "}
                  {batch.inserted.length} assets · {batch.status}
                  <details>
                    <summary className="min-h-11 content-center cursor-pointer text-muted-foreground">
                      Technical details
                    </summary>
                    <BatchIdentity
                      batchId={batch.id}
                      sourceSha256={batch.sourceSha256}
                      payloadSha256={batch.payloadSha256}
                    />
                  </details>
                </div>
                {batch.status === "applied" && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy || !isOnline}
                    onClick={() => void reviewRemoval(batch.id)}
                  >
                    Preview removal
                  </Button>
                )}
              </div>
              {plan?.action === "inventory-restore" &&
                plan.data.batchId === batch.id && (
                  <section
                    aria-label="Review inventory removal"
                    className="space-y-3"
                  >
                    <h3 className="text-sm font-semibold">
                      {(plan.removedCount ?? 0).toLocaleString()} assets to
                      remove
                    </h3>
                    <PlanStatus plan={plan} stale={stale} />
                    <Button
                      type="button"
                      variant="destructive"
                      disabled={busy || !isOnline || !canSave}
                      onClick={() => void save()}
                    >
                      Remove imported assets
                    </Button>
                  </section>
                )}
            </div>
          ))}
        </details>
      )}
      {!inventoryOnly && (
        <details className="space-y-3 border-t pt-2 text-sm">
          <summary className="min-h-11 content-center cursor-pointer font-medium">
            Templates &amp; import help
          </summary>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void downloadTemplate("xlsx")}
            >
              Download blank Excel template
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void downloadTemplate("csv")}
            >
              Download blank CSV template
            </Button>
          </div>
          <div className="max-w-prose space-y-2 break-words pb-2 text-muted-foreground">
            <h4 className="font-medium text-foreground">
              Supported columns &amp; import rules
            </h4>
            <p>CSV columns include {ASSET_CSV_COLUMNS.join(", ")}.</p>
            <p>
              Use one asset sheet with the template headers. Keep IDs and other
              text columns as text. Use YYYY-MM-DD or Excel dates for expected
              delivery. Paste values in place of formulas and remove external
              links.
            </p>
            <p>
              Separate required levels with semicolons. Use true, false or a
              blank cell for client supply. Include area and phase to filter
              assets after import. Stable IDs update existing records. Existing
              baseline dates are protected.
            </p>
            <p>
              Schedule ID applies to this project. Schedule Activity ID links an
              asset to an existing activity. Delivery and individual tag links
              are separate.
            </p>
          </div>
        </details>
      )}
    </div>
  );
}

function ScanResults({ diagnostics }: { diagnostics: AssetScanDiagnostic[] }) {
  const counts = { error: 0, warning: 0 };
  for (const issue of diagnostics) {
    counts[issue.severity] += issue.count ?? 1;
  }
  const { error: errorCount, warning: warningCount } = counts;
  return (
    <section aria-label="File scan results" className="space-y-2 border-t pt-4">
      <h3 className="font-semibold">File scan results</h3>
      <p role="status" className="text-sm text-muted-foreground">
        {diagnostics.length ? (
          <>
            {errorCount} {errorCount === 1 ? "error" : "errors"} ·{" "}
            {warningCount} {warningCount === 1 ? "warning" : "warnings"}.{" "}
            {errorCount > 0
              ? "Fix the errors in the file and scan again."
              : "Check the warnings before importing."}
          </>
        ) : (
          "No file issues found."
        )}
      </p>
      {!!diagnostics.length && (
        <div
          className="max-h-80 overflow-auto rounded-md border"
          tabIndex={diagnostics.length > 4 ? 0 : undefined}
          role={diagnostics.length > 4 ? "group" : undefined}
          aria-label={diagnostics.length > 4 ? "Scan findings" : undefined}
        >
          <table className="w-full table-fixed text-left text-sm">
            <thead className="sticky top-0 bg-muted text-foreground">
              <tr>
                <th
                  scope="col"
                  className="w-[30%] px-3 py-2 font-medium sm:w-36"
                >
                  Location
                </th>
                <th scope="col" className="px-3 py-2 font-medium">
                  Finding
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {diagnostics.map((issue, index) => (
                <tr key={index}>
                  <th
                    scope="row"
                    className="break-words px-3 py-2 align-top font-medium"
                  >
                    {issue.location}
                  </th>
                  <td className="break-words px-3 py-2 align-top">
                    <span
                      className={
                        issue.severity === "error"
                          ? "mr-1.5 font-semibold text-destructive"
                          : "mr-1.5 font-semibold text-amber-900"
                      }
                    >
                      {issue.severity === "error" ? "Error" : "Warning"}
                    </span>
                    {issue.message}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function PlanStatus({ plan, stale }: { plan: TransferPlan; stale: boolean }) {
  return (
    <>
      {plan.errors.map((error, index) => (
        <p key={index} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ))}
      {stale && (
        <p role="alert" className="text-sm text-amber-900">
          The project changed.{" "}
          {plan.action === "inventory-restore"
            ? "Preview removal again."
            : "Scan the file again before importing."}
        </p>
      )}
      {!plan.errors.length && !plan.changes.length && (
        <p className="text-sm text-muted-foreground">No changes to save.</p>
      )}
    </>
  );
}

function BatchIdentity({
  batchId,
  sourceSha256,
  payloadSha256,
}: {
  batchId: string;
  sourceSha256: string;
  payloadSha256: string;
}) {
  return (
    <p className="break-all text-sm text-muted-foreground">
      Import reference {batchId}
      <br />
      Source SHA256 {sourceSha256}
      <br />
      Payload SHA256 {payloadSha256}
    </p>
  );
}

export function RevisionReason({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="block text-sm font-medium">
      Reason for this change
      <Textarea
        className="mt-2 min-h-16"
        rows={2}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        minLength={10}
        maxLength={1000}
        required
        placeholder="What changed, and why?"
      />
      <span className="mt-1 block text-xs font-normal text-muted-foreground">
        At least 10 characters. Saved with your name in project history.
      </span>
    </label>
  );
}
