"use client";

import { FieldSelect } from "./ui/field-select";
import Link from "./WorkspaceLink";
import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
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
import {
  buildTagRegister,
  canReadTagRegister,
  configuredTagColours,
  tagColourName,
  tagRegisterFilters,
  tagRegisterHref,
  unassignedTagOwner,
  unconfiguredTagColour,
} from "@/lib/tag-register";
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
import executive from "./DashboardExecutive.module.css";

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
type Counts = Record<DeliveryMetric, number>;

export function DashboardTagCounts({ project }: { project: Project }) {
  const { currentUser, tasks, users } = useApp();
  const { config } = commissioning(project);
  const search = useSearchParams();
  const scopeQuery = new URLSearchParams(
    tagRegisterFilters(search).delivery,
  ).toString();
  const delivery = useMemo(
    () => Object.fromEntries(new URLSearchParams(scopeQuery)),
    [scopeQuery],
  );
  const taskAccess = hasModule(currentUser, "tasks");
  const register = useMemo(
    () => buildTagRegister(project, tasks, { delivery }, taskAccess),
    [project, tasks, delivery, taskAccess],
  );
  const colourOptions = [
    { value: "", label: "All colours" },
    ...configuredTagColours(project).map(({ hex, levels }) => ({
      value: hex,
      label: `${tagColourName(hex)} · ${levels.join(", ")}`,
    })),
    ...(config.levels.some((level) => !config.phasePresentation?.[level]?.color)
      ? [{ value: unconfiguredTagColour, label: "Colour not set" }]
      : []),
  ];
  const ownerOptions = useMemo(() => {
    const names = new Map(users.map(({ id, name }) => [id, name]));
    const assigned = new Set(
      tasks.flatMap((task) =>
        taskAccess &&
        task.projectId === project.id &&
        task.cx?.kind === "tag" &&
        task.assignedTo
          ? [task.assignedTo]
          : [],
      ),
    );
    return [
      { value: "", label: "All owners" },
      { value: unassignedTagOwner, label: "Unassigned" },
      ...[...assigned]
        .map((id) => ({
          value: id,
          label: names.get(id) ?? "Assigned person unavailable",
        }))
        .sort((a, b) => a.label.localeCompare(b.label)),
    ];
  }, [tasks, users, project.id, taskAccess]);
  const colour =
    colourOptions.find((option) => option.value === search.get("tag-colour"))
      ?.value ?? "";
  const owner =
    ownerOptions.find((option) => option.value === search.get("tag-owner"))
      ?.value ?? "";
  const coloured = !colour
    ? register.counts.total
    : colour === unconfiguredTagColour
      ? register.uncoloured
      : (register.colours.find(({ hex }) => hex === colour)?.count ?? 0);
  const open = owner
    ? (register.owners.find(({ id }) => id === owner)?.open ?? 0)
    : register.counts.open;
  function setGroup(key: "colour" | "owner", value: string) {
    const url = new URL(window.location.href);
    if (value) url.searchParams.set("tag-" + key, value);
    else url.searchParams.delete("tag-" + key);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }
  return (
    <section className={executive.tagRegister} aria-label="Tag register counts">
      <header>
        <h2>Tag register</h2>
        <Link href={tagRegisterHref(project.id, { delivery })}>
          Open register <ArrowUpRight size={14} aria-hidden />
        </Link>
      </header>
      <div className={executive.countGroup}>
        <label htmlFor="dashboard-tag-colour">Tags by colour</label>
        <FieldSelect
          id="dashboard-tag-colour"
          aria-label="Tag colour"
          value={colour}
          options={colourOptions}
          leadingIcon={
            colour && colour !== unconfiguredTagColour ? (
              <span
                className={executive.swatch}
                style={{ backgroundColor: colour }}
                aria-hidden
              />
            ) : undefined
          }
          onValueChange={(value) => setGroup("colour", value)}
        />
        <Link
          href={tagRegisterHref(project.id, { delivery, colour })}
          aria-label={`Open ${number(coloured)} tags. ${colourOptions.find((option) => option.value === colour)?.label}`}
        >
          <strong>{number(coloured)}</strong>
          <span>tags</span>
          <ArrowUpRight size={14} aria-hidden />
        </Link>
      </div>
      {taskAccess && (
        <div className={executive.countGroup}>
          <label htmlFor="dashboard-tag-owner">Open tags by owner</label>
          <FieldSelect
            id="dashboard-tag-owner"
            aria-label="Tag owner"
            value={owner}
            options={ownerOptions}
            onValueChange={(value) => setGroup("owner", value)}
          />
          <Link
            href={tagRegisterHref(project.id, {
              delivery,
              owner,
              status: "open",
            })}
            aria-label={`Open ${number(open)} unapproved tags. ${ownerOptions.find((option) => option.value === owner)?.label}`}
          >
            <strong>{number(open)}</strong>
            <span>open</span>
            <ArrowUpRight size={14} aria-hidden />
          </Link>
        </div>
      )}
    </section>
  );
}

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

