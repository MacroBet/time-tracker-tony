"use client";

import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  ListFilter,
  Search,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { assetFieldOptions } from "@/lib/asset-register";
import {
  assetRegisterPage,
  assetStatusRecords,
  assetTypeGroups,
  assetTypeKey,
  type AssetStatusRecord,
  type AssetTypeFilters,
} from "@/lib/asset-type-register";
import { commissioning, tagReviewLabels } from "@/lib/commissioning";
import { type Project } from "@/lib/domain";
import { hasModule } from "@/lib/module-access";
import { useApp } from "../contexts/AppContext";
import { AppShell } from "./AppShell";
import { OverviewDetailsData } from "./OverviewDetailsData";
import { TagLevel } from "./TagLevel";
import { FieldSelect, type FieldSelectOption } from "./ui/field-select";
import { Input } from "./ui/input";
import { useLinkedProject } from "./useLinkedProject";
import styles from "./AssetTypeWorkspace.module.css";

function registerHref(projectId: string, assetId?: string) {
  const params = new URLSearchParams({ projectId, view: "assets" });
  if (assetId) params.set("asset", assetId);
  return `/commissioning?${params}`;
}

function Pager({
  page,
  pages,
  label,
  onChange,
}: {
  page: number;
  pages: number;
  label: string;
  onChange: (page: number) => void;
}) {
  if (pages <= 1) return null;
  return (
    <nav className={styles.pager} aria-label={label}>
      <button
        type="button"
        disabled={!page}
        onClick={() => onChange(page - 1)}
        aria-label={`Previous ${label}`}
      >
        Previous
      </button>
      <span>
        Page {page + 1} of {pages}
      </span>
      <button
        type="button"
        disabled={page === pages - 1}
        onClick={() => onChange(page + 1)}
        aria-label={`Next ${label}`}
      >
        Next
      </button>
    </nav>
  );
}

type RecordLink = {
  id: string;
  label: string;
  href: string;
  download?: boolean;
  context?: string;
};
function LinkedRecords({
  title,
  items,
}: {
  title: string;
  items: RecordLink[];
}) {
  const [limit, setLimit] = useState(8);
  if (!items.length) return null;
  return (
    <details className={styles.records}>
      <summary>
        {title} <span>({items.length})</span>
      </summary>
      <ul>
        {items.slice(0, limit).map((item) => (
          <li key={item.id}>
            {item.download ? (
              <a
                href={item.href}
                aria-describedby={
                  item.context
                    ? `asset-file-${encodeURIComponent(item.id)}`
                    : undefined
                }
              >
                {item.label}
              </a>
            ) : (
              <Link prefetch={false} href={item.href}>
                {item.label}
              </Link>
            )}
            {item.context && (
              <small id={`asset-file-${encodeURIComponent(item.id)}`}>
                {item.context}
              </small>
            )}
          </li>
        ))}
      </ul>
      {items.length > limit && (
        <button
          className={styles.textButton}
          type="button"
          onClick={() => setLimit(limit + 8)}
        >
          Show more ({items.length - limit} remaining)
        </button>
      )}
    </details>
  );
}

