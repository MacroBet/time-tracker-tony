"use client";
import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api-client";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type Option = {
  identity: string;
  activityId: string;
  name: string;
  internalId: string;
  basis: string;
};
type Results = { rows: Option[]; total: number; pageSize: number };

/** Search the working register on demand so the task form never downloads the full P6 programme. */
export function TaskActivityPicker({
  projectId,
  initial = "",
}: {
  projectId: string;
  initial?: string;
}) {
  const [value, setValue] = useState(initial);
  const [label, setLabel] = useState(
    initial
      .replace(/^source:[a-f0-9]{64}:/, "Source record ")
      .replace(/^managed:/, ""),
  );
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{
    key: string;
    data?: Results;
    error?: string;
  }>();
  const key = JSON.stringify([projectId, query, page, attempt]);
  useEffect(() => {
    if (!open) return;
    const request = new AbortController();
    const timer = setTimeout(
      () => {
        const params = new URLSearchParams({
          search: query,
          page: String(page),
        });
        void apiRequest<Results>(
          "/api/projects/" +
            encodeURIComponent(projectId) +
            "/task-schedule-links?" +
            params,
          { signal: request.signal },
        )
          .then((data) => {
            if (!request.signal.aborted) setResult({ key, data });
          })
          .catch((error) => {
            if (!request.signal.aborted)
              setResult({
                key,
                error:
                  error instanceof Error
                    ? error.message
                    : "The Schedule could not be loaded.",
              });
          });
      },
      query ? 200 : 0,
    );
    return () => {
      clearTimeout(timer);
      request.abort();
    };
  }, [open, projectId, key, query, page, attempt]);
  const current = result?.key === key ? result : undefined;
  const choose = (row?: Option) => {
    setValue(row?.identity ?? "");
    setLabel(row ? row.activityId + " · " + row.name : "");
    setOpen(false);
  };
  return (
    <fieldset className="space-y-1 text-sm sm:col-span-2">
      <legend className="font-medium">Schedule activity</legend>
      <input type="hidden" name="cx-activityId" value={value} />
      <div className="flex flex-wrap items-center gap-x-3">
        <span className="break-words" aria-live="polite">
          {label || "Unlinked"}
        </span>
        <Button
          type="button"
          variant="outline"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? "Close search" : "Choose activity"}
        </Button>
        {value && (
          <Button type="button" variant="ghost" onClick={() => choose()}>
            Unlink
          </Button>
        )}
      </div>
      {open && (
        <div className="space-y-2 rounded-md border p-3">
          <label className="block text-xs text-slate-600">
            Find a Schedule activity
            <Input
              autoFocus
              maxLength={200}
              value={query}
              placeholder="Activity ID or name"
              onChange={(event) => {
                setQuery(event.target.value);
                setPage(0);
              }}
            />
          </label>
          {!current ? (
            <p role="status" className="text-sm text-slate-600">
              Searching…
            </p>
          ) : current.error ? (
            <p role="alert">
              {current.error}{" "}
              <Button
                type="button"
                variant="link"
                onClick={() => setAttempt((n) => n + 1)}
              >
                Retry
              </Button>
            </p>
          ) : (
            current.data && (
              <>
                <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                  <span aria-live="polite">
                    {current.data.total
                      ? `${page * current.data.pageSize + 1}–${page * current.data.pageSize + current.data.rows.length} of ${current.data.total}`
                      : "No matching activities"}
                  </span>
                  {current.data.total > current.data.pageSize && (
                    <div className="flex">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={!page}
                        onClick={() => setPage((n) => n - 1)}
                      >
                        Previous
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={
                          (page + 1) * current.data.pageSize >=
                          current.data.total
                        }
                        onClick={() => setPage((n) => n + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  )}
                </div>
                <ul
                  aria-label="Matching Schedule activities"
                  className="max-h-60 divide-y overflow-auto"
                >
                  {current.data.rows.map((row) => (
                    <li key={row.identity}>
                      <button
                        type="button"
                        className="min-h-11 w-full rounded px-2 py-1 text-left hover:bg-blue-50 focus-visible:outline-blue-700"
                        onClick={() => choose(row)}
                      >
                        <span className="block font-medium">
                          {row.activityId} · {row.name}
                        </span>
                        <span className="block break-all text-xs text-slate-600">
                          {row.basis} · {row.internalId}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )
          )}
        </div>
      )}
    </fieldset>
  );
}
