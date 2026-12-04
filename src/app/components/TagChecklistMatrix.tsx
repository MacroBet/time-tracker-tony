"use client";

import { useId, useMemo, useRef, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { filterAssetRegister } from "@/lib/asset-register";
import type { ChecksheetRequirement } from "@/lib/checksheet-requirement";
import type { ChecksheetInstance, ChecksheetResponse } from "@/lib/checksheets";
import {
  commissioning,
  hasModule,
  LEVELS,
  tagRows,
  type Asset,
  type Commissioning,
  type Level,
} from "@/lib/commissioning";
import {
  deliveryDimensions,
  deliveryFilterKeys,
  matchesDeliveryFilters,
  type DeliveryFilters,
} from "@/lib/dashboard-delivery";
import type { Project } from "@/lib/domain";
import { tagRegisterHref } from "@/lib/tag-register";
import {
  buildTagDocumentIndex,
  isTrackedTagDocumentStep,
  tagDocumentResponseStatus,
  tagWorkDocumentStepId,
} from "@/lib/tag-document-progress";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { FieldSelect, type FieldSelectOption } from "./ui/field-select";
import { Input } from "./ui/input";
import Link from "./WorkspaceLink";
import styles from "./TagChecklistMatrix.module.css";

const assetsPerPage = 25;
const columnsPerPage = 20;
const allDeliveryFilters: DeliveryFilters = {};

const statuses = {
  missing: { label: "To submit", tone: "quiet" },
  pending: { label: "To do", tone: "quiet" },
  answered: { label: "Answered", tone: "neutral" },
  "in-review": { label: "In review", tone: "review" },
  returned: { label: "Returned", tone: "attention" },
  approved: { label: "Approved", tone: "complete" },
  passed: { label: "Passed", tone: "complete" },
  failed: { label: "Failed", tone: "attention" },
  "not-applicable": { label: "N/A", tone: "quiet" },
} as const;

type SavedStep = {
  sheet: ChecksheetInstance;
  step: ChecksheetRequirement;
  response?: ChecksheetResponse;
};

type Column = {
  title: string;
  kind: "Document" | "Checklist" | "Custom item";
  phase?: string;
};

type Item = Column & {
  required: boolean;
  status: keyof typeof statuses;
  saved?: SavedStep;
  reviewSheetId?: string;
};

function checklistStatus({ step, response }: SavedStep): Item["status"] {
  if (!response?.answer.trim()) return "pending";
  if (response.review?.decision === "returned") return "returned";
  if (step.verifierId && !response.review) return "in-review";
  return response.result ?? "answered";
}

function buildMatrix(
  state: Commissioning,
  level: Level,
  assets: Asset[],
  index: ReturnType<typeof buildTagDocumentIndex>,
) {
  const rows = new Map(
    assets.map((asset) => [asset.id, new Map<string, Item>()]),
  );
  const columns = new Map<string, Column>(
    index
      .columns(level)
      .map((document) => [
        tagWorkDocumentStepId(document.id),
        { title: document.title, kind: "Document", phase: document.phase },
      ]),
  );
  const savedDocuments = new Map<string, SavedStep>();
  const usedColumns = new Set<string>();

  for (const sheet of state.checksheets?.sheets ?? []) {
    const row = rows.get(sheet.assetId);
    if (!row || sheet.level !== level) continue;
    const responses = new Map(
      sheet.responses.map((response) => [response.stepId, response]),
    );
    for (const step of sheet.requirements) {
      const response = responses.get(step.id);
      const saved = { sheet, step, response };
      const document = isTrackedTagDocumentStep(sheet, step);
      if (document) savedDocuments.set(`${sheet.id}\0${step.id}`, saved);
      const columnKey = [sheet.templateId, step.id];
      let key = document ? step.id : JSON.stringify(columnKey);
      if (row.has(key)) {
        // Preserve separate saved instances when a template was applied twice.
        key = JSON.stringify([...columnKey, sheet.id]);
      }
      const item: Item = {
        title: step.requirement,
        kind: document
          ? "Document"
          : step.customTagAddon
            ? "Custom item"
            : "Checklist",
        required: step.required,
        status: document
          ? tagDocumentResponseStatus(response)
          : checklistStatus(saved),
        saved,
      };
      if (!columns.has(key)) columns.set(key, item);
      row.set(key, item);
    }
  }

  for (const [assetId, row] of rows) {
    const currentDocuments = new Set<string>();
    for (const document of index.forTag(assetId, level)?.documents ?? []) {
      const key = tagWorkDocumentStepId(document.id);
      currentDocuments.add(key);
      const sourceSheetId = document.sourceSheetId ?? document.sheetId;
      const previous = row.get(key);
      const saved = sourceSheetId
        ? savedDocuments.get(`${sourceSheetId}\0${key}`)
        : previous?.saved;
      row.set(key, {
        title: document.title,
        kind: "Document",
        phase: document.phase,
        required: document.required,
        status: document.status,
        saved,
        reviewSheetId:
          document.sheetId !== sourceSheetId ? document.sheetId : undefined,
      });
    }
    for (const [key, item] of row) {
      // Configured documents use the canonical source and current review chosen by the index.
      const stepId = item.saved?.step.id;
      if (
        item.kind === "Document" &&
        stepId &&
        key !== stepId &&
        currentDocuments.has(stepId)
      ) {
        row.delete(key);
      } else {
        usedColumns.add(key);
      }
    }
  }

  return {
    rows,
    columns: [...columns].filter(([key]) => usedColumns.has(key)),
  };
}

function AssetIdentity({ asset }: { asset: Asset }) {
  return (
    <>
      <strong className={styles.assetName}>{asset.name}</strong>
      <span className={styles.assetRef}>
        {asset.clientAssetId || asset.id} · {asset.equipmentType}
      </span>
    </>
  );
}

function PageControls({
  start,
  end,
  total,
  onStep,
  label,
}: {
  start: number;
  end: number;
  total: number;
  onStep: (offset: number) => void;
  label: "assets" | "columns";
}) {
  return (
    <div className={styles.pageControls}>
      <span aria-live="polite">
        {start + 1}–{end} of {total} {label}
      </span>
      {end - start < total && (
        <div className={styles.pageButtons}>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={`Previous ${label}`}
            disabled={start === 0}
            onClick={() => onStep(-1)}
          >
            <ChevronLeft aria-hidden="true" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={`Next ${label}`}
            disabled={end === total}
            onClick={() => onStep(1)}
          >
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      )}
    </div>
  );
}

function ChecklistDetail({
  asset,
  level,
  item,
  projectId,
}: {
  asset: Asset;
  level: Level;
  item: Item;
  projectId: string;
}) {
  const { saved } = item;
  const step = saved?.step;
  const response = saved?.response;
  const sheetHref = (sheetId: string, stepId: string) =>
    `/checksheets?${new URLSearchParams({ projectId, sheet: sheetId, step: stepId })}`;

  return (
    <>
      <DialogHeader>
        <DialogTitle className={styles.wrap}>{item.title}</DialogTitle>
        <DialogDescription className={styles.wrap}>
          {asset.name} · {asset.clientAssetId || asset.id} · {level}
        </DialogDescription>
      </DialogHeader>
      <dl className={styles.detailFacts}>
        <div>
          <dt>Item</dt>
          <dd>
            {item.required ? "Required" : "Optional"} · {item.kind}
            {item.phase ? ` · ${item.phase}` : ""}
          </dd>
        </div>
        <div>
          <dt>Status</dt>
          <dd>{statuses[item.status].label}</dd>
        </div>
        {saved && (
          <div>
            <dt>Checksheet</dt>
            <dd>{saved.sheet.templateName}</dd>
          </div>
        )}
        {item.kind !== "Document" && response?.result && (
          <div>
            <dt>Recorded result</dt>
            <dd>{statuses[response.result].label}</dd>
          </div>
        )}
        {step?.responsibleRole && (
          <div>
            <dt>Responsible role</dt>
            <dd>{step.responsibleRole}</dd>
          </div>
        )}
        {step?.verificationRole && (
          <div>
            <dt>Verification role</dt>
            <dd>{step.verificationRole}</dd>
          </div>
        )}
        {response?.review && (
          <div>
            <dt>Review</dt>
            <dd>
              {response.review.decision === "accepted"
                ? "Accepted"
                : "Returned"}
            </dd>
          </div>
        )}
      </dl>
      {response?.answer.trim() && (
        <div className={styles.detailText}>
          <h3>
            {item.kind === "Document" ? "Submission note" : "Recorded answer"}
          </h3>
          <p>{response.answer}</p>
        </div>
      )}
      {response?.review?.note && (
        <div className={styles.detailText}>
          <h3>Review note</h3>
          <p>{response.review.note}</p>
        </div>
      )}
      {step?.notes && (
        <div className={styles.detailText}>
          <h3>Requirement notes</h3>
          <p>{step.notes}</p>
        </div>
      )}
      {(saved || item.reviewSheetId) && (
        <div className={styles.detailLinks}>
          {saved && (
            <Button asChild>
              <Link href={sheetHref(saved.sheet.id, saved.step.id)}>
                Open checksheet item <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          )}
          {item.reviewSheetId && step && (
            <Button asChild variant="outline">
              <Link href={sheetHref(item.reviewSheetId, step.id)}>
                Open current review
              </Link>
            </Button>
          )}
        </div>
      )}
    </>
  );
}

function LevelMatrix({
  project,
  state,
  level,
  filters,
  levelOptions,
  levelParameter,
}: {
  project: Project;
  state: Commissioning;
  level: Level;
  filters: DeliveryFilters;
  levelOptions: FieldSelectOption[];
  levelParameter: "level" | "matrixLevel";
}) {
  const { tasks, currentUser } = useApp();
  const canOpenChecksheet = hasModule(currentUser, "commissioning");
  const [query, setQuery] = useState("");
  const [rowPage, setRowPage] = useState(0);
  const [columnPage, setColumnPage] = useState(0);
  const [detail, setDetail] = useState<{ asset: Asset; item: Item }>();
  const activeCell = useRef<HTMLButtonElement>(null);
  const matrix = useRef<HTMLDivElement>(null);
  const levelId = useId();
  const searchId = useId();
  const projectId = project.id;
  const documentIndex = useMemo(
    () =>
      buildTagDocumentIndex(
        state,
        tasks.filter((task) => task.projectId === projectId),
      ),
    [projectId, state, tasks],
  );
  const applicableAssets = useMemo(
    () =>
      new Set(
        tagRows(project, tasks)
          .filter((tag) => tag.level === level && tag.applicable)
          .map((tag) => tag.asset.id),
      ),
    [level, project, tasks],
  );
  const assets = useMemo(
    () =>
      filterAssetRegister(state.assets, {
        query,
        area: "all",
        phase: "all",
        supply: "all",
      }).filter(
        (asset) =>
          applicableAssets.has(asset.id) &&
          matchesDeliveryFilters(asset, filters),
      ),
    [applicableAssets, filters, query, state.assets],
  );
  const { columns, rows } = useMemo(
    () => buildMatrix(state, level, assets, documentIndex),
    [state, level, assets, documentIndex],
  );

  const currentRowPage = Math.min(
    rowPage,
    Math.max(0, Math.ceil(assets.length / assetsPerPage) - 1),
  );
  const currentColumnPage = Math.min(
    columnPage,
    Math.max(0, Math.ceil(columns.length / columnsPerPage) - 1),
  );
  const rowOffset = currentRowPage * assetsPerPage;
  const columnOffset = currentColumnPage * columnsPerPage;
  const pageAssets = assets.slice(rowOffset, rowOffset + assetsPerPage);
  const pageColumns = columns.slice(
    columnOffset,
    columnOffset + columnsPerPage,
  );

  function itemButton(asset: Asset, item: Item, includeTitle = false) {
    const status = statuses[item.status];
    return (
      <button
        type="button"
        className={styles.itemButton}
        aria-label={`${asset.name}, ${item.title}: ${status.label}`}
        aria-haspopup="dialog"
        onClick={(event) => {
          activeCell.current = event.currentTarget;
          setDetail({ asset, item });
        }}
      >
        {includeTitle && (
          <span className={styles.mobileItemTitle}>{item.title}</span>
        )}
        <span className={styles.status} data-tone={status.tone}>
          {status.label}
        </span>
        <ChevronRight aria-hidden="true" size={14} />
      </button>
    );
  }

  return (
    <>
      <div className={styles.filters}>
        <div className={styles.level}>
          <label htmlFor={levelId}>Level</label>
          <FieldSelect
            id={levelId}
            aria-label="Level"
            value={level}
            onValueChange={(next) => {
              setRowPage(0);
              setColumnPage(0);
              matrix.current?.scrollTo(0, 0);
              const url = new URL(window.location.href);
              url.searchParams.set(levelParameter, next);
              window.history.replaceState(null, "", url);
            }}
            options={levelOptions}
          />
        </div>
        <div className={styles.search}>
          <label htmlFor={searchId}>Search assets</label>
          <Input
            id={searchId}
            type="search"
            value={query}
            placeholder="Name, asset ID or type"
            maxLength={150}
            onChange={(event) => {
              setQuery(event.target.value);
              setRowPage(0);
              setColumnPage(0);
              matrix.current?.scrollTo(0, 0);
            }}
          />
        </div>
        {!canOpenChecksheet && (
          <p className={styles.scope}>
            Individual checksheet records require Commissioning access.
          </p>
        )}
        {columns.length > columnsPerPage && (
          <div className={styles.columnPages}>
            <PageControls
              label="columns"
              start={columnOffset}
              end={columnOffset + pageColumns.length}
              total={columns.length}
              onStep={(step) => {
                setColumnPage(currentColumnPage + step);
                matrix.current?.scrollTo({ left: 0 });
              }}
            />
          </div>
        )}
      </div>

      {pageAssets.length ? (
        <>
          <div
            className={styles.matrix}
            ref={matrix}
            role="region"
            aria-label={`${level} checklist grid, scroll to compare columns`}
            tabIndex={0}
          >
            <table
              className={styles.table}
              aria-label={`${level} checklist matrix`}
            >
              <thead>
                <tr>
                  <th scope="col">Asset</th>
                  {pageColumns.length ? (
                    pageColumns.map(([key, column]) => (
                      <th scope="col" key={key}>
                        <span
                          className={styles.columnTitle}
                          title={column.title}
                        >
                          {column.title}
                        </span>
                        <span className={styles.columnKind}>
                          {column.kind}
                          {column.phase ? ` · ${column.phase}` : ""}
                        </span>
                      </th>
                    ))
                  ) : (
                    <th scope="col">Checklist</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {pageAssets.map((asset) => {
                  const row = rows.get(asset.id);
                  return (
                    <tr key={asset.id}>
                      <th scope="row">
                        <AssetIdentity asset={asset} />
                      </th>
                      {pageColumns.length ? (
                        pageColumns.map(([key]) => {
                          const item = row?.get(key);
                          return (
                            <td key={key}>
                              {item ? (
                                itemButton(asset, item)
                              ) : (
                                <span className={styles.unassigned}>
                                  <span aria-hidden="true">—</span>
                                  <span className="sr-only">
                                    No item for this asset
                                  </span>
                                </span>
                              )}
                            </td>
                          );
                        })
                      ) : (
                        <td className={styles.unassigned}>
                          No checklist items
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className={styles.mobileAssets}>
            {pageAssets.map((asset) => {
              const items = rows.get(asset.id);
              return (
                <li key={asset.id}>
                  <details>
                    <summary>
                      <span>
                        <AssetIdentity asset={asset} />
                      </span>
                      <ChevronRight aria-hidden="true" size={18} />
                    </summary>
                    {items?.size ? (
                      <ul className={styles.mobileItems}>
                        {[...items].map(([key, item]) => (
                          <li key={key}>{itemButton(asset, item, true)}</li>
                        ))}
                      </ul>
                    ) : (
                      <p className={styles.empty}>No checklist items</p>
                    )}
                  </details>
                </li>
              );
            })}
          </ul>
          <PageControls
            label="assets"
            start={rowOffset}
            end={rowOffset + pageAssets.length}
            total={assets.length}
            onStep={(step) => {
              setRowPage(currentRowPage + step);
              matrix.current?.scrollTo({ top: 0 });
            }}
          />
        </>
      ) : (
        <p className={styles.empty}>
          {query.trim()
            ? "No assets match your search."
            : `No assets require ${level} in this selection.`}
        </p>
      )}

      <Dialog
        open={Boolean(detail)}
        onOpenChange={(open) => {
          if (!open) setDetail(undefined);
        }}
      >
        {detail && (
          <DialogContent
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              activeCell.current?.focus();
            }}
          >
            <ChecklistDetail
              asset={detail.asset}
              level={level}
              item={
                canOpenChecksheet
                  ? detail.item
                  : {
                      ...detail.item,
                      saved: undefined,
                      reviewSheetId: undefined,
                    }
              }
              projectId={projectId}
            />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

export function TagChecklistMatrix({
  project,
  level,
  filters = allDeliveryFilters,
  reportHref,
  scopeDescription,
  levelParameter = "level",
}: {
  project: Project;
  level?: string;
  filters?: DeliveryFilters;
  reportHref: string;
  scopeDescription?: string;
  levelParameter?: "level" | "matrixLevel";
}) {
  const state = useMemo(() => commissioning(project), [project]);
  const levels = LEVELS.filter((item) => state.config.levels.includes(item));
  const activeLevel =
    levels.find((item) => item === level) ??
    levels.find((item) =>
      state.assets.some((asset) => asset.levels.includes(item)),
    ) ??
    levels[0];
  const headingId = useId();
  const scope = deliveryFilterKeys
    .flatMap((key) => {
      const value = filters[key];
      return value === undefined
        ? []
        : [
            value
              ? `${deliveryDimensions[key]} ${value}`
              : `${deliveryDimensions[key]} not recorded`,
          ];
    })
    .join(" · ");
  const options = levels.map((item) => {
    const label = state.config.phasePresentation?.[item]?.label;
    return {
      value: item,
      label: label && label !== item ? `${item} · ${label}` : item,
    };
  });

  return (
    <section className={styles.panel} aria-labelledby={headingId}>
      <header className={styles.header}>
        <div className={styles.wrap}>
          <h2 id={headingId}>Tag checklists</h2>
          <p className={styles.scope}>
            {project.name}
            {scope && ` · ${scope}`}
            {scopeDescription && ` · ${scopeDescription}`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {reportHref.startsWith("/overview?") && (
            <Button asChild variant="outline">
              <Link
                href={tagRegisterHref(project.id, { level, delivery: filters })}
              >
                Tag register <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          )}
          <Button asChild variant="outline">
            <Link
              href={reportHref}
              onNavigate={(event) => {
                if (levelParameter === "matrixLevel") {
                  event.preventDefault();
                  window.history.pushState(null, "", reportHref);
                }
              }}
            >
              {reportHref.startsWith("/tags?")
                ? "Back to tag register"
                : "Tag summary"}{" "}
              <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
      </header>
      {activeLevel ? (
        <LevelMatrix
          key={JSON.stringify([
            project.id,
            ...deliveryFilterKeys.map((key) => filters[key]),
          ])}
          project={project}
          state={state}
          level={activeLevel}
          filters={filters}
          levelOptions={options}
          levelParameter={levelParameter}
        />
      ) : (
        <p className={styles.empty}>
          No tag levels are enabled for this project.
        </p>
      )}
    </section>
  );
}
