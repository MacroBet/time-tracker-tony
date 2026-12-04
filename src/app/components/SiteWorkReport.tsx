"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api-client";
import { hasModule } from "@/lib/module-access";
import type { SiteWorkResult } from "@/lib/site-work";
import { useApp } from "../contexts/AppContext";
import { FieldSelect } from "./ui/field-select";
import { Button } from "./ui/button";
import WorkspaceLink from "./WorkspaceLink";

export function SiteWorkReport({
  projectId,
  initialCompany,
  version,
}: {
  projectId: string;
  initialCompany?: string;
  version: number;
}) {
  const { currentUser } = useApp();
  const canSchedule = hasModule(currentUser, "commissioning");
  const [company, setCompany] = useState(initialCompany ?? "");
  const [equipmentType, setType] = useState("");
  const [offset, setOffset] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const query = new URLSearchParams({
    ...(company && { company }),
    ...(equipmentType && { equipmentType }),
    offset: String(offset),
  });
  const endpoint = `/api/projects/${encodeURIComponent(projectId)}/site-work?${query}`;
  const key = JSON.stringify([
    endpoint,
    version,
    attempt,
    currentUser.id,
    currentUser.role,
    currentUser.modules,
  ]);
  const [loaded, setLoaded] = useState<{
    key: string;
    result?: SiteWorkResult;
    error?: string;
  }>();
  const current = loaded?.key === key ? loaded : undefined;
  const result = current?.result;
  useEffect(() => {
    const controller = new AbortController();
    void apiRequest<SiteWorkResult>(endpoint, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setLoaded({ key, result });
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted)
          setLoaded({
            key,
            error:
              failure instanceof Error
                ? failure.message
                : "Could not load scheduled work.",
          });
      });
    return () => controller.abort();
  }, [key, endpoint]);
  return (
    <section aria-label="Two-day site work" className="space-y-4">
      <header>
        <h2 className="text-xl font-semibold">Today and tomorrow</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Open scheduled activities and the companies assigned to linked tasks.
        </p>
      </header>
      <div className="flex flex-wrap gap-3">
        <label className="min-w-40 text-sm font-medium">
          Assigned company
          <FieldSelect
            className="mt-1"
            value={company}
            onValueChange={(v) => {
              setCompany(v);
              setOffset(0);
            }}
            options={[
              { value: "", label: "All assigned companies" },
              ...[...new Set([company, ...(result?.companies ?? [])])]
                .filter(Boolean)
                .map((name) => ({ value: name, label: name })),
            ]}
          />
        </label>
        <label className="min-w-40 text-sm font-medium">
          Equipment type
          <FieldSelect
            className="mt-1"
            value={equipmentType}
            onValueChange={(v) => {
              setType(v);
              setOffset(0);
            }}
            options={[
              { value: "", label: "All equipment" },
              ...[
                ...new Set([equipmentType, ...(result?.equipmentTypes ?? [])]),
              ]
                .filter(Boolean)
                .map((name) => ({ value: name, label: name })),
            ]}
          />
        </label>
      </div>
      {!current ? (
        <p role="status">Reading the working Schedule…</p>
      ) : current.error ? (
        <p role="alert">
          {current.error}{" "}
          <Button variant="link" onClick={() => setAttempt((n) => n + 1)}>
            Try again
          </Button>
        </p>
      ) : (
        result && (
          <>
            <p className="text-sm font-medium">
              {result.from} – {result.through} · {result.total}{" "}
              {result.total === 1 ? "activity" : "activities"}
            </p>
            {result.sourceUnavailable && (
              <p role="status">Imported Schedule data is unavailable.</p>
            )}
            {!result.total && (
              <p role="status" className="border-y border-border py-5">
                No open scheduled activities match these filters for the two
                days.
              </p>
            )}
            <ul className="divide-y divide-border">
              {result.rows.map((row) => (
                <li
                  key={row.id}
                  className="grid items-start gap-x-4 gap-y-1 py-3 md:grid-cols-[minmax(12rem,1.3fr)_minmax(10rem,1fr)_minmax(10rem,1fr)]"
                >
                  <div>
                    <p className="text-sm font-semibold">
                      {canSchedule ? (
                        <WorkspaceLink
                          href={row.href}
                          className="underline underline-offset-4"
                        >
                          {row.name}
                        </WorkspaceLink>
                      ) : (
                        row.name
                      )}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {row.activityId} · {row.start} – {row.finish}
                    </p>
                  </div>
                  <div className="text-sm">
                    {row.assets.length
                      ? row.assets.map((asset) => (
                          <div key={asset.id}>
                            {asset.type} ·{" "}
                            {canSchedule ? (
                              <WorkspaceLink
                                href={asset.href}
                                className="underline underline-offset-4"
                              >
                                {asset.name}
                              </WorkspaceLink>
                            ) : (
                              asset.name
                            )}
                          </div>
                        ))
                      : "Equipment not linked"}
                  </div>
                  <div className="text-sm">
                    {row.assignments.length ? (
                      <details>
                        <summary className="cursor-pointer font-medium">
                          {[
                            ...new Set(
                              row.assignments.map((task) => task.company),
                            ),
                          ].join(", ")}
                        </summary>
                        <ul>
                          {row.assignments.map((task) => (
                            <li key={task.taskId}>
                              <WorkspaceLink
                                href={`/tasks/${encodeURIComponent(task.taskId)}`}
                                className="inline-flex min-h-11 items-center underline underline-offset-4"
                              >
                                {task.title} · {task.company}
                              </WorkspaceLink>
                            </li>
                          ))}
                        </ul>
                      </details>
                    ) : (
                      "Company not recorded"
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {(offset > 0 || offset + result.limit < result.total) && (
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  disabled={!offset}
                  onClick={() =>
                    setOffset((n) => Math.max(0, n - result.limit))
                  }
                >
                  Previous
                </Button>
                <span className="text-sm">
                  {offset + 1}–{Math.min(offset + result.limit, result.total)}
                </span>
                <Button
                  variant="outline"
                  disabled={offset + result.limit >= result.total}
                  onClick={() => setOffset((n) => n + result.limit)}
                >
                  Next
                </Button>
              </div>
            )}
            <p className="text-xs text-muted-foreground">
              {result.undated} undated activities in the programme.{" "}
              {result.missingCompanies} scheduled activities in this window lack
              a recorded company.
            </p>
          </>
        )
      )}
    </section>
  );
}
