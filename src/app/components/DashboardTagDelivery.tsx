"use client";

import { FieldSelect } from "./ui/field-select";
import Link from "./WorkspaceLink";
import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  ChartNoAxesColumn,
  ChevronDown,
  SlidersHorizontal,
  Table2,
} from "lucide-react";
import {
  commissioning,
  hasModule,
  LEVELS,
  type Level,
} from "@/lib/commissioning";
import type { Project } from "@/lib/domain";
import {
  dashboardDelivery,
  deliveryDimensions,
  deliveryFilterKeys,
  deliveryLabels,
  matchingDeliveryRecords,
  type DeliveryFilters,
  type DeliveryMetric,
  type DeliveryRecord,
} from "@/lib/dashboard-delivery";
import { canRequestDashboardView } from "@/lib/dashboard-view-context";
import { dashboardViewHref } from "@/lib/dashboard-views";
import { useApp } from "../contexts/AppContext";
import { InfoPopover } from "./InfoPopover";
import { DashboardLevelLabel } from "./DashboardLevelLabel";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Button } from "./ui/button";
import styles from "./DashboardDelivery.module.css";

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
function percent(n: number, total: number) {
  if (!total) return "—";
  const rounded = Math.round((100 * n) / total);
  if (rounded === 0 && n > 0) return "<1%";
  if (rounded === 100 && n < total) return ">99%";
  return rounded + "%";
}

const states = ["approved", "underway", "notStarted", "unrecorded"] as const;
const tagReport = { kind: "report", report: "tags" } as const;
type Counts = Record<DeliveryMetric, number>;
function StatusBar({
  level,
  counts,
  inspect,
}: {
  level: Level;
  counts: Counts;
  inspect?: (selection: Selection) => void;
}) {
  return (
    <span className={styles.bar} aria-hidden={inspect ? undefined : true}>
      {states.map((key) => {
        const n = counts[key];
        if (!n) return null;
        const label = `${level} · ${deliveryLabels[key]} · ${number(n)} of ${number(counts.required)} (${percent(n, counts.required)})`;
        const style = { flexGrow: n };
        const value = number(n);
        const contents = (
          <span className={styles.barValue} data-long={value.length > 3}>
            {value}
          </span>
        );
        return inspect ? (
          <button
            type="button"
            key={key}
            className={styles.segment}
            data-state={key}
            style={style}
            aria-label={label + ". View asset tags"}
            title={label}
            onClick={() => inspect({ level, metric: key })}
          >
            {contents}
          </button>
        ) : (
          <span
            key={key}
            className={styles.segment}
            data-state={key}
            style={style}
            title={label}
          >
            {contents}
          </span>
        );
      })}
    </span>
  );
}

