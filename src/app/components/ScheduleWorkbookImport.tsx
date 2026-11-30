"use client";
import { useState } from "react";
import type { Project } from "@/lib/domain";
import { commissioning } from "@/lib/commissioning";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";
import type { parseScheduleXlsx } from "@/lib/schedule-xlsx";

type Workbook = ReturnType<typeof parseScheduleXlsx>;
export function ScheduleWorkbookImport({ project }: { project: Project }) {
  const { mode, currentUser, mutate } = useApp();
  const [book, setBook] = useState<Workbook>();
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{
    version: number;
    changes: number;
  } | null>(null);
  const state = commissioning(project);
  const canConfirm =
    currentUser.role === "manager" || currentUser.role === "admin";
  async function read(file: File | undefined) {
    setPreview(null);
    setBook(undefined);
    setMessage("");
    if (!file) return;
    setBusy(true);
    setName(file.name);
    try {
      if (file.size > 8 * 1024 * 1024)
        throw Error("Maximum file size is 8 MB.");
      const { parseScheduleXlsx } = await import("@/lib/schedule-xlsx");
      setBook(parseScheduleXlsx(new Uint8Array(await file.arrayBuffer())));
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Could not open workbook.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function apply(confirm: boolean) {
    if (!book || (confirm && (!preview || preview.version !== state.version)))
      return;
    setBusy(true);
    setMessage("");
    try {
      const result = await mutate<{
        changes?: string[];
        errors?: string[];
        updated?: boolean;
      }>(`/api/projects/${project.id}/commissioning`, {
        method: "PATCH",
        body: JSON.stringify({
          action: "import",
          data: { schedule: book.activities },
          version: confirm ? preview!.version : state.version,
          preview: !confirm,
          reason: "Reviewed Schedule worksheet import: " + name,
        }),
      });
      if (result.errors?.length) throw Error(result.errors.join(" "));
      if (confirm) {
        setBook(undefined);
        setPreview(null);
        setMessage(
          result.updated
            ? "Schedule saved in this demo project."
            : "These activities are already saved.",
        );
      } else
        setPreview({
          version: state.version,
          changes: result.changes?.length ?? 0,
        });
    } catch (error) {
      setPreview(null);
      setMessage(
        error instanceof Error
          ? error.message
          : "Could not review Schedule import.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 border-t pt-3">
      <label className="block text-sm font-semibold">
        Preview a Schedule workbook (.xlsx)
        <input
          type="file"
          accept=".xlsx"
          disabled={busy}
          className="mt-2 block w-full text-sm"
          onChange={(e) => void read(e.target.files?.[0])}
        />
      </label>
      {book && (
        <div className="space-y-2 text-sm text-slate-700">
          <strong>
            {book.activities.length} activities · {book.headings.length} summary
            rows excluded
          </strong>
          <p>
            {book.sheet} ·{" "}
            {
              book.activities.filter((r) => r.worksheet?.l3SignedOff === "yes")
                .length
            }{" "}
            L3 signed off ·{" "}
            {
              book.activities.filter((r) => r.worksheet?.l3SignedOff === "no")
                .length
            }{" "}
            not signed off ·{" "}
            {book.activities.filter((r) => !r.worksheet?.l3SignedOff).length}{" "}
            not recorded.
          </p>
          <details>
            <summary className="cursor-pointer py-2">
              Review mapping and excluded rows
            </summary>
            <p>
              Activity ID and name identify each register row. Current Start and
              Current Finish are forecasts. L3 sign-off, MOP, L4 script, SOO,
              comments and phase keep their worksheet values. Predecessors and
              duration remain source text. Baselines, actual finishes and tag
              approvals require their own records.
            </p>
            {!!book.headings.length && (
              <ul>
                {book.headings.map((h) => (
                  <li key={h.row}>
                    Row {h.row} · {h.title}
                  </li>
                ))}
              </ul>
            )}
            {!!book.ignoredColumns.length && (
              <p>Unmapped columns: {book.ignoredColumns.join(", ")}.</p>
            )}
          </details>
          {mode === "demo" && (
            <p>
              Review additions and updates by managed Activity ID in{" "}
              {project.name}.
            </p>
          )}
          {mode === "demo" && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => void apply(false)}
            >
              Preview project changes
            </Button>
          )}
          {preview && preview.version === state.version && (
            <p>
              {preview.changes} changes.{" "}
              {canConfirm && (
                <Button
                  disabled={busy || !preview.changes}
                  onClick={() => void apply(true)}
                >
                  Confirm demo import
                </Button>
              )}
            </p>
          )}
          {mode !== "demo" && <p>Workbook preview stays in this browser.</p>}
        </div>
      )}
      {message && (
        <p role="status" className="text-sm">
          {message}
        </p>
      )}
    </section>
  );
}