function AssetDetails({
  project,
  row,
  taskAccess,
}: {
  project: Project;
  row: AssetStatusRecord;
  taskAccess: boolean;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    heading.current?.scrollIntoView({ block: "nearest" });
  }, [row.asset.id]);
  const { asset } = row;
  const state = commissioning(project);
  const fields = [
    ["Asset ID", asset.id],
    ["Client asset ID", asset.clientAssetId],
    ["Location", asset.location],
    ["Area", asset.area],
    ["Floor", asset.floor],
    ["Phase", asset.phase],
    ["Vendor", asset.vendor],
    ["Owner", asset.owner],
    ["Serial number", asset.serialNumber],
    ["Programme activity", asset.programmeActivityId],
  ].filter((field) => field[1]);
  const sheetHref = (id: string) =>
    `/checksheets?${new URLSearchParams({ projectId: project.id, sheet: id })}`;
  return (
    <section className={styles.detail} aria-label={`Details for ${asset.id}`}>
      <header>
        <h3 ref={heading} tabIndex={-1}>
          {asset.name}
        </h3>
        <Link prefetch={false} href={registerHref(project.id, asset.id)}>
          Open asset record <ExternalLink size={14} aria-hidden="true" />
        </Link>
      </header>
      <dl>
        {fields.map(([name, value]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {!!row.tags.length && (
        <div className={styles.tagReviews}>
          <h4>Tag reviews</h4>
          <ul>
            {[...row.tags]
              .sort(
                (a, b) =>
                  state.config.levels.indexOf(a.level) -
                  state.config.levels.indexOf(b.level),
              )
              .map((tag) => {
                const href = tag.raci
                  ? sheetHref(tag.raci.sheetId)
                  : tag.task && taskAccess
                    ? `/tasks/${encodeURIComponent(tag.task.id)}#test-sheet`
                    : undefined;
                const label = !tag.applicable
                  ? "Not applicable"
                  : tag.review
                    ? tagReviewLabels[tag.review]
                    : tag.approved
                      ? "Approved"
                      : tag.raci || tag.task
                        ? "No recorded approval"
                        : "No visible record";
                return (
                  <li key={tag.level}>
                    <TagLevel
                      level={tag.level}
                      presentation={state.config.phasePresentation}
                    />{" "}
                    {href ? (
                      <Link prefetch={false} href={href}>
                        {label}
                      </Link>
                    ) : (
                      <span>{label}</span>
                    )}
                  </li>
                );
              })}
          </ul>
        </div>
      )}
      {taskAccess && (
        <LinkedRecords
          title="Open issues"
          items={row.issues.map((task) => ({
            id: task.id,
            label: task.title,
            href: `/tasks/${encodeURIComponent(task.id)}`,
          }))}
        />
      )}
      <LinkedRecords
        title="Checksheets"
        items={row.sheets.map((sheet) => ({
          id: sheet.id,
          label: [sheet.templateName, sheet.level].filter(Boolean).join(" · "),
          href: sheetHref(sheet.id),
        }))}
      />
      <LinkedRecords
        title="Task evidence"
        items={row.files.map((file) => ({
          id: file.id,
          label: file.name,
          context: file.taskTitle,
          href: `/api/attachments/${encodeURIComponent(file.id)}`,
          download: true,
        }))}
      />
      {!row.sheets.length && !row.files.length && (
        <p className={styles.note}>
          No linked checksheets or task files in your records.
        </p>
      )}
    </section>
  );
}

function SummaryCounts({
  descriptionId,
  approved,
  applicable,
  issues,
  sheets,
  taskAccess,
}: {
  descriptionId: string;
  approved: number;
  applicable: number;
  issues: number;
  sheets: number;
  taskAccess: boolean;
}) {
  return (
    <>
      <span className="sr-only" id={descriptionId}>
        {taskAccess
          ? `${approved} of ${applicable} applicable tags approved, ${issues} open issues, ${sheets} checksheets`
          : `${sheets} checksheets`}
      </span>
      <span className={styles.stat}>
        {(!taskAccess || applicable > 0) && (
          <span className={styles.mobileLabel}>Tags </span>
        )}
        {!taskAccess ? (
          "—"
        ) : applicable ? (
          `${approved} / ${applicable}`
        ) : (
          <span className={styles.muted}>No applicable tags</span>
        )}
      </span>
      <span className={styles.stat} data-attention={taskAccess && issues > 0}>
        <span className={styles.mobileLabel}>Issues </span>
        {taskAccess ? issues : "—"}
      </span>
      <span className={styles.stat}>
        <span className={styles.mobileLabel}>Sheets </span>
        {sheets}
      </span>
    </>
  );
}

function FilterField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: FieldSelectOption[];
  onChange: (value: string) => void;
}) {
  return (
    <label className={styles.filterField}>
      <span>{label}</span>
      <FieldSelect
        aria-label={label}
        value={value}
        options={options}
        onValueChange={onChange}
      />
    </label>
  );
}

export function AssetTypeWorkspace() {
  const { project, opening, unavailable } = useLinkedProject();
  return (
    <AppShell
      title="Assets"
      wide
      subtitle="Browse equipment, tag approvals and supporting records."
    >
      {unavailable ? (
        <p role="alert">
          This project is not available to your account. Choose an assigned
          project.
        </p>
      ) : opening ? (
        <p role="status">Opening the linked project…</p>
      ) : project ? (
        <OverviewDetailsData>
          <AssetTypes key={project.id} project={project} />
        </OverviewDetailsData>
      ) : (
        <p>No project assigned.</p>
      )}
    </AppShell>
  );
}