export function DashboardTagDelivery({ project }: { project: Project }) {
  const { currentUser, tasks } = useApp();
  const state = commissioning(project);
  const [filters, setFilters] = useState<DeliveryFilters>({});
  const [filtering, setFiltering] = useState(false);
  const [view, setView] = useState<"distribution" | "counts">("distribution");
  const [selected, setSelected] = useState<Selection | null>(null);
  const data = useMemo(
    () => dashboardDelivery(project, tasks, filters),
    [project, tasks, filters],
  );
  const dimensions = useMemo(
    () =>
      deliveryFilterKeys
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
  const canOpenTags = canRequestDashboardView(currentUser, tagReport);
  const tagReportHref = dashboardViewHref(project.id, tagReport);
  const tagScope = new URLSearchParams();
  for (const key of deliveryFilterKeys) {
    const value = filters[key];
    if (value !== undefined) tagScope.set(key, value);
  }
  const activeLevels = LEVELS.flatMap((level) => {
    const checklist = data.checklistProgress.get(level);
    return checklist ? [{ level, checklist }] : [];
  });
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
      <button className={styles.coverageLink} onClick={() => setSelected(key)}>
        {label}
      </button>
    ) : (
      <span>{label}</span>
    );
  };
  const info = (
    <InfoPopover label="How tag progress is calculated">
      <p>
        Level cards count required checklist items equally. Approved items earn
        full credit and items in review earn half credit. The total is rounded
        up to a whole percent.
      </p>
      <p>
        Each applicable asset and level counts once. No record means the tag is
        required and has no task or checksheet. Not started means a record
        exists with no recorded work.
      </p>
      <p>
        Tests passed counts tags with every applicable required check passed, or
        a recorded passing result on a tag without a sheet. Approved counts the
        final RACI decision or the recorded tag approval. Distribution and
        Counts use the applicable tags at that level.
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
        <strong>{number(count)}</strong>
        {(metric === "approved" || metric === "passed") && (
          <small>{percent(count, total)}</small>
        )}
      </>
    );
    return canInspect ? (
      <button
        type="button"
        onClick={() => setSelected({ level, metric })}
        className={styles.metric}
        aria-label={`${level} ${deliveryLabels[metric]}, ${count} of ${total}. View asset tags`}
      >
        {contents}
      </button>
    ) : (
      <span className={styles.metric}>{contents}</span>
    );
  };
  return (
    <section aria-label="Asset tag progress" className={styles.panel}>
      <div className={styles.heading}>
        <div className="flex items-center">
          <h2>Asset tag progress</h2>
          {info}
        </div>
        {dimensions.length > 0 && (
          <button
            type="button"
            onClick={() => setFiltering(!filtering)}
            aria-expanded={filtering}
            className={styles.action}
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
              <FieldSelect
                aria-label={label}
                className="min-h-10 max-w-full"
                value={filters[key] === undefined ? "" : "v:" + filters[key]}
                onValueChange={(selectedValue) => {
                  const value = selectedValue;
                  setFilters((previous) => {
                    const next = { ...previous };
                    if (value) next[key] = value.slice(2);
                    else delete next[key];
                    return next;
                  });
                }}
                options={[
                  { value: "", label: "All" },
                  ...values.map((v) => ({
                    value: "v:" + v,
                    label: v || "Not recorded",
                  })),
                ]}
              />
            </label>
          ))}
          {filterCount > 0 && (
            <Button variant="ghost" onClick={() => setFilters({})}>
              Reset
            </Button>
          )}
        </div>
      )}
      {canTasks && activeLevels.length > 0 && (
        <ul aria-label="Tag levels" className={styles.levelCards}>
          {activeLevels.map(({ level, checklist }) => {
            const {
              percent: progress,
              required,
              approved,
              inReview,
            } = checklist;
            const params = new URLSearchParams(tagScope);
            params.set("level", level);
            const summary = required
              ? `${number(required)} required ${required === 1 ? "item" : "items"}`
              : "No required items";
            const progressLabel =
              progress !== null
                ? `${progress}% checklist progress. ${summary}. ${number(approved)} approved, ${number(inReview)} in review.`
                : `${summary}.`;
            const contents = (
              <>
                <span className={styles.levelCardHeader}>
                  <DashboardLevelLabel
                    level={level}
                    presentation={state.config.phasePresentation}
                    compact
                  />
                  {canOpenTags && <ArrowUpRight size={14} aria-hidden="true" />}
                </span>
                <strong className={styles.levelCardValue}>
                  {progress === null ? "—" : `${progress}%`}
                </strong>
                <span className={styles.levelCardTrack} aria-hidden="true">
                  <span style={{ width: `${progress ?? 0}%` }} />
                </span>
                <span className={styles.levelCardSummary}>
                  {summary}
                  {required > 0 && (
                    <>
                      <br />
                      {number(approved)} approved · {number(inReview)} in review
                    </>
                  )}
                </span>
              </>
            );
            return (
              <li key={level}>
                {canOpenTags ? (
                  <Link
                    className={styles.levelCard}
                    href={`${tagReportHref}&${params}`}
                    aria-label={`Open ${level} tags. ${progressLabel}`}
                  >
                    {contents}
                  </Link>
                ) : (
                  <div className={styles.levelCard}>{contents}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {levels.length && canTasks ? (
        <>
          <div className={styles.tagToolbar}>
            <ul aria-label="Tag status legend" className={styles.legend}>
              {states
                .filter((key) => key !== "unrecorded" || metrics.includes(key))
                .map((key) => (
                  <li key={key}>
                    <i
                      aria-hidden="true"
                      className={styles.swatch}
                      data-state={key}
                    />
                    {deliveryLabels[key]}
                  </li>
                ))}
            </ul>
            <div
              className={styles.switch}
              role="group"
              aria-label="Tag progress view"
            >
              <button
                type="button"
                aria-pressed={view === "distribution"}
                onClick={() => setView("distribution")}
              >
                <ChartNoAxesColumn size={15} aria-hidden="true" /> Distribution
              </button>
              <button
                type="button"
                aria-pressed={view === "counts"}
                onClick={() => setView("counts")}
              >
                <Table2 size={15} aria-hidden="true" /> Counts
              </button>
            </div>
          </div>
          <table className={styles.matrix} data-view={view}>
            <caption className="sr-only">
              Required tags by level and their recorded progress
            </caption>
            <thead>
              <tr>
                <th scope="col">Tag level</th>
                {view === "distribution" ? (
                  <>
                    <th scope="col">Required</th>
                    <th className={styles.distributionHeading} scope="col">
                      Tag status
                    </th>
                    <th scope="col">Approved</th>
                    <th scope="col">Tests passed</th>
                  </>
                ) : (
                  metrics.map((key) => (
                    <th key={key} scope="col">
                      {deliveryLabels[key]}
                    </th>
                  ))
                )}
              </tr>
            </thead>
            <tbody>
              {levels.map(([level, counts]) => (
                <tr key={level}>
                  <th scope="row">
                    <DashboardLevelLabel
                      level={level}
                      presentation={state.config.phasePresentation}
                    />
                  </th>
                  {view === "distribution" ? (
                    <>
                      <td>
                        {metricButton(
                          level,
                          "required",
                          counts.required,
                          counts.required,
                        )}
                      </td>
                      <td className={styles.distributionCell}>
                        {canInspect ? (
                          <StatusBar
                            level={level}
                            counts={counts}
                            inspect={setSelected}
                          />
                        ) : (
                          <>
                            <StatusBar level={level} counts={counts} />
                            <span className="sr-only">
                              {states
                                .map(
                                  (key) =>
                                    deliveryLabels[key] +
                                    " " +
                                    number(counts[key]),
                                )
                                .join(", ")}
                            </span>
                          </>
                        )}
                      </td>
                      <td>
                        {metricButton(
                          level,
                          "approved",
                          counts.approved,
                          counts.required,
                        )}
                      </td>
                      <td>
                        {metricButton(
                          level,
                          "passed",
                          counts.passed,
                          counts.required,
                        )}
                      </td>
                    </>
                  ) : (
                    metrics.map((key) => (
                      <td key={key}>
                        {metricButton(level, key, counts[key], counts.required)}
                      </td>
                    ))
                  )}
                </tr>
              ))}
            </tbody>
          </table>
          <div className={styles.mobileMatrix}>
            {levels.map(([level, counts]) => (
              <details key={level}>
                <summary>
                  <span className={styles.mobileSummary}>
                    <span className={styles.mobileLabel}>
                      <DashboardLevelLabel
                        level={level}
                        presentation={state.config.phasePresentation}
                      />
                    </span>
                    <span className={styles.mobileApproved}>
                      <strong>
                        {percent(counts.approved, counts.required)}
                      </strong>{" "}
                      approved
                    </span>
                    <ChevronDown aria-hidden="true" size={15} />
                  </span>
                  <StatusBar level={level} counts={counts} />
                  <span className="sr-only">
                    {number(counts.approved)} of {number(counts.required)}{" "}
                    approved. Show counts.
                  </span>
                </summary>
                <dl>
                  {metrics.map((key) => (
                    <div key={key}>
                      <dt>
                        {states.some((s) => s === key) && (
                          <i
                            aria-hidden="true"
                            className={styles.swatch}
                            data-state={key}
                          />
                        )}{" "}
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
      <div className={styles.footer}>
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
            className={styles.registerLink}
          >
            Asset register <ArrowUpRight size={14} aria-hidden="true" />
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
                    prefetch={false}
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
                      prefetch={false}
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
                    prefetch={false}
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
