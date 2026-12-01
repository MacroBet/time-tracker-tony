"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { commissioning, hasModule, type Level } from "@/lib/commissioning";
import type { Project } from "@/lib/domain";
import {
  dashboardDelivery,
  deliveryDimensions,
  deliveryLabels,
  matchingDeliveryRecords,
  type DeliveryFilters,
  type DeliveryMetric,
  type DeliveryRecord,
} from "@/lib/dashboard-delivery";
import { useApp } from "../contexts/AppContext";
import { InfoPopover } from "./InfoPopover";
import { TagLevel } from "./TagLevel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Button } from "./ui/button";

const coverageLabels = {
  assets: "Assets",
  requiredTags: "Applicable tags",
  withoutLevels: "Assets without required levels",
  notApplicable: "Tags marked N/A",
};
const singleCoverageLabels: typeof coverageLabels = {
  assets: "asset",
  requiredTags: "applicable tag",
  withoutLevels: "asset without required levels",
  notApplicable: "tag marked N/A",
};
type Selection =
  { level: Level; metric: DeliveryMetric } | keyof typeof coverageLabels;
const number = (n: number) => n.toLocaleString("en-GB");
const percent = (n: number, total: number) =>
  total ? Math.round((100 * n) / total) + "%" : "—";

const stateColors = {
  approved: "bg-emerald-600",
  underway: "bg-amber-500",
  notStarted: "bg-slate-400",
  unrecorded: "bg-slate-200",
};
function StatusBar({
  counts,
}: {
  counts: Record<keyof typeof stateColors, number>;
}) {
  return (
    <span
      aria-hidden="true"
      className="mt-1 flex h-1.5 w-28 max-w-full overflow-hidden rounded-sm"
    >
      {(Object.keys(stateColors) as (keyof typeof stateColors)[]).map(
        (key) =>
          counts[key] > 0 && (
            <span
              key={key}
              className={stateColors[key]}
              style={{ flex: counts[key] }}
            />
          ),
      )}
    </span>
  );
}

