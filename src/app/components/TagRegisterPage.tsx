"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ListFilter,
  Table2,
} from "lucide-react";
import { commissioning, LEVELS, type Level } from "@/lib/commissioning";
import {
  deliveryDimensions,
  deliveryFilterKeys,
} from "@/lib/dashboard-delivery";
import type { Project } from "@/lib/domain";
import { hasModule } from "@/lib/module-access";
import {
  buildTagRegister,
  configuredTagColours,
  canReadTagRegister,
  registerStatuses,
  tagColourName,
  tagRegisterFilters,
  tagRegisterHref,
  unassignedTagOwner,
  unconfiguredTagColour,
  type RegisterRow,
  type RegisterStatus,
  type TagRegisterFilters,
} from "@/lib/tag-register";
import { useApp } from "../contexts/AppContext";
import { AppShell } from "./AppShell";
import { TagChecklistMatrix } from "./TagChecklistMatrix";
import { useLinkedProject } from "./useLinkedProject";
import Link from "./WorkspaceLink";
import { Button } from "./ui/button";
import { FieldSelect, type FieldSelectOption } from "./ui/field-select";
import styles from "./TagRegisterPage.module.css";

const pageSize = 25;
const statuses = Object.keys(registerStatuses) as RegisterStatus[];
const number = new Intl.NumberFormat("en-GB");
const collator = new Intl.Collator("en-GB", {
  numeric: true,
  sensitivity: "base",
});

function RegisterField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value?: string;
  options: FieldSelectOption[];
  onChange: (value: string | undefined) => void;
}) {
  const choices =
    value !== undefined && !options.some((o) => o.value === value)
      ? [...options, { value, label: value || "Not recorded" }]
      : options;
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <FieldSelect
        aria-label={label}
        value={value ?? ""}
        options={choices}
        onValueChange={(v) => onChange(v || undefined)}
      />
    </label>
  );
}

function checklistLink(
  projectId: string,
  filters: TagRegisterFilters,
  row?: RegisterRow,
) {
  const base = tagRegisterHref(
    projectId,
    row ? { ...filters, level: row.level } : filters,
  );
  return `${base}&layout=checklist${row ? "&asset=" + encodeURIComponent(row.asset.id) : ""}`;
}

function ChecklistView({
  project,
  rows,
  filters,
  assetId,
  description,
  matrixLevel,
}: {
  project: Project;
  rows: RegisterRow[];
  filters: TagRegisterFilters;
  assetId: string | null;
  description: string;
  matrixLevel: string | null;
}) {
  const subset = useMemo(() => {
    const state = commissioning(project);
    const pairs = new Map<string, Set<Level>>();
    const levels = new Set<Level>();
    for (const { asset, level } of rows) {
      if (assetId && asset.id !== assetId) continue;
      const entries = pairs.get(asset.id) ?? new Set<Level>();
      entries.add(level);
      levels.add(level);
      pairs.set(asset.id, entries);
    }
    return {
      ...project,
      commissioning: {
        ...state,
        config: {
          ...state.config,
          levels: state.config.levels.filter((level) => levels.has(level)),
        },
        assets: state.assets.flatMap((asset) => {
          const permitted = pairs.get(asset.id);
          return permitted
            ? [
                {
                  ...asset,
                  levels: asset.levels.filter((level) => permitted.has(level)),
                },
              ]
            : [];
        }),
      },
    };
  }, [assetId, project, rows]);
  const back = tagRegisterHref(project.id, filters);
  if (!subset.commissioning.assets.length)
    return (
      <div className={styles.empty}>
        <h2>No matching asset tags</h2>
        <Link href={back}>Back to tag register</Link>
      </div>
    );
  return (
    <TagChecklistMatrix
      project={subset}
      level={matrixLevel || filters.level}
      levelParameter="matrixLevel"
      filters={filters.delivery}
      reportHref={back}
      scopeDescription={[
        description,
        assetId ? subset.commissioning.assets[0]?.name : null,
      ]
        .filter(Boolean)
        .join(" · ")}
    />
  );
}