export function DashboardTagDelivery({
  project,
  compact = false,
  vendor,
}: {
  project: Project;
  compact?: boolean;
  vendor?: string;
}) {
  const { currentUser, tasks } = useApp();
  const state = commissioning(project);
  const search = useSearchParams();
  const selection = useMemo(() => {
    const values: DeliveryFilters = {};
    for (const key of deliveryFilterKeys) {
      const value = search.get("tag-" + key);
      if (value !== null && (key !== "vendor" || vendor === undefined))
        values[key] = value;
    }
    return values;
  }, [search, vendor]);
  function setFilters(values: DeliveryFilters) {
    const url = new URL(window.location.href);
    for (const key of deliveryFilterKeys) {
      if (values[key] === undefined) url.searchParams.delete("tag-" + key);
      else url.searchParams.set("tag-" + key, values[key]);
    }
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }
  const filters = useMemo(
    () => (vendor === undefined ? selection : { ...selection, vendor }),
    [selection, vendor],
  );
  const [filtering, setFiltering] = useState(false);
  const [view, setView] = useState<"distribution" | "counts">("distribution");
  const [selected, setSelected] = useState<Selection | null>(null);
  const [levelPage, setLevelPage] = useState(0);
  const data = useMemo(
    () => dashboardDelivery(project, tasks, filters),
    [project, tasks, filters],
  );
  const dimensions = useMemo(
    () =>
      deliveryFilterKeys
        .filter((key) => key !== "vendor" || vendor === undefined)
        .map((key) => ({
          key,
          label: deliveryDimensions[key],
          values: [
            ...new Set(state.assets.map((a) => a[key]?.trim() ?? "")),
          ].sort((a, b) => a.localeCompare(b)),
        }))
        .filter((d) => d.values.some(Boolean)),
    [state.assets, vendor],
  );
  const canTasks = hasModule(currentUser, "tasks");
  const canAssets = hasModule(currentUser, "commissioning");
  const canInspect = canAssets || hasModule(currentUser, "reports");
  const canOpenTags = canReadTagRegister(currentUser);
  const activeLevels = LEVELS.flatMap((level) => {
    const checklist = data.checklistProgress.get(level);
    return checklist ? [{ level, checklist }] : [];
  });
  const pageSize = 4;
  const pages = Math.ceil(activeLevels.length / pageSize);
  const page = Math.min(levelPage, Math.max(0, pages - 1));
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
  const filterCount = Object.keys(selection).length;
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
        Each required checklist item counts equally across the selected assets.
        Approved items earn full credit and items in review earn half credit.
        Each percentage rounds up after counting the items in its scope. A dash
        means there are no required items.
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
    <section
      aria-label="Asset tag progress"
      className={styles.panel}
      data-compact={compact || undefined}
    >
      <div className={styles.heading}>
        <div className="flex items-center">
          <h2>
            {vendor ? (
              `Tag progress · ${vendor}`
            ) : compact ? (
              <>
                <span className={executive.fullTagTitle}>
                  Asset tag progress
                </span>
                <span className={executive.shortTagTitle}>Tag progress</span>
              </>
            ) : (
              "Asset tag progress"
            )}
          </h2>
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
                  const next = { ...selection };
                  if (selectedValue) next[key] = selectedValue.slice(2);
                  else delete next[key];
                  setFilters(next);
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
        <>
          <div className={styles.overallProgress}>
            <span>
              {data.scopedAssets.length === 0
                ? filterCount
                  ? "No assets match these filters"
                  : "No assets registered"
                : data.overallChecklist.required
                  ? "Overall tag register"
                  : "No required checklist items"}
            </span>
            <strong aria-label="Overall tag register progress">
              {data.overallChecklist.percent === null
                ? "—"
                : data.overallChecklist.percent + "%"}
            </strong>
          </div>
          <ul
            aria-label="Tag levels"
            className={styles.levelLines}
            data-many={activeLevels.length > 6 || undefined}
          >
            {activeLevels.map(({ level, checklist }, index) => {
              const {
                percent: progress,
                required,
                approved,
                inReview,
              } = checklist;
              const stage = state.config.phasePresentation?.[level];
              const summary = required
                ? `${number(required)} required ${required === 1 ? "item" : "items"}`
                : "No required items";
              const progressLabel =
                progress !== null
                  ? `${progress}% checklist progress. ${summary}. ${number(approved)} approved, ${number(inReview)} in review.`
                  : `${summary}.`;
              const contents = (
                <>
                  <span className={styles.levelLineCaption}>
                    <span>
                      <b>{level}</b>
                      {stage?.label &&
                        stage.label !== level &&
                        ` · ${stage.label}`}
                    </span>
                    <strong>{progress === null ? "—" : `${progress}%`}</strong>
                  </span>
                  <span
                    className={styles.levelLineTrack}
                    aria-hidden="true"
                    data-missing={progress === null || undefined}
                  >
                    <span
                      style={{
                        width: `${progress ?? 0}%`,
                        backgroundColor: stage?.color ?? "#2563eb",
                      }}
                    />
                  </span>
                </>
              );
              return (
                <li
                  key={level}
                  data-on-page={Math.floor(index / pageSize) === page}
                >
                  {canOpenTags ? (
                    <Link
                      className={styles.levelLine}
                      href={tagRegisterHref(project.id, {
                        level,
                        delivery: filters,
                      })}
                      aria-label={`Open ${level} tags. ${progressLabel}`}
                      aria-description={stage?.label}
                      title={progressLabel}
                    >
                      {contents}
                    </Link>
                  ) : (
                    <div
                      className={styles.levelLine}
                      aria-label={progressLabel}
                      title={progressLabel}
                    >
                      {contents}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {compact && activeLevels.length > 6 && (
            <div
              className={styles.levelPager}
              role="group"
              aria-label="Tag level pages"
            >
              <button
                type="button"
                disabled={page === 0}
                onClick={() => setLevelPage(page - 1)}
                aria-label="Previous tag levels"
              >
                <ChevronLeft size={17} aria-hidden />
              </button>
              <span aria-live="polite">
                Levels {page * pageSize + 1}–
                {Math.min((page + 1) * pageSize, activeLevels.length)} of{" "}
                {activeLevels.length}
              </span>
              <button
                type="button"
                disabled={page === pages - 1}
                onClick={() => setLevelPage(page + 1)}
                aria-label="Next tag levels"
              >
                <ChevronRight size={17} aria-hidden />
              </button>
            </div>
          )}
        </>
      )}
      {(!compact || !canTasks || !activeLevels.length) && (
        <>
          {levels.length && canTasks ? (
            <>
              <div className={styles.tagToolbar}>
                <ul aria-label="Tag status legend" className={styles.legend}>
                  {states
                    .filter(
                      (key) => key !== "unrecorded" || metrics.includes(key),
                    )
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
                    <ChartNoAxesColumn size={15} aria-hidden="true" />{" "}
                    Distribution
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
                            {metricButton(
                              level,
                              key,
                              counts[key],
                              counts.required,
                            )}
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
                            {metricButton(
                              level,
                              key,
                              counts[key],
                              counts.required,
                            )}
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
                  "/assets?" + new URLSearchParams({ projectId: project.id })
                }
                className={styles.registerLink}
              >
                Asset register <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            )}
          </div>
        </>
      )}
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
