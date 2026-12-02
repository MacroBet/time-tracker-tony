"use client";

import { useMemo, useState, type RefObject } from "react";
import { ChevronRight, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { apiRequest, ApiRequestError } from "@/lib/api-client";
import { commissioning, type Level } from "@/lib/commissioning";
import type { Project } from "@/lib/domain";
import {
  MAX_TAG_WORK_PAIRS,
  tagWorkOptions,
  type TagWorkCommand,
  type TagWorkPreview,
} from "@/lib/tag-work";
import { useApp } from "../contexts/AppContext";
import { TagLevel } from "./TagLevel";
import { Button } from "./ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

type Checklist = TagWorkCommand["checklists"][number];

function count(value: number, singular: string, plural = `${singular}s`) {
  return `${value.toLocaleString()} ${value === 1 ? singular : plural}`;
}

function toggle(values: string[], id: string, checked: boolean) {
  return checked ? [...values, id] : values.filter((value) => value !== id);
}

export function TagWorkDialog({
  project,
  assetIds,
  fixedAssignments,
  returnFocus,
  returnFocusFallback,
  onClose,
  onSaved,
}: {
  project: Project;
  assetIds: string[];
  fixedAssignments?: TagWorkCommand["assignments"];
  returnFocus: HTMLElement | null;
  returnFocusFallback: RefObject<HTMLElement | null>;
  onClose: () => void;
  onSaved?: (assignments: TagWorkCommand["assignments"]) => void;
}) {
  const { isOnline, mutate, refreshData } = useApp();
  const state = commissioning(project);
  const assetsById = useMemo(
    () => new Map(state.assets.map((asset) => [asset.id, asset])),
    [state.assets],
  );
  const [levels, setLevels] = useState<Level[]>([]);
  const [entries, setEntries] = useState<Partial<Record<Level, Checklist>>>({});
  const [preview, setPreview] = useState<TagWorkPreview | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const enabledLevels = levels.filter((level) =>
    state.config.levels.includes(level),
  );
  const assignments =
    fixedAssignments ??
    (enabledLevels.length
      ? assetIds.map((assetId) => ({ assetId, levels: enabledLevels }))
      : []);
  const assignmentById = new Map(
    assignments.map((item) => [item.assetId, item]),
  );
  const activeLevels = state.config.levels.filter((level) =>
    assignments.some((assignment) => assignment.levels.includes(level)),
  );
  const pairs = assignments.reduce(
    (total, item) => total + item.levels.length,
    0,
  );
  const levelSelections = activeLevels.map((level) => {
    const phases = assignments
      .filter(
        (item) => item.levels.includes(level) && assetsById.has(item.assetId),
      )
      .map((item) => assetsById.get(item.assetId)?.phase);
    const options = tagWorkOptions(state, level, phases);
    const draft = entries[level];
    const list: Checklist = {
      level,
      stepIds:
        draft?.stepIds.filter((id) =>
          options.steps.some((step) => step.id === id),
        ) ?? [],
      documentIds:
        draft?.documentIds.filter((id) =>
          options.documents.some((doc) => doc.id === id),
        ) ?? [],
      customSteps: draft?.customSteps ?? [],
    };
    return { level, options, list };
  });
  const checklists = levelSelections.map(({ list }) => ({
    ...list,
    customSteps: list.customSteps
      .map((item) => ({ ...item, title: item.title.trim() }))
      .filter((item) => item.title),
  }));
  const canSave =
    preview &&
    !preview.blockers.length &&
    (preview.createdTasks || preview.addedLevels || preview.addedItems);
  const api = `/api/projects/${encodeURIComponent(project.id)}/commissioning`;

  async function submit(confirm: boolean) {
    setBusy(true);
    setError("");
    try {
      const options = {
        method: "PATCH",
        body: JSON.stringify({
          action: "assign-tag-work",
          version: confirm ? preview?.version : state.version,
          reason: confirm
            ? reason.trim()
            : "Review tag tasks and checklist selections",
          preview: !confirm,
          data: { assignments, checklists } satisfies TagWorkCommand,
        }),
      };
      if (!confirm) {
        setPreview(await apiRequest<TagWorkPreview>(api, options));
        return;
      }
      const result = await mutate<TagWorkPreview>(api, options);
      if (result.blockers.length) {
        setPreview(result);
        return;
      }
      toast.success(
        `${count(result.createdTasks, "tag task")} created · ${count(result.addedItems, "checklist item")} added`,
      );
      onSaved?.(assignments);
      onClose();
    } catch (failure) {
      if (failure instanceof ApiRequestError && failure.status === 409) {
        await refreshData().catch(() => undefined);
        setPreview(null);
      }
      setError(
        failure instanceof Error ? failure.message : "Could not save tag work.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent
        className="flex flex-col overflow-hidden sm:max-w-2xl"
        onCloseAutoFocus={(event) => {
          const target = returnFocus?.isConnected
            ? returnFocus
            : returnFocusFallback.current;
          if (target?.isConnected) {
            event.preventDefault();
            target.focus({ preventScroll: true });
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>
            {preview ? "Review tag tasks" : "Add tag tasks"}
          </DialogTitle>
          <DialogDescription>
            {project.name} · {count(assetIds.length, "asset")} ·{" "}
            {count(pairs, "tag selection")}
          </DialogDescription>
        </DialogHeader>
        <div className="-mx-1 min-h-0 space-y-4 overflow-y-auto overscroll-contain px-1 pb-1">
          <details className="group/targets border-y">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
              <ChevronRight
                className="size-4 group-open/targets:rotate-90"
                aria-hidden="true"
              />
              Selected assets
            </summary>
            <ul className="max-h-40 divide-y overflow-y-auto pb-2 text-sm">
              {assetIds.map((assetId) => {
                const asset = assetsById.get(assetId);
                const assigned = assignmentById.get(assetId);
                return (
                  <li
                    key={assetId}
                    className="flex flex-wrap justify-between gap-x-3 py-2"
                  >
                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                      <span className="font-medium">{asset?.name}</span>{" "}
                      <span className="text-muted-foreground">
                        {asset?.clientAssetId ?? assetId}
                      </span>
                    </span>
                    <span className="text-muted-foreground">
                      {assigned?.levels.join(", ")}
                    </span>
                  </li>
                );
              })}
            </ul>
          </details>
          {!preview ? (
            <fieldset
              disabled={busy || !isOnline}
              className="min-w-0 space-y-4"
            >
              {!fixedAssignments && (
                <fieldset>
                  <legend className="text-sm font-semibold">Tag levels</legend>
                  <div className="mt-1 flex flex-wrap gap-x-4">
                    {state.config.levels.map((level) => (
                      <label
                        className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
                        key={level}
                      >
                        <input
                          type="checkbox"
                          className="size-4 shrink-0 accent-primary"
                          checked={levels.includes(level)}
                          onChange={(event) => {
                            const checked = event.target.checked;
                            setLevels((current) =>
                              checked
                                ? [...current, level]
                                : current.filter((entry) => entry !== level),
                            );
                          }}
                        />
                        <TagLevel
                          level={level}
                          presentation={state.config.phasePresentation}
                        />
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              {activeLevels.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold">Checklist items</h3>
                  <p className="mb-2 mt-1 text-sm text-muted-foreground">
                    Choose the documents and tests each tag needs, or add a
                    custom item. Results are recorded on the test sheet.
                  </p>
                  <div className="divide-y border-y">
                    {levelSelections.map(({ level, options, list }, index) => {
                      const chosen =
                        list.stepIds.length +
                        list.documentIds.length +
                        list.customSteps.filter((item) => item.title.trim())
                          .length;
                      function change(next: Checklist) {
                        setEntries((current) => ({
                          ...current,
                          [level]: next,
                        }));
                      }
                      return (
                        <details
                          key={level}
                          open={index === 0}
                          className="group"
                        >
                          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-medium [&::-webkit-details-marker]:hidden">
                            <ChevronRight
                              className="size-4 group-open:rotate-90"
                              aria-hidden="true"
                            />
                            <TagLevel
                              level={level}
                              presentation={state.config.phasePresentation}
                            />
                            <span className="ml-auto shrink-0 pl-2 text-muted-foreground">
                              {chosen} selected
                            </span>
                          </summary>
                          <div className="space-y-2 pb-3 pl-1 sm:pl-6">
                            {options.steps.length > 0 && (
                              <fieldset>
                                <legend className="mb-1 text-sm font-medium">
                                  Standard checks
                                </legend>
                                <div className="max-h-56 divide-y overflow-y-auto overscroll-contain pr-2">
                                  {options.steps.map((item) => (
                                    <label
                                      key={item.id}
                                      className="flex min-h-11 cursor-pointer items-center gap-2 py-1 text-sm"
                                    >
                                      <input
                                        type="checkbox"
                                        className="size-4 shrink-0 accent-primary"
                                        checked={list.stepIds.includes(item.id)}
                                        onChange={(event) =>
                                          change({
                                            ...list,
                                            stepIds: toggle(
                                              list.stepIds,
                                              item.id,
                                              event.target.checked,
                                            ),
                                          })
                                        }
                                      />
                                      <span className="break-words [overflow-wrap:anywhere]">
                                        {item.requirement}
                                      </span>
                                    </label>
                                  ))}
                                </div>
                              </fieldset>
                            )}
                            {options.documents.length > 0 && (
                              <fieldset className="divide-y">
                                <legend className="mb-1 text-sm font-medium">
                                  Project documents
                                </legend>
                                {options.documents.map((item) => (
                                  <label
                                    key={item.id}
                                    className="flex min-h-11 cursor-pointer items-center gap-2 py-1 text-sm"
                                  >
                                    <input
                                      type="checkbox"
                                      className="size-4 shrink-0 accent-primary"
                                      checked={list.documentIds.includes(
                                        item.id,
                                      )}
                                      onChange={(event) =>
                                        change({
                                          ...list,
                                          documentIds: toggle(
                                            list.documentIds,
                                            item.id,
                                            event.target.checked,
                                          ),
                                        })
                                      }
                                    />
                                    <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                                      {item.title}
                                      {item.phase && (
                                        <span className="ml-2 text-muted-foreground">
                                          {item.phase}
                                        </span>
                                      )}
                                    </span>
                                  </label>
                                ))}
                              </fieldset>
                            )}
                            {!options.steps.length &&
                              !options.documents.length && (
                                <p className="text-sm text-muted-foreground">
                                  No standard items for these assets and this
                                  level.
                                </p>
                              )}
                            {list.customSteps.map((item, itemIndex) => (
                              <div
                                key={item.id}
                                className="flex items-center gap-2"
                              >
                                <Input
                                  aria-label={`${level} custom item ${itemIndex + 1}`}
                                  className="h-11"
                                  value={item.title}
                                  maxLength={500}
                                  placeholder="Name the check or evidence"
                                  onChange={(event) =>
                                    change({
                                      ...list,
                                      customSteps: list.customSteps.map(
                                        (entry) =>
                                          entry.id === item.id
                                            ? {
                                                ...entry,
                                                title: event.target.value,
                                              }
                                            : entry,
                                      ),
                                    })
                                  }
                                />
                                <Button
                                  type="button"
                                  variant="ghost"
                                  className="size-11"
                                  aria-label={`Remove ${level} custom item ${itemIndex + 1}`}
                                  onClick={() =>
                                    change({
                                      ...list,
                                      customSteps: list.customSteps.filter(
                                        (entry) => entry.id !== item.id,
                                      ),
                                    })
                                  }
                                >
                                  <X size={16} aria-hidden="true" />
                                </Button>
                              </div>
                            ))}
                            <Button
                              type="button"
                              variant="outline"
                              className="min-h-11"
                              disabled={list.customSteps.length >= 50}
                              onClick={() =>
                                change({
                                  ...list,
                                  customSteps: [
                                    ...list.customSteps,
                                    { id: crypto.randomUUID(), title: "" },
                                  ],
                                })
                              }
                            >
                              <Plus size={16} aria-hidden="true" /> Add custom
                              item
                            </Button>
                          </div>
                        </details>
                      );
                    })}
                  </div>
                </div>
              )}
              {pairs > MAX_TAG_WORK_PAIRS && (
                <p role="alert" className="text-sm text-destructive">
                  Review up to {MAX_TAG_WORK_PAIRS.toLocaleString()} asset and
                  level pairs at a time. Choose fewer levels or assets.
                </p>
              )}
            </fieldset>
          ) : (
            <div className="space-y-4">
              <ul
                className="grid gap-x-6 gap-y-2 rounded-md bg-muted px-4 py-3 text-sm sm:grid-cols-2"
                aria-label="Changes on confirmation"
              >
                <li>{count(preview.createdTasks, "new tag task")}</li>
                <li>{count(preview.addedItems, "new checklist item")}</li>
                <li>{count(preview.addedLevels, "new required level")}</li>
                <li>{count(preview.existingTasks, "existing tag task")}</li>
              </ul>
              {preview.inapplicableDocuments > 0 && (
                <p className="text-sm text-muted-foreground">
                  {count(preview.inapplicableDocuments, "document selection")}{" "}
                  outside the selected asset phases will be skipped.
                </p>
              )}
              {preview.blockers.length > 0 && (
                <ul
                  role="alert"
                  className="max-h-44 space-y-2 overflow-auto text-sm text-destructive"
                >
                  {preview.blockers.map((item, index) => (
                    <li key={index}>
                      <strong>
                        {assetsById.get(item.assetId)?.name ?? item.assetId}
                        {item.level && ` · ${item.level}`}
                      </strong>{" "}
                      {item.message}
                    </li>
                  ))}
                </ul>
              )}
              {!canSave && !preview.blockers.length && (
                <p role="status" className="text-sm text-muted-foreground">
                  The selected tag work already exists.
                </p>
              )}
              {Boolean(canSave) && (
                <label className="block text-sm font-medium">
                  Reason for this change
                  <Textarea
                    className="mt-2"
                    rows={2}
                    minLength={10}
                    maxLength={1000}
                    value={reason}
                    disabled={busy}
                    onChange={(event) => setReason(event.target.value)}
                    aria-describedby="tag-work-reason-hint"
                    placeholder="What changed, and why?"
                  />
                  <span
                    id="tag-work-reason-hint"
                    className="mt-1 block font-normal text-muted-foreground"
                  >
                    At least 10 characters, saved in project history.
                  </span>
                </label>
              )}
              {preview.version !== state.version && (
                <p role="alert" className="text-sm text-destructive">
                  The project changed. Go back and review the current selection
                  again.
                </p>
              )}
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {!isOnline && (
            <p role="status" className="text-sm text-muted-foreground">
              Reconnect to review and save.
            </p>
          )}
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t pt-3">
          <Button
            type="button"
            className="min-h-11"
            variant="outline"
            disabled={busy}
            onClick={() => {
              if (!preview) onClose();
              else {
                setPreview(null);
                setError("");
              }
            }}
          >
            {preview ? "Back to selection" : "Cancel"}
          </Button>
          <Button
            type="button"
            className="min-h-11"
            disabled={
              busy ||
              !isOnline ||
              (preview
                ? !canSave ||
                  preview.version !== state.version ||
                  reason.trim().length < 10
                : !pairs || pairs > MAX_TAG_WORK_PAIRS)
            }
            onClick={() => void submit(Boolean(preview))}
          >
            {busy
              ? preview
                ? "Saving…"
                : "Preparing review…"
              : preview
                ? "Save tag work"
                : "Review tag work"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
