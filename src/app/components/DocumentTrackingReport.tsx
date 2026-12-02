"use client";

import { useMemo, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import { assetSubtreeIds } from "@/lib/asset-document-rollup";
import {
  commissioning,
  hasModule,
  type Asset,
  type Level,
} from "@/lib/commissioning";
import type { Project } from "@/lib/domain";
import {
  buildTagDocumentIndex,
  sumTagDocumentCounts,
  tagWorkDocumentStepId,
  type TagDocumentProgress,
  type TagDocumentRow,
} from "@/lib/tag-document-progress";
import { useApp } from "../contexts/AppContext";
import { InfoPopover } from "./InfoPopover";
import { Button } from "./ui/button";
import { FieldSelect } from "./ui/field-select";
import { Input } from "./ui/input";
import Link from "./WorkspaceLink";

const pageSize = 25;
const statusLabels = {
  missing: "To submit",
  "in-review": "In review",
  approved: "Approved",
  returned: "Returned",
  "not-applicable": "N/A",
} satisfies Record<TagDocumentRow["status"], string>;

const statusClasses = {
  missing: "text-muted-foreground",
  "in-review": "font-medium text-amber-900",
  approved: "font-medium text-primary",
  returned: "font-medium text-destructive",
  "not-applicable": "text-muted-foreground",
} satisfies Record<TagDocumentRow["status"], string>;

function matchesAsset(asset: Asset, query: string) {
  return [
    asset.name,
    asset.id,
    asset.clientAssetId,
    asset.equipmentType,
    asset.phase,
    asset.area,
  ].some((value) => value?.toLowerCase().includes(query));
}

function Status({
  item,
  projectId,
  canOpen,
}: {
  item?: TagDocumentRow;
  projectId: string;
  canOpen: boolean;
}) {
  if (!item)
    return (
      <span
        className="text-muted-foreground"
        title="Outside the document phase"
      >
        <span aria-hidden="true">—</span>
        <span className="sr-only">Outside the document phase</span>
      </span>
    );
  const label = statusLabels[item.status];
  const sheet = item.sourceSheetId ?? item.sheetId;
  if (canOpen && sheet) {
    const step = tagWorkDocumentStepId(item.id);
    const linkTo = (sheetId: string) =>
      `/checksheets?${new URLSearchParams({ projectId, sheet: sheetId, step })}`;
    return (
      <div>
        <Link
          href={linkTo(sheet)}
          aria-label={`${item.title}: ${label}. Open checklist item`}
          className={`inline-flex min-h-11 items-center gap-1 underline decoration-current/40 underline-offset-3 hover:decoration-current ${statusClasses[item.status]}`}
        >
          {label}{" "}
          <ArrowUpRight aria-hidden="true" className="size-3 shrink-0" />
        </Link>
        {item.sheetId && item.sheetId !== sheet && (
          <Link
            href={linkTo(item.sheetId)}
            aria-label={`Open current review for ${item.title}`}
            className="block min-h-11 content-center text-xs text-primary underline decoration-current/40 underline-offset-3 hover:decoration-current"
          >
            Open current review
          </Link>
        )}
      </div>
    );
  }
  return <span className={statusClasses[item.status]}>{label}</span>;
}

function Summary({ progress }: { progress?: TagDocumentProgress }) {
  if (!progress)
    return (
      <span className="text-muted-foreground">No applicable documents</span>
    );
  return (
    <div className="min-w-0 tabular-nums">
      <strong className="text-base font-semibold">
        {progress.percent === null ? "—" : `${progress.percent}%`}
      </strong>
      <p className="text-xs leading-relaxed text-muted-foreground">
        {progress.approved}/{progress.required} approved · {progress.inReview}{" "}
        in review
      </p>
    </div>
  );
}

export function DocumentTrackingReport({
  project,
  assetId,
  initialLevel,
  group = false,
}: {
  project: Project;
  assetId?: string;
  initialLevel?: string;
  group?: boolean;
}) {
  const { currentUser, tasks } = useApp();
  const canOpen = hasModule(currentUser, "commissioning");
  const isAdmin = currentUser.role === "admin";
  const state = useMemo(() => commissioning(project), [project]);
  const index = useMemo(
    () =>
      buildTagDocumentIndex(
        state,
        tasks.filter((task) => task.projectId === project.id),
      ),
    [project.id, state, tasks],
  );
  const levels = state.config.levels;
  const scopedAsset = state.assets.find((asset) => asset.id === assetId);
  const scopedIds = useMemo(
    () =>
      assetId
        ? group
          ? assetSubtreeIds(state.assets, assetId)
          : new Set([assetId])
        : undefined,
    [assetId, group, state.assets],
  );
  const [pickedLevel, setPickedLevel] = useState(initialLevel);
  const level =
    levels.find((item) => item === pickedLevel) ??
    levels.find(
      (item) =>
        scopedAsset?.levels.includes(item) && index.columns(item).length,
    ) ??
    levels.find((item) => index.columns(item).length) ??
    levels[0];
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<string | undefined>(assetId);
  const query = search.trim().toLowerCase();
  const columns = level ? index.columns(level) : [];
  const rows = useMemo(() => {
    if (!level) return [];
    return state.assets.flatMap((asset) => {
      if (
        (scopedIds && !scopedIds.has(asset.id)) ||
        !asset.levels.includes(level) ||
        !matchesAsset(asset, query)
      )
        return [];
      const progress = index.forTag(asset.id, level);
      return [{ asset, progress }];
    });
  }, [index, level, query, scopedIds, state.assets]);
  const totals = useMemo(
    () =>
      sumTagDocumentCounts(
        rows.flatMap(({ progress }) => (progress ? [progress] : [])),
      ),
    [rows],
  );
  const groupTotals = useMemo(() => {
    if (!group || !scopedIds) return undefined;
    return sumTagDocumentCounts(
      [...scopedIds].flatMap((id) => {
        const progress = index.forAsset(id);
        return progress ? [progress] : [];
      }),
    );
  }, [group, index, scopedIds]);
  const activePage = Math.min(
    page,
    Math.max(0, Math.ceil(rows.length / pageSize) - 1),
  );
  const offset = activePage * pageSize;
  const visible = rows.slice(offset, offset + pageSize);
  const clearAsset = new URLSearchParams({
    projectId: project.id,
    panel: "report",
    view: "documents",
    ...(level && { level }),
  });
  const assetUrl = (id: string) =>
    `/commissioning?${new URLSearchParams({ projectId: project.id, asset: id })}`;

  return (
    <section
      className="min-w-0 space-y-4 rounded-xl border bg-card p-4 sm:p-5"
      aria-label="Document tracking"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-1">
            <h2 className="text-xl font-semibold">Document tracking</h2>
            <InfoPopover label="How document progress is calculated">
              <p>
                Approved required documents earn full credit. Required documents
                in review earn half credit. Progress rounds up to the nearest
                percent.
              </p>
              <p>
                Optional and N/A documents stay visible outside the required
                total.
              </p>
            </InfoPopover>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {project.name}
            {scopedAsset &&
              ` · ${scopedAsset.name}${group ? " and linked equipment" : ""}`}
          </p>
        </div>
        {isAdmin && (
          <Button asChild variant="outline">
            <Link
              href={`/admin?projectId=${encodeURIComponent(project.id)}#document-columns`}
            >
              Configure columns
            </Link>
          </Button>
        )}
      </div>
      {groupTotals && scopedAsset && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 sm:px-4">
          <div>
            <h3 className="text-sm font-semibold">
              Group rollup · all tag levels
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {groupTotals.approved} approved · {groupTotals.inReview} in review
              · {groupTotals.required} required
            </p>
          </div>
          <strong className="text-lg font-semibold tabular-nums">
            {groupTotals.percent === null ? "—" : `${groupTotals.percent}%`}
          </strong>
        </div>
      )}
      {level && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-28 text-sm font-medium">
            Tag level
            <FieldSelect
              aria-label="Tag level"
              className="mt-1 h-11 w-full"
              value={level}
              onValueChange={(next) => {
                setPickedLevel(next as Level);
                setPage(0);
              }}
              options={levels.map((item) => ({ value: item, label: item }))}
            />
          </label>
          {!assetId && (
            <label className="min-w-36 max-w-md flex-1 text-sm font-medium">
              Search assets
              <Input
                className="mt-1 h-11"
                maxLength={150}
                value={search}
                placeholder="Asset, reference or phase"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(0);
                }}
              />
            </label>
          )}
          {assetId && (
            <Button asChild variant="ghost">
              <Link href={`/overview?${clearAsset}`}>Show all assets</Link>
            </Button>
          )}
        </div>
      )}
      {assetId && !scopedAsset ? (
        <p role="status" className="text-sm text-muted-foreground">
          This asset is no longer available in the selected project.
        </p>
      ) : !level ? (
        <p className="text-sm text-muted-foreground">
          Enable a tag level in project setup to track its documents.
        </p>
      ) : !columns.length ? (
        <p className="text-sm text-muted-foreground">
          No document columns are configured for {level}.
        </p>
      ) : (
        <>
          {groupTotals && (
            <h3 className="text-sm font-semibold">{level} document tracking</h3>
          )}
          <dl
            aria-label="Required document totals"
            className="grid gap-x-3 gap-y-2 rounded-lg bg-muted px-3 py-3 max-sm:grid-cols-3 sm:grid-cols-5 sm:px-4"
          >
            {[
              ["Required", totals.required],
              ["Submitted", totals.submitted],
              ["In review", totals.inReview],
              ["Approved", totals.approved],
              [
                "Progress",
                totals.percent === null ? "—" : `${totals.percent}%`,
              ],
            ].map(([label, count]) => (
              <div key={label}>
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 text-lg leading-6 font-semibold tabular-nums">
                  {count}
                </dd>
              </div>
            ))}
          </dl>
          {!visible.length ? (
            <p className="text-sm text-muted-foreground">
              No matching assets require the {level} tag.
            </p>
          ) : (
            <>
              <div
                role="region"
                aria-label={`Scrollable ${level} document tracking table`}
                tabIndex={0}
                className="relative isolate hidden max-h-[60dvh] overflow-auto overscroll-contain rounded-lg border focus-visible:outline-2 focus-visible:outline-ring md:block"
              >
                <table className="w-full min-w-max border-separate border-spacing-0 text-left text-sm">
                  <caption className="sr-only">
                    {level} document status by asset
                  </caption>
                  <thead className="sticky top-0 z-20 bg-muted">
                    <tr>
                      <th
                        scope="col"
                        className="sticky left-0 z-30 w-48 max-w-48 bg-muted p-3 font-semibold"
                      >
                        Asset
                      </th>
                      <th
                        scope="col"
                        className="w-36 max-w-36 border-l p-3 font-semibold"
                      >
                        Document progress
                      </th>
                      {columns.map((column) => (
                        <th
                          key={column.id}
                          scope="col"
                          className="w-40 max-w-40 border-l p-3 align-top font-semibold"
                        >
                          <span className="block [overflow-wrap:anywhere]">
                            {column.title}
                          </span>
                          {(column.phase || !column.required) && (
                            <span className="mt-1 block text-xs font-normal text-muted-foreground [overflow-wrap:anywhere]">
                              {[!column.required && "Optional", column.phase]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map(({ asset, progress }) => {
                      const byId = new Map(
                        progress?.documents.map((item) => [item.id, item]),
                      );
                      return (
                        <tr key={asset.id} className="group">
                          <th
                            scope="row"
                            className="sticky left-0 z-10 max-w-48 border-t bg-card p-3 font-medium group-hover:bg-muted"
                          >
                            {canOpen ? (
                              <Link
                                href={assetUrl(asset.id)}
                                className="block min-h-11 content-center text-primary underline-offset-3 hover:underline [overflow-wrap:anywhere]"
                              >
                                {asset.name}
                              </Link>
                            ) : (
                              asset.name
                            )}
                            <span className="block text-xs font-normal text-muted-foreground [overflow-wrap:anywhere]">
                              {asset.clientAssetId || asset.id}
                            </span>
                          </th>
                          <td className="border-t border-l p-3">
                            <Summary progress={progress} />
                          </td>
                          {columns.map((column) => (
                            <td
                              key={column.id}
                              className="border-t border-l p-3"
                            >
                              <Status
                                item={byId.get(column.id)}
                                projectId={project.id}
                                canOpen={canOpen}
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <ul
                className="divide-y border-y md:hidden"
                aria-label={`${level} assets`}
              >
                {visible.map(({ asset, progress }) => {
                  const isOpen = expanded === asset.id;
                  const panelId = `document-tracking-${encodeURIComponent(asset.id)}`;
                  return (
                    <li key={asset.id} className="min-w-0 py-2">
                      <button
                        type="button"
                        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-sm py-1 text-left focus-visible:outline-2 focus-visible:outline-ring"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() =>
                          setExpanded(isOpen ? undefined : asset.id)
                        }
                      >
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold [overflow-wrap:anywhere]">
                            {asset.name}
                          </span>
                          <span className="block text-xs text-muted-foreground [overflow-wrap:anywhere]">
                            {asset.clientAssetId || asset.id}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-sm font-semibold tabular-nums">
                          {progress?.percent == null
                            ? "—"
                            : `${progress.percent}%`}
                          <ChevronRight
                            className={`size-4 ${isOpen ? "rotate-90" : ""}`}
                            aria-hidden="true"
                          />
                        </span>
                      </button>
                      <div
                        id={panelId}
                        hidden={!isOpen}
                        className="mt-2 border-t pt-2"
                      >
                        {isOpen && (
                          <>
                            <p className="text-sm text-muted-foreground">
                              {progress
                                ? `${progress.approved}/${progress.required} approved · ${progress.inReview} in review`
                                : "No applicable documents"}
                            </p>
                            <dl className="mt-2 divide-y text-sm">
                              {progress?.documents.map((item) => (
                                <div
                                  key={item.id}
                                  className="flex min-h-11 items-center justify-between gap-3 py-2"
                                >
                                  <dt className="min-w-0 [overflow-wrap:anywhere]">
                                    {item.title}
                                    {!item.required && (
                                      <span className="ml-1 text-xs text-muted-foreground">
                                        (Optional)
                                      </span>
                                    )}
                                  </dt>
                                  <dd className="shrink-0">
                                    <Status
                                      item={item}
                                      projectId={project.id}
                                      canOpen={canOpen}
                                    />
                                  </dd>
                                </div>
                              ))}
                            </dl>
                            {canOpen && (
                              <Button asChild variant="ghost" className="mt-2">
                                <Link href={assetUrl(asset.id)}>
                                  Open asset
                                </Link>
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-muted-foreground tabular-nums">
                  {offset + 1}–{offset + visible.length} of{" "}
                  {rows.length.toLocaleString()} assets
                </p>
                {rows.length > pageSize && (
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Previous page"
                      disabled={activePage === 0}
                      onClick={() => setPage(activePage - 1)}
                    >
                      <ChevronLeft aria-hidden="true" />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Next page"
                      disabled={offset + visible.length >= rows.length}
                      onClick={() => setPage(activePage + 1)}
                    >
                      <ChevronRight aria-hidden="true" />
                    </Button>
                  </div>
                )}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