function AssetTypes({ project }: { project: Project }) {
  const { currentUser, tasks, attachments } = useApp();
  const taskAccess = hasModule(currentUser, "tasks");
  const params = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const state = useMemo(() => commissioning(project), [project]);
  const records = useMemo(
    () => assetStatusRecords(project, tasks, attachments),
    [project, tasks, attachments],
  );
  const typeNames = useMemo(() => {
    const names = new Map<string, string>();
    for (const asset of state.assets) {
      const key = assetTypeKey(asset.equipmentType);
      if (!names.has(key))
        names.set(key, asset.equipmentType?.trim() || "Type not recorded");
    }
    return names;
  }, [state.assets]);
  const filter = useMemo<AssetTypeFilters>(
    () => ({
      type: params.get("type") || "",
      typeMissing: params.get("typeMissing") === "1",
      query: params.get("query") || "",
      equipmentType: params.get("equipmentType") || "",
      location: params.get("location") || "",
      area: params.get("area") || "",
      phase: params.get("phase") || "",
      phaseField: params.get("phaseField") || "",
      supply: params.get("supply") || "",
      unconfigured: params.get("tags") === "unconfigured",
    }),
    [params],
  );
  const groups = useMemo(
    () => assetTypeGroups(state.assets, records, filter, state.programmeId),
    [state.assets, records, filter, state.programmeId],
  );
  const count = groups.reduce((sum, group) => sum + group.rows.length, 0);
  const filterCount = Object.values(filter).filter(Boolean).length;
  const selected = params.get("asset");
  const selection = selected ? records.get(selected) : undefined;
  const selectedType = selection
    ? assetTypeKey(selection.asset.equipmentType)
    : undefined;
  const selectedGroup = selection
    ? groups.findIndex(
        (group) => group.key === selectedType && group.rows.includes(selection),
      )
    : -1;
  const typeFilter = filter.typeMissing
    ? ""
    : filter.type
      ? assetTypeKey(filter.type)
      : undefined;
  const expanded = params.get("expanded");
  const expandedKey =
    selectedGroup >= 0
      ? selectedType
      : expanded !== null
        ? assetTypeKey(expanded)
        : typeFilter;
  const collapsed = params.get("collapsed") === "1";
  const groupPage = assetRegisterPage(
    groups,
    Number(params.get("typesPage")),
    15,
    selectedGroup,
  );

  function change(values: Record<string, string | null>, push = false) {
    const url = new URL(window.location.href);
    url.searchParams.set("projectId", project.id);
    for (const [key, value] of Object.entries(values)) {
      if (value === null) url.searchParams.delete(key);
      else url.searchParams.set(key, value);
    }
    const href = url.pathname + url.search;
    if (push) window.history.pushState(null, "", href);
    else window.history.replaceState(null, "", href);
  }
  function setFilter(
    key: string,
    value: string | null,
    extra: Record<string, string | null> = {},
  ) {
    change({
      [key]: value,
      expanded: null,
      collapsed: null,
      typesPage: null,
      assetPage: null,
      asset: null,
      ...extra,
    });
  }
  function reset() {
    window.history.replaceState(
      null,
      "",
      `/assets?${new URLSearchParams({ projectId: project.id })}`,
    );
  }
  function choicesFor(field: "area" | "phase") {
    const options = [
      { value: "all", label: field === "area" ? "All areas" : "All phases" },
      { value: "missing", label: "Not recorded" },
      ...assetFieldOptions(state.assets, field),
    ];
    const value = selectedFields[field];
    if (value && !options.some((option) => option.value === value))
      options.push({
        value,
        label: value.startsWith("value:")
          ? value.slice(6)
          : value.startsWith("contains:")
            ? `Contains “${value.slice(9)}”`
            : value,
      });
    return options;
  }
  const selectedFields = {
    area: filter.area,
    phase: filter.phaseField || (filter.phase && "contains:" + filter.phase),
  };
  const exactType =
    typeFilter === undefined
      ? "all"
      : typeFilter === ""
        ? "missing"
        : "value:" + typeFilter;
  const typeOptions = [
    { value: "all", label: "All types" },
    ...[...typeNames]
      .filter(([key]) => key)
      .sort((a, b) => a[1].localeCompare(b[1]))
      .map(([key, label]) => ({ value: "value:" + key, label })),
    ...(typeNames.has("") || filter.typeMissing
      ? [{ value: "missing", label: "Type not recorded" }]
      : []),
  ];
  if (filter.type && !typeOptions.some((option) => option.value === exactType))
    typeOptions.push({ value: exactType, label: filter.type });
  return (
    <section className={styles.register} aria-labelledby="asset-types-title">
      <div className={styles.heading}>
        <div>
          <h2 id="asset-types-title">Asset types</h2>
          <p aria-live="polite">
            {count.toLocaleString("en-GB")} {count === 1 ? "asset" : "assets"}
            {filterCount
              ? ` of ${state.assets.length.toLocaleString("en-GB")}`
              : ""}{" "}
            · {groups.length.toLocaleString("en-GB")}{" "}
            {groups.length === 1 ? "type" : "types"}
          </p>
        </div>
        {currentUser.role !== "worker" && (
          <Link
            prefetch={false}
            className={styles.manage}
            href={registerHref(project.id)}
          >
            Manage register <ExternalLink size={15} aria-hidden="true" />
          </Link>
        )}
      </div>
      <div className={styles.toolbar}>
        <label className={styles.search}>
          <Search aria-hidden="true" size={17} />
          <Input
            type="search"
            aria-label="Search assets"
            placeholder="Search by asset, type or ID"
            value={filter.query ?? ""}
            onChange={(event) => setFilter("query", event.target.value || null)}
          />
        </label>
        <button
          type="button"
          className={styles.filterToggle}
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen(!filtersOpen)}
        >
          <ListFilter size={16} aria-hidden="true" /> Filters
          {filterCount > 0 && <span>({filterCount})</span>}
        </button>
        {filterCount > 0 && (
          <button type="button" className={styles.textButton} onClick={reset}>
            Clear filters
          </button>
        )}
        {filtersOpen && (
          <div className={styles.fields}>
            <FilterField
              label="Asset type"
              value={exactType}
              options={typeOptions}
              onChange={(value) =>
                setFilter(
                  "type",
                  value.startsWith("value:")
                    ? typeNames.get(value.slice(6)) || value.slice(6)
                    : null,
                  { typeMissing: value === "missing" ? "1" : null },
                )
              }
            />
            {(["area", "phase"] as const).map((field) => (
              <FilterField
                key={field}
                label={field === "area" ? "Area" : "Phase"}
                value={selectedFields[field] || "all"}
                options={choicesFor(field)}
                onChange={(value) =>
                  field === "phase"
                    ? setFilter("phaseField", value === "all" ? null : value, {
                        phase: null,
                      })
                    : setFilter("area", value === "all" ? null : value)
                }
              />
            ))}
            <FilterField
              label="Supply"
              value={filter.supply || "all"}
              options={[
                { value: "all", label: "All supply" },
                { value: "true", label: "Client supplied" },
                { value: "false", label: "Contractor supplied" },
                { value: "unknown", label: "Not classified" },
              ]}
              onChange={(value) =>
                setFilter("supply", value === "all" ? null : value)
              }
            />
            <label className={styles.filterField}>
              <span>Location contains</span>
              <Input
                value={filter.location ?? ""}
                onChange={(event) =>
                  setFilter("location", event.target.value || null)
                }
              />
            </label>
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={filter.unconfigured}
                onChange={(event) =>
                  setFilter(
                    "tags",
                    event.target.checked ? "unconfigured" : null,
                  )
                }
              />{" "}
              Without required tags
            </label>
          </div>
        )}
      </div>
      {((groups.length === 0 && (filter.type || filter.typeMissing)) ||
        filter.equipmentType ||
        filter.location ||
        filter.phase ||
        filter.phaseField ||
        filter.area ||
        filter.supply ||
        filter.unconfigured) && (
        <p className={styles.note}>
          {[
            groups.length === 0 &&
              (filter.typeMissing ? "Type not recorded" : filter.type),
            filter.equipmentType && `Type contains “${filter.equipmentType}”`,
            filter.location && `Location contains “${filter.location}”`,
            filter.area && `Area · ${filter.area.replace(/^value:/, "")}`,
            filter.phase && `Phase contains “${filter.phase}”`,
            filter.phaseField &&
              `Phase · ${filter.phaseField.replace(/^value:/, "")}`,
            filter.supply &&
              (filter.supply === "true"
                ? "Client supplied"
                : filter.supply === "false"
                  ? "Contractor supplied"
                  : "Supply not classified"),
            filter.unconfigured && "Without required tags",
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      )}
      {!taskAccess ? (
        <p className={styles.note}>
          Task access is required for tag approval totals and issue counts.
        </p>
      ) : currentUser.role === "worker" ? (
        <p className={styles.note}>
          Counts cover the equipment and records visible to you.
        </p>
      ) : null}
      {selected && selectedGroup < 0 && (
        <p role="alert" className={styles.notice}>
          {selection
            ? "This asset is outside the current filters."
            : "This asset is unavailable in this project."}{" "}
          <button
            type="button"
            className={styles.textButton}
            onClick={() =>
              selection
                ? window.history.replaceState(
                    null,
                    "",
                    `/assets?${new URLSearchParams({ projectId: project.id, asset: selected })}`,
                  )
                : change({ asset: null })
            }
          >
            {selection ? "Show this asset" : "Dismiss"}
          </button>
        </p>
      )}
      {groups.length > 0 ? (
        <>
          <div className={styles.columns} aria-hidden="true">
            <span>Asset type / equipment</span>
            <span>Tag approvals</span>
            <span>Open issues</span>
            <span>Checksheets</span>
          </div>
          <ul className={styles.groups}>
            {groupPage.rows.map((group) => {
              const descriptionId = `asset-type-${encodeURIComponent(group.key)}-summary`;
              const open =
                group.key === expandedKey && (!collapsed || selectedGroup >= 0);
              const page = open
                ? assetRegisterPage(
                    group.rows,
                    Number(params.get("assetPage")),
                    20,
                    selection ? group.rows.indexOf(selection) : -1,
                  )
                : undefined;
              return (
                <li key={group.key}>
                  <button
                    type="button"
                    className={styles.group}
                    aria-label={`${group.label}, ${group.rows.length} ${group.rows.length === 1 ? "asset" : "assets"}`}
                    aria-describedby={descriptionId}
                    aria-expanded={open}
                    onClick={() =>
                      change(
                        {
                          expanded: open ? null : group.key,
                          collapsed: open ? "1" : null,
                          typesPage: String(groupPage.page),
                          assetPage: null,
                          asset: null,
                        },
                        true,
                      )
                    }
                  >
                    <span className={styles.identity}>
                      {open ? (
                        <ChevronDown size={17} aria-hidden="true" />
                      ) : (
                        <ChevronRight size={17} aria-hidden="true" />
                      )}
                      <span>{group.label}</span>
                      <small>{group.rows.length}</small>
                    </span>
                    <SummaryCounts
                      descriptionId={descriptionId}
                      approved={group.approved}
                      applicable={group.applicable}
                      issues={group.openIssues}
                      sheets={group.sheets}
                      taskAccess={taskAccess}
                    />
                  </button>
                  {page && (
                    <div className={styles.equipment}>
                      <ul>
                        {page.rows.map((row) => {
                          const asset = row.asset;
                          const name = asset.clientAssetId || asset.id;
                          const place =
                            asset.location?.trim() ||
                            [asset.floor, asset.area]
                              .filter(Boolean)
                              .filter(
                                (value, i, all) => all.indexOf(value) === i,
                              )
                              .join(" · ");
                          const showing = selected === asset.id;
                          const recordId = `equipment-${encodeURIComponent(asset.id)}`;
                          return (
                            <li key={asset.id}>
                              <button
                                type="button"
                                className={styles.asset}
                                aria-expanded={showing}
                                aria-label={`Details for ${asset.id}`}
                                aria-describedby={`${recordId}-identity ${recordId}-summary`}
                                onClick={() =>
                                  change(
                                    {
                                      asset: showing ? null : asset.id,
                                      expanded: group.key,
                                      collapsed: null,
                                      typesPage: String(groupPage.page),
                                      assetPage: String(page.page),
                                    },
                                    true,
                                  )
                                }
                              >
                                <span
                                  className={styles.assetIdentity}
                                  id={recordId + "-identity"}
                                >
                                  <strong>{name}</strong>
                                  {asset.name !== name && (
                                    <span>{asset.name}</span>
                                  )}
                                  <small>
                                    {place || "Location not recorded"}
                                  </small>
                                </span>
                                <SummaryCounts
                                  descriptionId={recordId + "-summary"}
                                  approved={row.approved}
                                  applicable={row.applicable}
                                  issues={row.issues.length}
                                  sheets={row.sheets.length}
                                  taskAccess={taskAccess}
                                />
                                <span className={styles.detailsButton}>
                                  {showing ? "Close" : "Details"}{" "}
                                  {showing ? (
                                    <ChevronDown size={13} aria-hidden="true" />
                                  ) : (
                                    <ChevronRight
                                      size={13}
                                      aria-hidden="true"
                                    />
                                  )}
                                </span>
                              </button>
                              {showing && (
                                <AssetDetails
                                  project={project}
                                  row={row}
                                  taskAccess={taskAccess}
                                />
                              )}
                            </li>
                          );
                        })}
                      </ul>
                      <Pager
                        page={page.page}
                        pages={page.pages}
                        label="assets in type"
                        onChange={(next) =>
                          change({ assetPage: String(next), asset: null })
                        }
                      />
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          <Pager
            page={groupPage.page}
            pages={groupPage.pages}
            label="asset types"
            onChange={(next) =>
              change({
                typesPage: String(next),
                asset: null,
                expanded: null,
                collapsed: null,
                assetPage: null,
              })
            }
          />
        </>
      ) : (
        <p className={styles.empty}>
          {state.assets.length
            ? "No assets match these filters."
            : "No assets recorded for this project."}
        </p>
      )}
    </section>
  );
}