export function DashboardTagDelivery({ project }: { project: Project }) {
  const { currentUser, tasks } = useApp();
  const state = commissioning(project);
  const [filters, setFilters] = useState<DeliveryFilters>({});
  const [filtering, setFiltering] = useState(false);
  const [selected, setSelected] = useState<Selection | null>(null);
  const data = useMemo(
    () => dashboardDelivery(project, tasks, filters),
    [project, tasks, filters],
  );
  const dimensions = useMemo(
    () =>
      (Object.keys(deliveryDimensions) as (keyof DeliveryFilters)[])
        .map((key) => ({
          key,
          label: deliveryDimensions[key],
          values: [
            ...new Set(state.assets.map((a) => a[key]?.trim() ?? "")),
          ].sort((a, b) => a.localeCompare(b)),
        }))
        .filter((d) => d.values.some(Boolean)),
    [state.assets],
  );
  const canTasks = hasModule(currentUser, "tasks");
  const canAssets = hasModule(currentUser, "commissioning");
  const canInspect = canAssets || hasModule(currentUser, "reports");
  const levels = [...data.counts].filter(([, counts]) => counts.required > 0);
  const metrics: DeliveryMetric[] = [
    "required",
    "notStarted",
    "underway",
    ...(levels.some(([, value]) => value.unrecorded > 0)
      ? ["unrecorded" as const]
      : []),
    "approved",
    "passed",
  ];
  const filterCount = Object.keys(filters).length;
  const coverage = (key: keyof typeof coverageLabels, count: number) => {
    const label =
      number(count) +
      " " +
      (count === 1
        ? singleCoverageLabels[key]
        : coverageLabels[key].replace(/^\w/, (c) => c.toLowerCase()));
    return canInspect ? (
      <button
        className="min-h-8 rounded text-blue-800 hover:underline focus-visible:outline-2"
        onClick={() => setSelected(key)}
      >
        {label}
      </button>
    ) : (
      <span>{label}</span>
    );
  };
  const info = (
    <InfoPopover label="How asset tags are counted">
      <p>
        Each applicable asset and level counts once. No record means the tag is
        required and has no task or checksheet. Not started means a record
        exists with no recorded work.
      </p>
      <p>
        Tests passed counts tags with every applicable required check passed, or
        a recorded passing result on a tag without a sheet. Approved counts the
        final RACI decision or the recorded tag approval. Each percentage uses
        the required tags at that level.
      </p>
    </InfoPopover>
  );
  const metricButton = (
    level: Level,
    metric: DeliveryMetric,
    count: number,
    total: number,
  ) => {
    const contents = (
      <>
        <span className="font-semibold">{number(count)}</span>
        {(metric === "approved" || metric === "passed") && (
          <span className="text-xs">{percent(count, total)}</span>
        )}
      </>
    );
    return canInspect ? (
      <button
        type="button"
        onClick={() => setSelected({ level, metric })}
        className="inline-flex min-h-10 items-baseline justify-end gap-1 rounded px-1.5 py-2 text-right tabular-nums text-blue-800 hover:bg-blue-50 hover:underline focus-visible:outline-2 focus-visible:outline-blue-700"
        aria-label={`${level} ${deliveryLabels[metric]}, ${count} of ${total}. View asset tags`}
      >
        {contents}
      </button>
    ) : (
      <span className="inline-flex items-baseline gap-1 px-1.5 py-2 tabular-nums">
        {contents}
      </span>
    );
  };
  return (
    <section
      aria-label="Asset tag progress"
      className="min-w-0 overflow-hidden rounded-xl border bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 border-b px-3 sm:px-4">
        <div className="flex items-center">
          <h2 className="font-semibold text-slate-950">Asset tag progress</h2>
          {info}
        </div>
        {dimensions.length > 0 && (
          <button
            type="button"
            onClick={() => setFiltering(!filtering)}
            aria-expanded={filtering}
            className="inline-flex min-h-11 items-center gap-1.5 rounded px-1 text-sm font-medium text-slate-700 hover:text-blue-800 focus-visible:outline-2"
          >
            <SlidersHorizontal className="size-4" aria-hidden="true" /> Filters
            {filterCount > 0 && ` (${filterCount})`}
          </button>
        )}
      </div>
      {filtering && (
        <div className="flex flex-wrap items-end gap-2 border-b bg-slate-50 p-3">
          {dimensions.map(({ key, label, values }) => (
            <label
              key={key}
              className="grid grow basis-28 gap-1 text-xs text-slate-700"
            >
              {label}
              <select
                aria-label={label}
                className="field-select min-h-10 max-w-full"
                value={filters[key] === undefined ? "" : "v:" + filters[key]}
                onChange={(event) => {
                  const value = event.target.value;
                  setFilters((previous) => {
                    const next = { ...previous };
                    if (value) next[key] = value.slice(2);
                    else delete next[key];
                    return next;
                  });
                }}
              >
                <option value="">All</option>
                {values.map((v) => (
                  <option key={v} value={"v:" + v}>
                    {v || "Not recorded"}
                  </option>
                ))}
              </select>
            </label>
          ))}
          {filterCount > 0 && (
            <Button variant="ghost" onClick={() => setFilters({})}>
              Reset
            </Button>
          )}
        </div>
      )}
      {levels.length && canTasks ? (
        <>
          <table className="hidden w-full text-sm md:table">
            <caption className="sr-only">
              Required tags by level and their recorded progress
            </caption>
            <thead className="bg-slate-50 text-xs font-medium text-slate-600">
              <tr>
                <th className="py-2 pl-4 text-left" scope="col">
                  Tag level
                </th>
                {metrics.map((key) => (
                  <th
                    key={key}
                    className="px-2 py-2 text-right font-medium last:pr-4"
                    scope="col"
                  >
                    {key in stateColors && (
                      <span
                        aria-hidden="true"
                        className={`mr-1 inline-block size-2 rounded-sm ${stateColors[key as keyof typeof stateColors]}`}
                      />
                    )}
                    {deliveryLabels[key]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {levels.map(([level, counts]) => (
                <tr key={level}>
                  <th
                    scope="row"
                    className="py-1 pl-4 text-left text-sm font-medium"
                  >
                    <TagLevel
                      level={level}
                      presentation={state.config.phasePresentation}
                    />
                    <StatusBar counts={counts} />
                  </th>
                  {metrics.map((key) => (
                    <td className="px-1 text-right last:pr-3" key={key}>
                      {metricButton(level, key, counts[key], counts.required)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="divide-y md:hidden">
            {levels.map(([level, counts]) => (
              <details key={level} className="px-3">
                <summary className="min-h-12 cursor-pointer content-center text-sm font-medium">
                  <span className="ml-1">
                    <TagLevel
                      level={level}
                      presentation={state.config.phasePresentation}
                    />
                  </span>
                  <span className="ml-2 inline-block text-xs font-normal tabular-nums text-slate-600">
                    {number(counts.approved)} / {number(counts.required)}{" "}
                    approved · {percent(counts.approved, counts.required)}
                  </span>
                  <StatusBar counts={counts} />
                </summary>
                <dl className="grid grid-cols-2 gap-x-4 border-t py-1">
                  {metrics.map((key) => (
                    <div
                      key={key}
                      className="flex items-center justify-between gap-1"
                    >
                      <dt className="text-xs text-slate-600">
                        {deliveryLabels[key]}
                      </dt>
                      <dd>
                        {metricButton(level, key, counts[key], counts.required)}
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            ))}
          </div>
        </>
      ) : (
        <p className="p-3 text-sm text-slate-600 sm:px-4">
          {!canTasks
            ? "Tag progress requires access to the project’s tag tasks."
            : data.scopedAssets.length
              ? "No applicable tag levels are recorded for these assets."
              : filterCount
                ? "No assets match these filters."
                : "No assets are registered for this project."}
        </p>
      )}
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-t bg-slate-50 px-3 py-2 text-xs text-slate-600 sm:px-4">
        {coverage("assets", data.scopedAssets.length)}
        {canTasks && coverage("requiredTags", data.records.length)}
        {data.withoutLevels.length > 0 &&
          coverage("withoutLevels", data.withoutLevels.length)}
        {data.notApplicable.length > 0 &&
          canTasks &&
          coverage("notApplicable", data.notApplicable.length)}
        {canAssets && (
          <Link
            href={
              "/commissioning?" + new URLSearchParams({ projectId: project.id })
            }
            className="ml-auto py-1 font-medium text-blue-800 hover:underline"
          >
            Asset register ↗
          </Link>
        )}
      </div>
      {canInspect && selected && (
        <TagRecordDialog
          projectId={project.id}
          selection={selected}
          data={data}
          canAssets={canAssets}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  );
}

function TagRecordDialog({
  projectId,
  selection,
  data,
  canAssets,
  onClose,
}: {
  projectId: string;
  selection: Selection;
  data: ReturnType<typeof dashboardDelivery>;
  canAssets: boolean;
  onClose: () => void;
}) {
  const [page, setPage] = useState(0);
  const selectingAssets =
    selection === "assets" || selection === "withoutLevels";
  const title =
    typeof selection === "string"
      ? coverageLabels[selection]
      : selection.level + " · " + deliveryLabels[selection.metric];
  const tagRecords =
    typeof selection === "string"
      ? data.records
      : matchingDeliveryRecords(
          data.records,
          selection.level,
          selection.metric,
        );
  const matches: (Pick<DeliveryRecord, "asset" | "task"> & {
    level?: Level;
    detail?: string;
    sheetIds?: string[];
  })[] = selectingAssets
    ? (selection === "assets" ? data.scopedAssets : data.withoutLevels).map(
        (asset) => ({
          asset,
          detail: [asset.area, asset.phase].filter(Boolean).join(" · "),
        }),
      )
    : selection === "notApplicable"
      ? data.notApplicable
      : tagRecords.map((row) => ({
          ...row,
          detail:
            deliveryLabels[row.state] +
            (row.stepsApplicable
              ? ` · ${row.stepsPassed}/${row.stepsApplicable} checks passed`
              : ""),
        }));
  const last = Math.max(0, Math.ceil(matches.length / 30) - 1);
  const shown = Math.min(page, last);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {number(matches.length)} matching{" "}
            {selectingAssets ? "assets" : "asset tags"}
          </DialogDescription>
        </DialogHeader>
        <ul className="max-h-[55dvh] divide-y overflow-y-auto">
          {matches.slice(shown * 30, (shown + 1) * 30).map((row) => (
            <li
              key={JSON.stringify([row.asset.id, row.level])}
              className="grid gap-1 py-2 text-sm sm:grid-cols-[1fr_auto]"
            >
              <div>
                <p className="font-medium">{row.asset.name}</p>
                <p className="break-words text-xs text-slate-600">
                  {[
                    row.asset.id,
                    row.asset.equipmentType,
                    row.level,
                    row.detail,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 text-xs font-medium text-blue-800">
                {canAssets && (
                  <Link
                    className="py-2 hover:underline"
                    href={
                      "/commissioning?" +
                      new URLSearchParams({ projectId, asset: row.asset.id })
                    }
                  >
                    Asset
                  </Link>
                )}
                {canAssets &&
                  row.sheetIds?.map((id, i) => (
                    <Link
                      key={id}
                      className="py-2 hover:underline"
                      href={
                        "/checksheets?" +
                        new URLSearchParams({ projectId, sheet: id })
                      }
                    >
                      Checksheet
                      {(row.sheetIds?.length ?? 0) > 1 ? ` ${i + 1}` : ""}
                    </Link>
                  ))}
                {row.task && (
                  <Link
                    className="py-2 hover:underline"
                    href={"/tasks/" + encodeURIComponent(row.task.id)}
                  >
                    Tag task
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
        {last > 0 && (
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              disabled={!shown}
              onClick={() => setPage(shown - 1)}
            >
              Previous
            </Button>
            <span className="text-xs text-slate-600">
              {shown + 1} / {last + 1}
            </span>
            <Button
              variant="outline"
              disabled={shown === last}
              onClick={() => setPage(shown + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
