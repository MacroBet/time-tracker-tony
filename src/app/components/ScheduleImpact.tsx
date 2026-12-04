"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { apiRequest } from "@/lib/api-client";
import { commissioning } from "@/lib/commissioning";
import type { Project } from "@/lib/domain";
import { formatScheduleDate } from "@/lib/schedule-date";
import {
  resolveScenarioEquipment,
  type ImpactResponse,
  type ImpactRow,
} from "@/lib/schedule-impact";
import { taskScheduleHref } from "@/lib/task-schedule-links";
import { Button } from "./ui/button";
import { FieldSelect } from "./ui/field-select";
import { Input } from "./ui/input";

function pathLabel(row: ImpactRow, forecast: boolean) {
  if (forecast) {
    if (row.criticalAfter)
      return row.criticalBefore ? "Critical" : "Becomes critical";
    if (row.criticalBefore) return "Leaves critical path";
    if (row.criticalAfter === false) return "Off critical path";
  } else if (row.savedCritical !== undefined) {
    return row.savedCritical ? "Saved P6 critical" : "Saved P6 non-critical";
  }
  return "Unconfirmed";
}

export function ScheduleImpact({ project }: { project: Project }) {
  const params = useSearchParams();
  const asset = params.get("asset") ?? "",
    focus = params.get("focus") ?? "";
  const days = params.get("days") ?? "2";
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const [retry, setRetry] = useState(0);
  const state = commissioning(project);
  const [loaded, setLoaded] = useState<{
    key: string;
    data?: ImpactResponse;
    error?: string;
  }>();
  const valid = /^\d+$/.test(days) && Number(days) >= 1 && Number(days) <= 365;
  const request = new URLSearchParams({
    view: "impact",
    days,
    page: String(page),
    ...(asset && { asset }),
    ...(focus && { focus }),
    ...(query.trim() && { q: query.trim() }),
  }).toString();
  const key = JSON.stringify([project.id, state.version, request, retry]);
  const current = loaded?.key === key ? loaded : undefined;
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    const timer = setTimeout(
      () => {
        void apiRequest<ImpactResponse>(
          `/api/projects/${encodeURIComponent(project.id)}/schedule-working?${request}`,
          { signal: controller.signal },
        )
          .then((data) => {
            if (!controller.signal.aborted) setLoaded({ key, data });
          })
          .catch((failure: unknown) => {
            if (!controller.signal.aborted)
              setLoaded({
                key,
                error:
                  failure instanceof Error
                    ? failure.message
                    : "Could not load the schedule.",
              });
          });
      },
      query ? 200 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, project.id, query, request, valid]);

  function change(values: Record<string, string>) {
    const url = new URL(window.location.href);
    for (const [name, value] of Object.entries(values)) {
      if (value || name === "days") url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    window.history.replaceState(null, "", url.pathname + url.search);
    setPage(0);
  }
  const data = current?.data;
  const localEquipment = useMemo(
    () => resolveScenarioEquipment(state.assets, asset),
    [state.assets, asset],
  );
  const equipment = data?.equipment ?? localEquipment;
  const ambiguous =
    equipment.status === "ambiguous" ? new Set(equipment.ids) : undefined;
  const equipmentMessage = ambiguous
    ? `“${asset}” matches ${ambiguous.size} assets. Choose the equipment by its internal ID.`
    : equipment.status === "missing"
      ? `No equipment matches “${asset}”. Choose a saved asset.`
      : "";
  const scenario = data?.scenario;
  const forecast = scenario?.kind === "forecast";
  return (
    <section aria-labelledby="schedule-impact" className="space-y-4 pb-5">
      <header>
        <h2 id="schedule-impact" className="text-xl font-semibold">
          Delay scenario
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Preview a later activity finish against the saved working schedule.
        </p>
      </header>
      <div className="grid grid-cols-[minmax(0,1fr)_7rem] gap-3 border-b pb-4 sm:grid-cols-[minmax(10rem,1fr)_minmax(12rem,2fr)_8rem]">
        <label className="col-span-2 min-w-0 space-y-1 text-sm font-medium sm:col-span-1">
          Equipment
          <FieldSelect
            aria-label="Scenario equipment"
            className="mt-1 min-h-11 w-full"
            value={equipment.status === "resolved" ? equipment.id : asset}
            options={[
              { value: "", label: "All equipment" },
              ...(equipmentMessage
                ? [
                    {
                      value: asset,
                      label: ambiguous
                        ? "Choose matching equipment"
                        : "Equipment unavailable",
                      disabled: true,
                    },
                  ]
                : []),
              ...state.assets
                .filter((row) => !ambiguous || ambiguous.has(row.id))
                .map((row) => ({
                  value: row.id,
                  label: `${row.name} · ${ambiguous ? row.id : row.clientAssetId || row.id}`,
                })),
            ]}
            onValueChange={(value) => {
              setQuery("");
              change({ asset: value, focus: "" });
            }}
          />
        </label>
        <div className="min-w-0 space-y-1">
          <label className="text-sm font-medium" htmlFor="impact-activity">
            Activity to delay
          </label>
          <FieldSelect
            id="impact-activity"
            className="min-h-11 w-full"
            value={data?.selected?.id ?? focus}
            placeholder={
              data && !data.matching
                ? "No linked activities"
                : "Choose an activity"
            }
            options={(data?.choices ?? []).map((row) => ({
              value: row.id,
              label: `${row.code} · ${row.name}`,
            }))}
            onValueChange={(value) => change({ focus: value })}
            disabled={!data?.choices.length}
          />
          {((data?.matching ?? 0) > 50 || query.length > 0) && (
            <Input
              aria-label="Find scenario activity"
              placeholder="Find by activity ID or name"
              value={query}
              maxLength={200}
              onChange={(event) => {
                setQuery(event.target.value);
                change({ focus: "" });
              }}
            />
          )}
        </div>
        <label className="text-sm font-medium">
          Delay (workdays)
          <Input
            type="number"
            min={1}
            max={365}
            step={1}
            className="mt-1 min-h-11"
            value={days}
            onChange={(event) => change({ days: event.target.value })}
            aria-invalid={!valid || undefined}
          />
        </label>
      </div>
      <div aria-live="polite">
        {!valid ? (
          <p className="text-sm text-red-700">
            Enter a delay from 1 to 365 workdays.
          </p>
        ) : current?.error ? (
          <div role="alert" className="space-y-2">
            <p>{current.error}</p>
            <Button
              variant="outline"
              onClick={() => setRetry((value) => value + 1)}
            >
              Retry scenario
            </Button>
          </div>
        ) : !data ? (
          <p className="text-sm text-slate-600" role="status">
            Reading the working schedule…
          </p>
        ) : equipmentMessage ? (
          <p className="text-sm text-slate-600">{equipmentMessage}</p>
        ) : !scenario ? (
          <p className="text-sm text-slate-600">
            {focus
              ? "This activity is unavailable for the selected equipment."
              : data.matching
                ? "Choose an activity to trace its successors."
                : asset
                  ? "This equipment has no matching activity link in the working schedule."
                  : "No activities match this selection."}
          </p>
        ) : (
          <>
            <h3 className="break-words font-semibold">
              {data.selected?.name} · {days} workday
              {Number(days) === 1 ? "" : "s"} later
            </h3>
            <dl className="mt-3 grid grid-cols-2 gap-3 border-b pb-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-slate-600">Project finish</dt>
                <dd className="mt-1 font-semibold tabular-nums">
                  {scenario.finish
                    ? formatScheduleDate(scenario.finish.after)
                    : "Unconfirmed"}
                </dd>
                {scenario.finish && (
                  <dd className="text-xs text-slate-600">
                    {scenario.finish.delay
                      ? `+${scenario.finish.delay} workday${scenario.finish.delay === 1 ? "" : "s"} from ${formatScheduleDate(scenario.finish.before)}`
                      : "Same finish date"}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-slate-600">
                  {forecast ? "Activities moved" : "Linked successors"}
                </dt>
                <dd className="mt-1 font-semibold tabular-nums">
                  {forecast ? scenario.changed : scenario.total - 1}
                </dd>
              </div>
              <div>
                <dt className="text-slate-600">
                  {forecast ? "Milestones moved" : "Milestones to review"}
                </dt>
                <dd className="mt-1 font-semibold tabular-nums">
                  {scenario.milestones}
                </dd>
              </div>
              <div>
                <dt className="text-slate-600">Critical activities</dt>
                <dd className="mt-1 font-semibold">
                  {scenario.critical
                    ? `${scenario.critical.before} → ${scenario.critical.after}`
                    : "Unconfirmed"}
                </dd>
              </div>
            </dl>
            <p className="mt-3 max-w-prose text-sm leading-5 text-slate-600">
              {scenario.note}
            </p>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">
                  {forecast
                    ? "Changed finishes and critical path membership"
                    : "Recorded successor network"}
                </caption>
                <thead className="border-b text-xs text-slate-600">
                  <tr>
                    <th className="pb-2 pr-2">Activity</th>
                    <th className="pb-2 pr-2">Saved finish</th>
                    {forecast && <th className="pb-2 pr-2">Scenario finish</th>}
                    <th className="pb-2">Path</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {scenario.rows.map((row) => (
                    <tr key={row.id}>
                      <td className="pr-2">
                        <Link
                          className="block min-h-11 py-2 font-medium hover:underline"
                          href={taskScheduleHref(project.id, row.id)}
                        >
                          {row.name}
                          <span className="block text-xs font-normal text-slate-600">
                            {row.code}
                            {row.milestone &&
                              ` · ${row.milestoneLabel || "Milestone"}`}
                          </span>
                        </Link>
                      </td>
                      <td className="whitespace-nowrap pr-2 tabular-nums">
                        {formatScheduleDate(row.before)}
                      </td>
                      {forecast && (
                        <td className="whitespace-nowrap pr-2 font-medium tabular-nums">
                          {formatScheduleDate(row.after)}
                        </td>
                      )}
                      <td className="text-xs">{pathLabel(row, forecast)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {scenario.total > 50 && (
              <div className="mt-2 flex items-center justify-between gap-2 text-sm">
                <Button
                  variant="outline"
                  disabled={!scenario.page}
                  onClick={() => setPage(scenario.page - 1)}
                >
                  Previous
                </Button>
                Page {scenario.page + 1} of {Math.ceil(scenario.total / 50)}
                <Button
                  variant="outline"
                  disabled={(scenario.page + 1) * 50 >= scenario.total}
                  onClick={() => setPage(scenario.page + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
