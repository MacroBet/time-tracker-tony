"use client";
import { FieldSelect } from "./ui/field-select";
import {
  useMemo,
  useId,
  useRef,
  useState,
  type DragEvent,
  type MouseEvent,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Copy,
  CopyPlus,
  FolderOpen,
  ListChecks,
  MoreHorizontal,
  Search,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import {
  commissioning,
  hasModule,
  LEVELS,
  type Asset,
  type Level,
} from "@/lib/commissioning";
import { assetFieldOptions, filterAssetRegister } from "@/lib/asset-register";
import { matchesCopilotAssetFilters } from "@/lib/copilot";
import { apiRequest } from "@/lib/api-client";
import type { Project } from "@/lib/domain";
import type { AssetTagsCommand } from "@/lib/asset-register-mutations";
import type { TagWorkCommand } from "@/lib/tag-work";
import type { buildTagDocumentIndex } from "@/lib/tag-document-progress";
import type { buildAssetDocumentRollups } from "@/lib/asset-document-rollup";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import { TagLevel } from "./TagLevel";
import { TagWorkDialog } from "./TagWorkDialog";
import { DocumentProgressSummary } from "./AssetDocumentProgress";
import { InfoPopover } from "./InfoPopover";
import { useIsMobile } from "./ui/use-mobile";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "./ui/dropdown-menu";
import styles from "./AssetRegister.module.css";

type Command =
  | {
      action: "asset-tags";
      data: AssetTagsCommand;
      keepPendingAdditions?: boolean;
    }
  | { action: "asset-delete"; data: { assetId: string } };
type Preview = {
  changes: string[];
  errors: string[];
  references: string[];
  version: number;
  assets: number;
};
const registerColumnDefaults = {
  asset: 238,
  equipment: 140,
  area: 88,
  phase: 84,
};
const selectionColumnWidth = 44;
const documentColumnWidth = 136;
const tagColumnWidth = 52;
type TagWorkSelection = {
  assetIds: string[];
  fixedAssignments?: TagWorkCommand["assignments"];
  returnFocus: HTMLElement | null;
};
type RegisterColumn = keyof typeof registerColumnDefaults;
function sameRequiredTags(a: Level[], b: Level[]) {
  return LEVELS.every((level) => a.includes(level) === b.includes(level));
}
function tagEnableHint(level: Level) {
  return `Enable ${level} in Admin to assign it to assets.`;
}

function AssetIdentifier({
  asset,
  mobile = false,
}: {
  asset: Asset;
  mobile?: boolean;
}) {
  const identifier = asset.clientAssetId?.trim() || asset.id;
  return (
    <p
      className={mobile ? "break-all text-xs text-slate-600" : styles.reference}
      title={identifier}
    >
      <span className={mobile ? "font-medium" : "sr-only"}>Asset ID </span>
      {identifier}
    </p>
  );
}

function ColumnResizeHandle({
  label,
  width,
  minimum,
  defaultWidth,
  onChange,
}: {
  label: string;
  width: number;
  minimum: number;
  defaultWidth: number;
  onChange: (width: number) => void;
}) {
  const drag = useRef<{ x: number; width: number } | null>(null);
  const maximum = 640;
  const resize = (next: number) =>
    onChange(Math.round(Math.max(minimum, Math.min(maximum, next))));
  return (
    <span
      role="separator"
      aria-label={`Resize ${label} column`}
      aria-orientation="vertical"
      aria-valuemin={minimum}
      aria-valuemax={maximum}
      aria-valuenow={width}
      aria-valuetext={`${width} pixels`}
      tabIndex={0}
      title="Drag to resize. Arrow keys adjust width; Home resets."
      className="absolute inset-y-0 -right-2 z-30 flex w-4 touch-none cursor-col-resize select-none items-center justify-center text-blue-700 hover:bg-blue-50 focus-visible:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-700"
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        drag.current = { x: event.clientX, width };
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerMove={(event) => {
        if (drag.current)
          resize(drag.current.width + event.clientX - drag.current.x);
      }}
      onPointerUp={(event) => {
        drag.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId))
          event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => (drag.current = null)}
      onLostPointerCapture={() => (drag.current = null)}
      onDoubleClick={() => resize(defaultWidth)}
      onKeyDown={(event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
          return;
        event.preventDefault();
        if (event.key === "Home") resize(defaultWidth);
        else if (event.key === "End") resize(maximum);
        else resize(width + (event.key === "ArrowRight" ? 16 : -16));
      }}
    >
      <span aria-hidden="true" className="h-4 border-l border-current" />
    </span>
  );
}
export function AssetRegister({
  project,
  documentIndex,
  documentRollup,
  onAdd,
  onEdit,
  onInspect,
  onImport,
  onDuplicate,
}: {
  project: Project;
  documentIndex: ReturnType<typeof buildTagDocumentIndex>;
  documentRollup: ReturnType<typeof buildAssetDocumentRollups>;
  onAdd: (event: MouseEvent<HTMLButtonElement>) => void;
  onEdit: (asset: Asset) => void;
  onInspect: (id: string) => void;
  onImport: () => void;
  onDuplicate: (asset: Asset, trigger: HTMLButtonElement) => void;
}) {
  const { currentUser, mutate, isOnline, tasks } = useApp();
  const isMobile = useIsMobile();
  const menuTrigger = useRef<HTMLButtonElement | null>(null);
  const registerHeading = useRef<HTMLHeadingElement>(null);
  const tagHintId = useId();
  const state = useMemo(() => commissioning(project), [project]),
    params = useSearchParams(),
    router = useRouter();
  const canEdit =
    currentUser.role !== "worker" && hasModule(currentUser, "commissioning");
  const showDocuments = state.config.levels.some(
    (level) => documentIndex.columns(level).length > 0,
  );
  function documentProgress(assetId: string) {
    const { counts, descendants } = documentRollup(assetId);
    return (
      <DocumentProgressSummary counts={counts} grouped={descendants > 0} />
    );
  }
  const [missingTags, setMissingTags] = useState(
    params.get("tags") === "unconfigured",
  );
  const missingCount = state.assets.filter((a) => a.levels.length === 0).length;
  const [query, setQuery] = useState(""),
    [area, setArea] = useState("all"),
    [phase, setPhase] = useState("all"),
    [page, setPage] = useState(0);
  const [columnWidths, setColumnWidths] = useState(registerColumnDefaults);
  const [selected, setSelected] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Level[]>>({});
  const [copied, setCopied] = useState<{
    assetId: string;
    name: string;
    levels: Level[];
    projectId: string;
  } | null>(null);
  const [pasteNotice, setPasteNotice] = useState("");
  const [tagWork, setTagWork] = useState<TagWorkSelection | null>(null);
  const [command, setCommand] = useState<Command | null>(null),
    [preview, setPreview] = useState<Preview | null>(null),
    [reason, setReason] = useState(""),
    [busy, setBusy] = useState(false),
    [dialogOpen, setDialogOpen] = useState(false);
  const queryFilter = params.get("query"),
    equipmentFilter = params.get("equipmentType"),
    locationFilter = params.get("location"),
    phaseFilter = params.get("phase");
  const linkedFilters = useMemo(
    () => ({
      query: queryFilter,
      equipmentType: equipmentFilter,
      location: locationFilter,
      phase: phaseFilter,
    }),
    [queryFilter, equipmentFilter, locationFilter, phaseFilter],
  );
  const linked = Object.values(linkedFilters).some(Boolean);
  const filtered = useMemo(
    () =>
      filterAssetRegister(state.assets, {
        query,
        area,
        phase,
        supply: "all",
        programmeId: state.programmeId,
      }).filter(
        (asset) =>
          (!missingTags || !asset.levels.length) &&
          (!linked || matchesCopilotAssetFilters(asset, linkedFilters)),
      ),
    [
      state.assets,
      state.programmeId,
      query,
      area,
      phase,
      missingTags,
      linked,
      linkedFilters,
    ],
  );
  const fieldOptions = useMemo(
    () => ({
      area: assetFieldOptions(state.assets, "area"),
      phase: assetFieldOptions(state.assets, "phase"),
    }),
    [state.assets],
  );
  const linkedLevels = useMemo(() => {
    const byAsset = new Map<string, Set<Level>>();
    function record(assetId?: string, level?: Level) {
      if (!assetId || !level) return;
      const levels = byAsset.get(assetId) ?? new Set<Level>();
      levels.add(level);
      byAsset.set(assetId, levels);
    }
    for (const task of tasks)
      if (task.projectId === project.id)
        record(task.cx?.assetId, task.cx?.level);
    for (const sheet of state.checksheets?.sheets ?? [])
      record(sheet.assetId, sheet.level);
    return byAsset;
  }, [tasks, project.id, state.checksheets?.sheets]);
  const actualPage = Math.min(
    page,
    Math.max(0, Math.ceil(filtered.length / 50) - 1),
  );
  const rows = filtered.slice(actualPage * 50, (actualPage + 1) * 50);
  const activeLevels = useMemo(
    () => new Set(state.config.levels),
    [state.config.levels],
  );
  const levels = useMemo(() => {
    const recorded = new Set(state.assets.flatMap((asset) => asset.levels));
    return LEVELS.filter(
      (level) =>
        level === "L6" || activeLevels.has(level) || recorded.has(level),
    );
  }, [activeLevels, state.assets]);
  const assetById = useMemo(
    () => new Map(state.assets.map((asset) => [asset.id, asset])),
    [state.assets],
  );
  const changes = Object.entries(drafts).filter(([id, value]) => {
    const asset = assetById.get(id);
    return asset && !sameRequiredTags(asset.levels, value);
  });
  const additions: TagWorkCommand["assignments"] = [];
  const removals: AssetTagsCommand["updates"] = [];
  for (const [assetId, draft] of changes) {
    const saved = assetById.get(assetId)!.levels;
    const added = draft.filter(
      (level) => !saved.includes(level) && state.config.levels.includes(level),
    );
    const kept = saved.filter((level) => draft.includes(level));
    if (added.length) additions.push({ assetId, levels: added });
    if (kept.length !== saved.length) removals.push({ assetId, levels: kept });
  }
  const selection = selected.filter((id) => assetById.has(id));
  const filtersActive =
    missingTags || linked || query || area !== "all" || phase !== "all";
  function clearFilters() {
    setMissingTags(false);
    setQuery("");
    setArea("all");
    setPhase("all");
    setPage(0);
    if (linked || params.has("tags"))
      router.replace(
        `/commissioning?projectId=${encodeURIComponent(project.id)}`,
      );
  }
  function toggleSelected(id: string, checked: boolean) {
    setPasteNotice("");
    setSelected((previous) =>
      checked
        ? [...new Set([...previous, id])]
        : previous.filter((value) => value !== id),
    );
  }
  function copyTags(asset: Asset) {
    setPasteNotice("");
    setCopied({
      assetId: asset.id,
      name: asset.name,
      levels: [...(drafts[asset.id] ?? asset.levels)],
      projectId: project.id,
    });
    toast.success(`Tag selection copied from ${asset.name}`);
  }
  function pasteTags(
    sourceId: string | undefined,
    nextLevels: Level[],
    targets: string[],
  ) {
    if (!isOnline || busy) return;
    const changed = targets.filter((id) => {
      const target = assetById.get(id);
      return (
        target &&
        id !== sourceId &&
        !sameRequiredTags(target.levels, nextLevels)
      );
    });
    if (!changed.length) {
      const target =
        targets.length === 1 ? assetById.get(targets[0]) : undefined;
      setPasteNotice(
        target && target.id === sourceId
          ? `Choose another asset to copy the tags from ${target.name}.`
          : target
            ? `${target.name} already has the same required tags.`
            : "All selected assets already match the copied tag selection.",
      );
      return;
    }
    void review({
      action: "asset-tags",
      data: {
        updates: changed.map((assetId) => ({ assetId, levels: nextLevels })),
      },
    });
  }
  async function review(next: Command) {
    setPasteNotice("");
    setCommand(next);
    setPreview(null);
    setReason("");
    setDialogOpen(true);
    setBusy(true);
    try {
      const result = await apiRequest<Preview>(
        `/api/projects/${project.id}/commissioning`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: next.action,
            data: next.data,
            version: state.version,
            preview: true,
            reason: "Review asset register change before saving",
          }),
        },
      );
      setPreview(result);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not prepare preview",
      );
    } finally {
      setBusy(false);
    }
  }
  async function confirm() {
    if (!command || !preview || preview.version !== state.version) return;
    setBusy(true);
    try {
      await mutate(`/api/projects/${project.id}/commissioning`, {
        method: "PATCH",
        body: JSON.stringify({
          action: command.action,
          data: command.data,
          version: preview.version,
          reason,
        }),
      });
      if (command.action === "asset-tags") {
        if (command.keepPendingAdditions) {
          clearSavedDrafts(command.data.updates);
        } else {
          const saved = new Set(command.data.updates.map((row) => row.assetId));
          setDrafts((current) =>
            Object.fromEntries(
              Object.entries(current).filter(([id]) => !saved.has(id)),
            ),
          );
        }
      } else {
        const removedId = command.data.assetId;
        setSelected((current) => current.filter((id) => id !== removedId));
        setDrafts((current) =>
          Object.fromEntries(
            Object.entries(current).filter(([id]) => id !== removedId),
          ),
        );
      }
      setDialogOpen(false);
      setCommand(null);
      setPreview(null);
      toast.success(
        command.action === "asset-delete"
          ? "Asset deleted"
          : "Required tags updated",
      );
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not save. Refresh and review again.",
      );
    } finally {
      setBusy(false);
    }
  }
  function clearSavedDrafts(saved: TagWorkCommand["assignments"]) {
    const levels = new Map(saved.map((item) => [item.assetId, item.levels]));
    setDrafts((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([id, draft]) => {
          const value = levels.get(id);
          return !value || !sameRequiredTags(draft, value);
        }),
      ),
    );
  }
  function mergeSavedTagWork(saved: TagWorkCommand["assignments"]) {
    const addedByAsset = new Map(
      saved.map((item) => [item.assetId, item.levels]),
    );
    setDrafts((current) =>
      Object.fromEntries(
        Object.entries(current).flatMap(([id, draft]) => {
          const added = addedByAsset.get(id);
          const asset = assetById.get(id);
          if (!added || !asset) return [[id, draft]];
          const nextDraft = [...new Set([...draft, ...added])];
          const nextSaved = [...new Set([...asset.levels, ...added])];
          return sameRequiredTags(nextDraft, nextSaved)
            ? []
            : [[id, nextDraft]];
        }),
      ),
    );
  }
  function startTagWork(
    ids: string[],
    returnFocus: HTMLElement | null,
    fixedAssignments?: TagWorkCommand["assignments"],
  ) {
    const assetIds = ids.filter((id) => assetById.has(id));
    if (assetIds.length)
      setTagWork({ assetIds, returnFocus, fixedAssignments });
  }
  function tagCheckbox(asset: Asset, level: Level) {
    const value = drafts[asset.id] ?? asset.levels;
    const locked =
      asset.levels.includes(level) &&
      Boolean(
        asset.levelActivities?.[level] ||
        linkedLevels.get(asset.id)?.has(level),
      );
    const inactive = !activeLevels.has(level) && !asset.levels.includes(level);
    return (
      <label
        className={styles.tagToggle}
        title={
          locked
            ? "Linked records retain this required tag"
            : inactive
              ? tagEnableHint(level)
              : `Require ${level} for ${asset.name}`
        }
      >
        <input
          type="checkbox"
          className="size-4 accent-blue-700"
          checked={value.includes(level)}
          aria-label={`${level} required for ${asset.name}`}
          aria-describedby={inactive ? `${tagHintId}-${level}` : undefined}
          disabled={!canEdit || busy || !isOnline || locked || inactive}
          onChange={(event) =>
            setDrafts((previous) => ({
              ...previous,
              [asset.id]: event.target.checked
                ? [...value, level]
                : value.filter((item) => item !== level),
            }))
          }
        />
      </label>
    );
  }
  function fieldFilter(field: "area" | "phase") {
    const value = field === "area" ? area : phase,
      set = field === "area" ? setArea : setPhase;
    return (
      <FieldSelect
        className="mt-1 min-h-11 w-full text-sm font-normal"
        aria-label={`Filter by ${field}`}
        value={value}
        onValueChange={(selectedValue) => {
          set(selectedValue);
          setPage(0);
        }}
        options={[
          {
            value: "all",
            label: `All ${field === "area" ? "areas" : "phases"}`,
          },
          { value: "missing", label: "Not recorded" },
          ...fieldOptions[field].map((option) => ({
            value: option.value,
            label: option.label,
          })),
        ]}
      />
    );
  }
  function actions(asset: Asset) {
    return (
      canEdit && (
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              size="icon"
              variant="ghost"
              className={styles.rowAction}
              title={`Actions for ${asset.name}`}
              aria-label={`Actions for ${asset.name}`}
              onFocus={(event) => {
                menuTrigger.current = event.currentTarget;
              }}
              onPointerDown={(event) => {
                menuTrigger.current = event.currentTarget;
              }}
            >
              <MoreHorizontal size={18} aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="min-w-44">
            <DropdownMenuItem
              className="min-h-11"
              onSelect={() => onInspect(asset.id)}
            >
              <FolderOpen />
              Open asset
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-11"
              onSelect={() => onEdit(asset)}
            >
              <Pencil />
              Edit asset
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-11"
              onSelect={() => copyTags(asset)}
            >
              <Copy />
              Copy tags
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-11"
              disabled={!isOnline || !state.config.levels.length}
              onSelect={() => startTagWork([asset.id], menuTrigger.current)}
            >
              <ListChecks />
              Add tag tasks
            </DropdownMenuItem>
            <DropdownMenuItem
              className="min-h-11"
              onSelect={() => {
                if (menuTrigger.current)
                  onDuplicate(asset, menuTrigger.current);
              }}
            >
              <CopyPlus />
              Duplicate asset
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="min-h-11 text-red-700"
              onSelect={() =>
                void review({
                  action: "asset-delete",
                  data: { assetId: asset.id },
                })
              }
            >
              <Trash2 />
              Review deletion
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )
    );
  }
  function dragAssetTags(asset: Asset, event: DragEvent<HTMLButtonElement>) {
    event.dataTransfer.setData(
      "application/x-fieldtrack-tags",
      JSON.stringify({
        projectId: project.id,
        assetId: asset.id,
        levels: drafts[asset.id] ?? asset.levels,
      }),
    );
    event.dataTransfer.effectAllowed = "copy";
  }
  function resizeHandle(
    column: RegisterColumn,
    label: string,
    minimum: number,
  ) {
    return (
      <ColumnResizeHandle
        label={label}
        width={columnWidths[column]}
        minimum={minimum}
        defaultWidth={registerColumnDefaults[column]}
        onChange={(width) =>
          setColumnWidths((current) => ({ ...current, [column]: width }))
        }
      />
    );
  }
  return (
    <section className={styles.register} aria-label="Asset register">
      {levels
        .filter((level) => !activeLevels.has(level))
        .map((level) => (
          <span key={level} id={`${tagHintId}-${level}`} className="sr-only">
            {tagEnableHint(level)}
          </span>
        ))}
      <div className={styles.heading}>
        <div>
          <div className="flex items-center gap-1">
            <h2 ref={registerHeading} tabIndex={-1}>
              Asset register
            </h2>
            <InfoPopover label="About required tag selection">
              <p>
                Tick a level to add a tag task for that asset. Select multiple
                assets to add the same levels in one review.
              </p>
              <p>
                Use an asset’s actions to copy tags, select targets, then paste.
                On desktop you can drag the asset name onto another row.
              </p>
              <p>
                Linked tags cannot be removed. Test results, approvals and
                signatures stay with their original records.
              </p>
            </InfoPopover>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {canEdit && (
            <>
              <Button className="min-h-11" onClick={onAdd}>
                <Plus className="size-4" />
                Add asset
              </Button>
              <Button className="min-h-11" variant="outline" onClick={onImport}>
                <Upload className="size-4" />
                Import / export
              </Button>
            </>
          )}
          <Button className="min-h-11" variant="outline" asChild>
            <Link
              href={`/commissioning?projectId=${encodeURIComponent(project.id)}&view=bim`}
            >
              BIM progress
            </Link>
          </Button>
          {!hasModule(currentUser, "reports") && (
            <Button className="min-h-11" variant="outline" asChild>
              <Link
                href={`/commissioning?view=status&projectId=${encodeURIComponent(project.id)}`}
              >
                Equipment status
              </Link>
            </Button>
          )}
        </div>
      </div>
      {linked && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 bg-blue-50 p-2 text-sm text-blue-900"
          role="status"
        >
          <p>
            Assistant filters:{" "}
            {Object.entries(linkedFilters)
              .filter(([, value]) => value)
              .map(([name, value]) => `${name}: ${value}`)
              .join(" · ")}
          </p>
          <Button variant="ghost" className="min-h-11" onClick={clearFilters}>
            Clear assistant filters
          </Button>
        </div>
      )}
      {canEdit && Boolean(changes.length || copied || selection.length) && (
        <div
          className={styles.selectionActions}
          aria-label="Tag configuration actions"
        >
          {additions.length > 0 && (
            <Button
              className="min-h-11"
              disabled={busy || !isOnline}
              onClick={(event) =>
                startTagWork(
                  additions.map((item) => item.assetId),
                  event.currentTarget,
                  additions,
                )
              }
            >
              <ListChecks className="size-4" aria-hidden="true" />
              Review new tag tasks (
              {additions.reduce((sum, item) => sum + item.levels.length, 0)})
            </Button>
          )}
          {removals.length > 0 && (
            <Button
              variant="outline"
              className="min-h-11"
              disabled={busy || !isOnline}
              onClick={() =>
                void review({
                  action: "asset-tags",
                  data: { updates: removals },
                  keepPendingAdditions: true,
                })
              }
            >
              Review tag removals ({removals.length})
            </Button>
          )}
          {!!changes.length && (
            <Button
              variant="ghost"
              className="min-h-11"
              onClick={() => setDrafts({})}
            >
              Discard tag changes
            </Button>
          )}
          {copied && !!selection.length && (
            <Button
              variant="outline"
              className="min-h-11"
              disabled={copied.projectId !== project.id || busy || !isOnline}
              onClick={() =>
                pasteTags(copied.assetId, copied.levels, selection)
              }
            >
              Paste tags to selected
              {selection.length ? ` (${selection.length})` : ""}
            </Button>
          )}
          {!!selection.length && (
            <>
              <span className="text-slate-600">
                {selection.length.toLocaleString()} selected across all pages
              </span>
              <Button
                variant={additions.length ? "outline" : "default"}
                className="min-h-11"
                disabled={busy || !isOnline || !state.config.levels.length}
                onClick={(event) =>
                  startTagWork(selection, event.currentTarget)
                }
              >
                <ListChecks className="size-4" aria-hidden="true" />
                Add tag tasks to selected ({selection.length})
              </Button>
              <Button
                variant="ghost"
                className="min-h-11"
                onClick={() => setSelected([])}
              >
                Clear selection
              </Button>
            </>
          )}
          {copied && (
            <span className="text-slate-600">
              Copied: {copied.name} · {copied.levels.join(", ") || "no tags"}
            </span>
          )}
        </div>
      )}
      {pasteNotice && (
        <p role="status" className="text-sm text-slate-700">
          {pasteNotice}
        </p>
      )}
      <div className={styles.tools}>
        <label className={styles.search}>
          <Search size={17} aria-hidden="true" />
          <Input
            aria-label="Search asset register"
            value={query}
            placeholder="Search name, asset ID or type"
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
        </label>
        <div className={styles.filters}>
          <label>Area{fieldFilter("area")}</label>
          <label>Phase{fieldFilter("phase")}</label>
        </div>
        {state.assets.length > 0 && (
          <div className={styles.coverage}>
            <span>
              <strong>
                {(state.assets.length - missingCount).toLocaleString()} /{" "}
                {state.assets.length.toLocaleString()}
              </strong>{" "}
              with required tags
            </span>
            {(missingCount > 0 || missingTags) && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-pressed={missingTags}
                onClick={() => {
                  setMissingTags(!missingTags);
                  setPage(0);
                }}
              >
                Without required tags
              </Button>
            )}
          </div>
        )}
        {filtersActive && !linked && (
          <Button variant="link" className="px-0" onClick={clearFilters}>
            Clear filters
          </Button>
        )}
      </div>
      {!isMobile && (
        <div
          className="relative isolate max-h-[70dvh] w-full min-w-0 max-w-full overflow-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700"
          role="region"
          aria-label="Scrollable asset register"
          tabIndex={0}
        >
          <table
            className="table-fixed text-sm text-left tabular-nums"
            style={{
              width:
                Object.values(columnWidths).reduce(
                  (sum, value) => sum + value,
                  0,
                ) +
                (canEdit ? selectionColumnWidth : 0) +
                (showDocuments ? documentColumnWidth : 0) +
                levels.length * tagColumnWidth,
              minWidth: "100%",
            }}
          >
            <caption className="sr-only">
              Equipment inventory and required tag configuration. Test and
              approval status is in Reports.
            </caption>
            <colgroup>
              {canEdit && <col style={{ width: selectionColumnWidth }} />}
              <col style={{ width: columnWidths.asset }} />
              <col style={{ width: columnWidths.equipment }} />
              <col style={{ width: columnWidths.area }} />
              <col style={{ width: columnWidths.phase }} />
              {showDocuments && <col style={{ width: documentColumnWidth }} />}
              {levels.map((level) => (
                <col key={level} style={{ width: tagColumnWidth }} />
              ))}
            </colgroup>
            <thead className="sticky top-0 z-10 bg-slate-50 align-top">
              <tr>
                {canEdit && (
                  <th scope="col" className={styles.selectionCell}>
                    <label className={styles.tagToggle}>
                      <input
                        type="checkbox"
                        className="size-4 accent-blue-700"
                        aria-label="Select all assets on this page"
                        checked={
                          rows.length > 0 &&
                          rows.every((row) => selection.includes(row.id))
                        }
                        onChange={(event) =>
                          setSelected((previous) =>
                            event.target.checked
                              ? [
                                  ...new Set([
                                    ...previous,
                                    ...rows.map((row) => row.id),
                                  ]),
                                ]
                              : previous.filter(
                                  (id) => !rows.some((row) => row.id === id),
                                ),
                          )
                        }
                      />
                    </label>
                  </th>
                )}
                <th
                  scope="col"
                  className="sticky left-0 z-20 bg-slate-50 p-2 pr-4"
                >
                  Asset ID
                  {resizeHandle("asset", "Asset ID", 160)}
                </th>
                <th scope="col" className="relative p-2 pr-4">
                  Equipment
                  {resizeHandle("equipment", "Equipment", 104)}
                </th>
                <th scope="col" className="relative p-2 pr-4">
                  Area
                  {resizeHandle("area", "Area", 68)}
                </th>
                <th scope="col" className="relative p-2 pr-4">
                  Phase
                  {resizeHandle("phase", "Phase", 68)}
                </th>
                {showDocuments && (
                  <th scope="col" className="p-2">
                    Document progress
                  </th>
                )}
                {levels.map((level) => (
                  <th
                    key={level}
                    scope="col"
                    className={styles.levelHeading}
                    title={
                      activeLevels.has(level) ? undefined : tagEnableHint(level)
                    }
                  >
                    <TagLevel
                      level={level}
                      presentation={state.config.phasePresentation}
                      compact
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((asset) => (
                <tr
                  key={asset.id}
                  className="border-t align-top hover:bg-slate-50"
                  onDragOver={(event) => {
                    if (
                      canEdit &&
                      event.dataTransfer.types.includes(
                        "application/x-fieldtrack-tags",
                      )
                    )
                      event.preventDefault();
                  }}
                  onDrop={(event) => {
                    if (!canEdit) return;
                    event.preventDefault();
                    try {
                      const value = JSON.parse(
                        event.dataTransfer.getData(
                          "application/x-fieldtrack-tags",
                        ),
                      );
                      if (
                        value.projectId !== project.id ||
                        !Array.isArray(value.levels)
                      )
                        return;
                      pasteTags(value.assetId, value.levels, [asset.id]);
                    } catch {
                      toast.error(
                        "Copy tags using the row action and try again.",
                      );
                    }
                  }}
                >
                  {canEdit && (
                    <td className={styles.selectionCell}>
                      <label className={styles.tagToggle}>
                        <input
                          type="checkbox"
                          className="size-4 accent-blue-700"
                          aria-label={`Select ${asset.name}`}
                          checked={selection.includes(asset.id)}
                          onChange={(event) =>
                            toggleSelected(asset.id, event.target.checked)
                          }
                        />
                      </label>
                    </td>
                  )}
                  <td className="sticky left-0 z-[1] bg-white p-2">
                    <div className="flex items-center gap-1">
                      {actions(asset)}
                      <div className="min-w-0">
                        <button
                          className={styles.assetName}
                          draggable={canEdit}
                          onDragStart={(event) => dragAssetTags(asset, event)}
                          onClick={() => onInspect(asset.id)}
                          title={asset.name}
                        >
                          {asset.name}
                        </button>
                        <AssetIdentifier asset={asset} />
                        {drafts[asset.id] &&
                          changes.some(([id]) => id === asset.id) && (
                            <p className="text-xs font-medium text-amber-800">
                              Unsaved tags
                            </p>
                          )}
                      </div>
                    </div>
                  </td>
                  <td className="break-words p-2">
                    <div className="truncate" title={asset.equipmentType}>
                      {asset.equipmentType}
                    </div>
                    <p className={styles.reference} title={asset.location}>
                      {asset.location || "Location not recorded"}
                    </p>
                  </td>
                  <td className="truncate p-2" title={asset.area}>
                    {asset.area?.trim() || "Not recorded"}
                  </td>
                  <td className="truncate p-2" title={asset.phase}>
                    {asset.phase?.trim() || "Not recorded"}
                  </td>
                  {showDocuments && (
                    <td className={styles.documentCell}>
                      {documentProgress(asset.id)}
                    </td>
                  )}
                  {levels.map((level) => (
                    <td key={level} className={styles.tagCell}>
                      {tagCheckbox(asset, level)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {isMobile && (
        <div className={styles.mobileRecords}>
          {rows.map((asset) => (
            <article key={asset.id} className="py-3 space-y-2">
              <div className="flex items-start gap-2">
                {canEdit && (
                  <label className="flex min-h-11 min-w-11 items-center justify-center">
                    <input
                      type="checkbox"
                      className="size-4 accent-blue-700"
                      aria-label={`Select ${asset.name}`}
                      checked={selection.includes(asset.id)}
                      onChange={(event) =>
                        toggleSelected(asset.id, event.target.checked)
                      }
                    />
                  </label>
                )}
                {actions(asset)}
                <div className="min-w-0">
                  <button
                    className="min-h-11 break-words text-left font-semibold text-blue-700 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                    onClick={() => onInspect(asset.id)}
                  >
                    {asset.name}
                  </button>
                  <AssetIdentifier asset={asset} mobile />
                  <p className="mt-1 text-sm text-slate-600 break-words">
                    {[
                      asset.equipmentType,
                      asset.location,
                      asset.area,
                      asset.phase,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
              </div>
              {showDocuments && (
                <div className="flex items-start gap-3 border-t py-2 text-sm">
                  <span className="font-medium">Document progress</span>
                  {documentProgress(asset.id)}
                </div>
              )}
              <div
                className={styles.mobileTags}
                aria-label={`Required tags for ${asset.name}`}
              >
                {levels.map((level) => (
                  <div
                    key={level}
                    className="flex items-center gap-1 pr-2 text-xs"
                  >
                    {tagCheckbox(asset, level)}
                    <TagLevel
                      level={level}
                      presentation={state.config.phasePresentation}
                    />
                  </div>
                ))}
              </div>
              {drafts[asset.id] && changes.some(([id]) => id === asset.id) && (
                <p className="text-xs font-medium text-amber-800">
                  Unsaved tags
                </p>
              )}
            </article>
          ))}
        </div>
      )}
      {!filtered.length && (
        <p className="py-6 text-sm text-slate-600">
          {state.assets.length
            ? "No assets match these filters."
            : "Add your first asset or import an existing register."}
        </p>
      )}
      <div className={styles.footer}>
        <p>
          {filtered.length
            ? `${actualPage * 50 + 1}–${Math.min((actualPage + 1) * 50, filtered.length)}`
            : "0"}{" "}
          of {filtered.length.toLocaleString()} assets
        </p>
        {filtered.length > 50 && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              className="min-h-11"
              variant="outline"
              disabled={actualPage === 0}
              onClick={() => setPage(actualPage - 1)}
            >
              Previous
            </Button>
            <span>
              Page {actualPage + 1} of {Math.ceil(filtered.length / 50)}
            </span>
            <Button
              className="min-h-11"
              variant="outline"
              disabled={(actualPage + 1) * 50 >= filtered.length}
              onClick={() => setPage(actualPage + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </div>
      {tagWork && (
        <TagWorkDialog
          project={project}
          {...tagWork}
          returnFocusFallback={registerHeading}
          onClose={() => setTagWork(null)}
          onSaved={mergeSavedTagWork}
        />
      )}
      <Dialog
        open={dialogOpen}
        onOpenChange={(open) => {
          if (!busy) setDialogOpen(open);
        }}
      >
        <DialogContent
          className="!max-w-2xl max-h-[90dvh] overflow-y-auto"
          onCloseAutoFocus={(event) => {
            if (
              command?.action === "asset-delete" &&
              menuTrigger.current?.isConnected
            ) {
              event.preventDefault();
              menuTrigger.current.focus({ preventScroll: true });
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {command?.action === "asset-delete"
                ? "Review asset deletion"
                : "Review required tag changes"}
            </DialogTitle>
            <DialogDescription>
              {project.name} ·{" "}
              {command?.action === "asset-tags"
                ? `Required tags on ${command.data.updates.length} ${command.data.updates.length === 1 ? "asset" : "assets"}.`
                : "Only an asset with no linked records can be deleted."}
            </DialogDescription>
          </DialogHeader>
          {busy && !preview && <p role="status">Preparing preview…</p>}
          {preview && (
            <>
              <p className="text-sm">
                {preview.changes.length}{" "}
                {preview.changes.length === 1 ? "change" : "changes"}
                {command?.action === "asset-delete" &&
                  ` · ${preview.assets} assets after saving`}
              </p>
              {preview.errors.map((error, index) => (
                <p role="alert" className="text-sm text-red-700" key={index}>
                  {error}
                </p>
              ))}
              {!!preview.references?.length && (
                <ul className="max-h-48 overflow-auto list-disc pl-5 text-sm space-y-1">
                  {preview.references.map((ref, index) => (
                    <li key={index}>{ref}</li>
                  ))}
                </ul>
              )}
              <ul className="max-h-60 overflow-auto list-disc pl-5 text-sm space-y-2">
                {preview.changes.map((change, index) => (
                  <li key={index}>{change}</li>
                ))}
              </ul>
              {preview.version !== state.version && (
                <p role="alert" className="text-sm text-amber-800">
                  The project changed. Close this preview and review again.
                </p>
              )}
              {!preview.errors.length && !!preview.changes.length && (
                <label className="text-sm font-medium">
                  Reason for this change
                  <Textarea
                    className="mt-2"
                    rows={2}
                    minLength={10}
                    maxLength={1000}
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    placeholder="What changed, and why?"
                  />
                  <span className="mt-1 block text-sm font-normal text-slate-600">
                    At least 10 characters, saved in project history.
                  </span>
                </label>
              )}
            </>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              variant="outline"
              className="min-h-11"
              disabled={busy}
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              className="min-h-11"
              variant={
                command?.action === "asset-delete" ? "destructive" : "default"
              }
              disabled={
                busy ||
                !isOnline ||
                !preview ||
                !!preview.errors.length ||
                !preview.changes.length ||
                reason.trim().length < 10 ||
                preview.version !== state.version
              }
              onClick={() => void confirm()}
            >
              {busy && preview
                ? "Saving…"
                : command?.action === "asset-delete"
                  ? "Delete asset"
                  : "Confirm tag changes"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