function Register({ project }: { project: Project }) {
  const { currentUser, tasks, users, memberships } = useApp();
  const params = useSearchParams();
  const state = commissioning(project);
  const filters = useMemo(() => tagRegisterFilters(params), [params]);
  const canTasks = hasModule(currentUser, "tasks");
  const canAssets = hasModule(currentUser, "commissioning");
  const result = useMemo(
    () => buildTagRegister(project, tasks, filters, canTasks),
    [project, tasks, filters, canTasks],
  );
  const directory = useMemo(() => {
    const ids = new Set(
      memberships
        .filter((m) => m.projectId === project.id)
        .map((m) => m.userId),
    );
    return new Map(
      users.filter((u) => ids.has(u.id)).map((u) => [u.id, u.name]),
    );
  }, [users, memberships, project.id]);
  const owners = useMemo(
    () =>
      [
        ...new Set(
          tasks
            .filter(
              (t) =>
                t.projectId === project.id &&
                t.cx?.kind === "tag" &&
                t.assignedTo,
            )
            .map((t) => t.assignedTo!),
        ),
      ]
        .map((id) => ({
          value: id,
          label: directory.get(id) || "Assigned person unavailable",
        }))
        .sort((a, b) => collator.compare(a.label, b.label)),
    [tasks, project.id, directory],
  );
  const levels = LEVELS.filter((level) => state.config.levels.includes(level));
  const levelName = (level: string) => {
    const label = state.config.phasePresentation?.[level as Level]?.label;
    return label && level !== label ? `${level} · ${label}` : level;
  };
  const colours = configuredTagColours(project)
    .map(({ hex }) => hex)
    .sort()
    .map((hex) => ({ value: hex, label: `${tagColourName(hex)} · ${hex}` }));
  const shades = [
    ...new Set(colours.map(({ value }) => tagColourName(value))),
  ].sort();
  const person = (id?: string) =>
    !canTasks
      ? "Task access required"
      : !id || id === unassignedTagOwner
        ? "Unassigned"
        : directory.get(id) || "Assigned person unavailable";
  const { counts, scopeCounts } = result;
  const sortedRows = useMemo(
    () =>
      [...result.rows].sort(
        (a, b) =>
          LEVELS.indexOf(a.level) - LEVELS.indexOf(b.level) ||
          collator.compare(a.asset.name, b.asset.name) ||
          collator.compare(a.asset.id, b.asset.id),
      ),
    [result.rows],
  );
  const query = params.toString();
  const [offset, setOffset] = useState({ query: "", page: 0 });
  const pages = Math.ceil(sortedRows.length / pageSize);
  const page =
    offset.query === query ? Math.min(offset.page, Math.max(0, pages - 1)) : 0;
  function apply(next: TagRegisterFilters) {
    window.history.pushState(null, "", tagRegisterHref(project.id, next));
  }
  const scopeText = [
    filters.owner ? `Tag assignee · ${person(filters.owner)}` : "",
    filters.colour
      ? `Level colour · ${filters.colour === unconfiguredTagColour ? "Not set" : filters.colour}`
      : "",
    filters.status
      ? filters.status === "open"
        ? "Open tags"
        : registerStatuses[filters.status as RegisterStatus] || filters.status
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (params.get("layout") === "checklist")
    return (
      <ChecklistView
        project={project}
        rows={result.rows}
        filters={filters}
        assetId={params.get("asset")}
        description={scopeText}
        matrixLevel={params.get("matrixLevel")}
      />
    );
  const assetScope = deliveryFilterKeys.filter(
    (key) => filters.delivery?.[key] !== undefined,
  );
  return (
    <article className={styles.register}>
      <header className={styles.heading}>
        <div>
          <h2>Tag register</h2>
          <p>{project.name}</p>
        </div>
        <Button asChild variant="outline">
          <Link href={checklistLink(project.id, filters)}>
            <Table2 aria-hidden="true" /> Checklist matrix
          </Link>
        </Button>
      </header>
      <div className={styles.filters}>
        <RegisterField
          label="Tag level"
          value={filters.level}
          options={[
            { value: "", label: "All levels" },
            ...levels.map((level) => ({
              value: level,
              label: levelName(level),
            })),
          ]}
          onChange={(level) => apply({ ...filters, level })}
        />
        <RegisterField
          label="Level colour"
          value={filters.colour}
          options={[
            { value: "", label: "All colours" },
            ...shades.map((name) => ({
              value: name.toLowerCase(),
              label: `${name} shades`,
              group: "Colour families",
            })),
            ...colours.map((option) => ({
              ...option,
              group: "Exact project colours",
            })),
            ...(levels.some(
              (level) => !state.config.phasePresentation?.[level]?.color,
            )
              ? [{ value: unconfiguredTagColour, label: "Colour not set" }]
              : []),
          ]}
          onChange={(colour) => apply({ ...filters, colour })}
        />
        {canTasks && (
          <RegisterField
            label="Tag assignee"
            value={filters.owner}
            options={[
              { value: "", label: "All people" },
              { value: unassignedTagOwner, label: "Unassigned" },
              ...owners,
            ]}
            onChange={(owner) => apply({ ...filters, owner })}
          />
        )}
        <details className={styles.dimensions} key={project.id}>
          <summary>
            <ListFilter aria-hidden="true" size={16} />
            Asset filters{assetScope.length ? ` (${assetScope.length})` : ""}
          </summary>
          <div className={styles.dimensionFields}>
            {deliveryFilterKeys.map((key) => {
              const current = filters.delivery?.[key];
              const values = [
                ...new Set(
                  state.assets.map((asset) => asset[key]?.trim() || ""),
                ),
              ].sort(collator.compare);
              return (
                <RegisterField
                  key={key}
                  label={deliveryDimensions[key]}
                  value={current === undefined ? undefined : `value:${current}`}
                  options={[
                    { value: "", label: "All" },
                    ...values.map((v) => ({
                      value: `value:${v}`,
                      label: v || "Not recorded",
                    })),
                  ]}
                  onChange={(v) =>
                    apply({
                      ...filters,
                      delivery: {
                        ...filters.delivery,
                        [key]: v?.slice(6),
                      },
                    })
                  }
                />
              );
            })}
          </div>
        </details>
      </div>
      {assetScope.length > 0 && (
        <p className={styles.context}>
          {assetScope
            .map(
              (key) =>
                `${deliveryDimensions[key]} · ${filters.delivery?.[key] || "Not recorded"}`,
            )
            .join(" / ")}
        </p>
      )}
      {!canTasks && (
        <p className={styles.context}>
          Your report includes visible checklist evidence. Viewing tag tasks and
          their assignees requires Tasks access.
        </p>
      )}
      <section className={styles.summary} aria-label="Tag workflow summary">
        <div className={styles.sectionHeading}>
          <h3>{filters.level ? levelName(filters.level) : "All levels"}</h3>
          <span>
            {number.format(scopeCounts.total)} applicable{" "}
            {scopeCounts.total === 1 ? "tag" : "tags"}
          </span>
        </div>
        <div className={styles.metrics}>
          {statuses.map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={filters.status === status}
              onClick={() =>
                apply({
                  ...filters,
                  status: filters.status === status ? undefined : status,
                })
              }
            >
              <span>{registerStatuses[status]}</span>
              <span className={styles.metricValue}>
                <strong>{number.format(scopeCounts[status])}</strong>
                <small>
                  {scopeCounts.total
                    ? Math.round(
                        (100 * scopeCounts[status]) / scopeCounts.total,
                      ) + "%"
                    : "—"}
                </small>
              </span>
            </button>
          ))}
        </div>
      </section>
      <section aria-label="Matching asset tags">
        <header className={styles.sectionHeading}>
          <div>
            <h3>Asset tags</h3>
            <p aria-live="polite">
              {number.format(counts.total)} of{" "}
              {number.format(scopeCounts.total)} applicable
              {filters.status
                ? ` · ${filters.status === "open" ? "Open" : registerStatuses[filters.status as RegisterStatus] || filters.status}`
                : ""}
            </p>
          </div>
          <div className={styles.actions}>
            <Button
              variant={filters.status === "open" ? "default" : "outline"}
              type="button"
              aria-pressed={filters.status === "open"}
              onClick={() =>
                apply({
                  ...filters,
                  status: filters.status === "open" ? undefined : "open",
                })
              }
            >
              Open tags ({number.format(scopeCounts.open)})
            </Button>
            {(filters.level ||
              filters.colour ||
              filters.owner ||
              filters.status ||
              assetScope.length > 0) && (
              <Button variant="ghost" onClick={() => apply({})}>
                Clear filters
              </Button>
            )}
          </div>
        </header>
        {filters.status === "open" && counts.missing > 0 && (
          <p className={styles.context}>
            {number.format(counts.missing)}{" "}
            {counts.missing === 1 ? "open tag has" : "open tags have"} an
            unconfirmed status.
          </p>
        )}
        {sortedRows.length ? (
          <>
            <div className={styles.gridHeader} aria-hidden="true">
              <span>Equipment / tag</span>
              <span>Workflow evidence</span>
              <span>Tag assignee</span>
              <span>Records</span>
            </div>
            <ul className={styles.rows}>
              {sortedRows
                .slice(page * pageSize, (page + 1) * pageSize)
                .map((row) => (
                  <li key={`${row.asset.id}\0${row.level}`}>
                    <div className={styles.identity}>
                      {canAssets ? (
                        <Link
                          href={`/assets?${new URLSearchParams({ projectId: project.id, asset: row.asset.id })}`}
                        >
                          {row.asset.name}
                        </Link>
                      ) : (
                        <strong>{row.asset.name}</strong>
                      )}
                      <span className={styles.assetRef}>
                        {row.asset.clientAssetId || row.asset.id} ·{" "}
                        {row.asset.equipmentType}
                      </span>
                      <span className={styles.level}>
                        {row.colour && (
                          <i
                            aria-hidden="true"
                            style={{ backgroundColor: row.colour }}
                          />
                        )}
                        {levelName(row.level)}
                      </span>
                    </div>
                    <div>
                      <strong>{registerStatuses[row.status]}</strong>
                      <span className={styles.basis}>{row.basis}</span>
                    </div>
                    <div className={styles.assignee}>
                      <span className={styles.mobileLabel}>Tag assignee</span>
                      {person(row.owner)}
                    </div>
                    <div className={styles.links}>
                      <Link
                        href={checklistLink(project.id, filters, row)}
                        aria-label={`Checklist for ${row.asset.name} ${row.level}`}
                      >
                        Checklist <ArrowUpRight aria-hidden="true" size={13} />
                      </Link>
                      {row.task && canTasks && (
                        <Link
                          href={`/tasks/${encodeURIComponent(row.task.id)}`}
                          aria-label={`Tag task for ${row.asset.name} ${row.level}`}
                        >
                          Tag task <ArrowUpRight aria-hidden="true" size={13} />
                        </Link>
                      )}
                    </div>
                  </li>
                ))}
            </ul>
            {pages > 1 && (
              <div className={styles.paging}>
                <Button
                  aria-label="Previous tags"
                  variant="outline"
                  disabled={!page}
                  onClick={() => setOffset({ query, page: page - 1 })}
                >
                  <ChevronLeft />
                </Button>
                <span>
                  Page {page + 1} of {pages}
                </span>
                <Button
                  aria-label="Next tags"
                  variant="outline"
                  disabled={page + 1 >= pages}
                  onClick={() => setOffset({ query, page: page + 1 })}
                >
                  <ChevronRight />
                </Button>
              </div>
            )}
          </>
        ) : (
          <p className={styles.empty}>
            {levels.length
              ? "No asset tags match these filters."
              : "This project has no active tag levels."}
          </p>
        )}
      </section>
    </article>
  );
}

export function TagRegisterPage() {
  const linked = useLinkedProject();
  const { currentUser } = useApp();
  return (
    <AppShell title="Tags" wide>
      {!canReadTagRegister(currentUser) || linked.unavailable ? (
        <p role="alert">This tag register is unavailable to your account.</p>
      ) : linked.opening ? (
        <p role="status">Opening your project…</p>
      ) : linked.project ? (
        <Register key={linked.project.id} project={linked.project} />
      ) : (
        <p>Select a project to view its tags.</p>
      )}
    </AppShell>
  );
}
