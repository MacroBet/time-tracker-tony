import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Trash2 } from "lucide-react";
import { ApiRequestError } from "@/lib/api-client";
import type { ChecksheetInstance } from "@/lib/checksheets";
import type { Asset, Commissioning, Level } from "@/lib/commissioning";
import type { Task } from "@/lib/domain";
import {
  isTagDocumentSheet,
  isTrackedTagDocumentStep,
} from "@/lib/tag-document-progress";
import {
  tagWorkChecklist,
  tagWorkDocumentStepId,
  tagWorkOptions,
  type TagWorkCommand,
  type TagWorkPreview,
} from "@/lib/tag-work";
import { useApp } from "../contexts/AppContext";
import { TagContentTable, type TagContentRow } from "./TagContentTable";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type Props = {
  task: Task;
  asset: Asset;
  level: Level;
  state: Commissioning;
  existingSheets: ChecksheetInstance[];
};

const customLimit = 50;

export function TagChecklist({
  task,
  asset,
  level,
  state,
  existingSheets,
}: Props) {
  const { currentUser, isOnline, mutate, refreshData } = useApp();
  const [version, setVersion] = useState<number>();
  const [selections, setSelections] = useState<string[]>([]);
  const [customSteps, setCustomSteps] = useState<
    TagWorkCommand["checklists"][number]["customSteps"]
  >([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const customInput = useRef<HTMLInputElement>(null);
  const { sheet, lockedReason } = tagWorkChecklist(
    state,
    asset.id,
    level,
    task,
  );
  const otherSheets = existingSheets.filter((item) => item.id !== sheet?.id);
  const documentSheets =
    state.checksheets?.sheets?.filter(
      (item) =>
        item.assetId === asset.id &&
        item.level === level &&
        isTagDocumentSheet(item),
    ) ?? [];
  const enabled = state.config.levels.includes(level);
  const editable = currentUser.role !== "worker" && enabled && !lockedReason;
  const editing = version !== undefined && editable;
  const stale = editing && version !== state.version;
  const inactive = saving || !isOnline;
  const savedRecords = [
    ...documentSheets,
    ...(sheet ? [sheet] : []),
    ...otherSheets,
  ];
  const included = savedRecords.flatMap((record) =>
    record.requirements.map((step) => ({ record, step })),
  );
  const savedCounts = new Map<string, number>();
  for (const { step } of included)
    savedCounts.set(step.id, (savedCounts.get(step.id) ?? 0) + 1);
  const { steps, documents } = tagWorkOptions(state, level, [asset.phase]);
  const availableSteps = steps.filter((step) => !savedCounts.has(step.id));
  const availableDocuments = documents.filter(
    (document) => !savedCounts.has(tagWorkDocumentStepId(document.id)),
  );
  const stepIds = availableSteps
    .filter((step) => selections.includes(`step:${step.id}`))
    .map((step) => step.id);
  const documentIds = availableDocuments
    .filter((document) =>
      selections.includes(tagWorkDocumentStepId(document.id)),
    )
    .map((document) => document.id);
  const custom = customSteps
    .map((step) => ({ ...step, title: step.title.trim() }))
    .filter((step) => step.title);
  const count = stepIds.length + documentIds.length + custom.length;
  const checklistHref = (id: string, step?: string) =>
    `/checksheets?${new URLSearchParams({ projectId: task.projectId, sheet: id, ...(step ? { step } : {}) })}`;
  const checklistLabel = (item: ChecksheetInstance) =>
    `Open ${item.level} ${item.raciAssignment ? "RACI" : "equipment"} checksheet`;

  function close() {
    setVersion(undefined);
    setSelections([]);
    setCustomSteps([]);
    setError("");
    requestAnimationFrame(() => editorHeading.current?.focus());
  }

  function startDraft() {
    setVersion((previous) => previous ?? state.version);
    setFeedback("");
    setError("");
  }

  function toggle(id: string, checked: boolean) {
    startDraft();
    setSelections((ids) =>
      checked ? [...ids, id] : ids.filter((value) => value !== id),
    );
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing || !count || inactive || stale) return;
    setSaving(true);
    setError("");
    try {
      const command: TagWorkCommand = {
        assignments: [{ assetId: asset.id, levels: [level] }],
        checklists: [{ level, stepIds, documentIds, customSteps: custom }],
      };
      const result = await mutate<TagWorkPreview>(
        `/api/projects/${encodeURIComponent(task.projectId)}/commissioning`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "assign-tag-work",
            version,
            reason: `Add checklist items to ${asset.id} ${level}`,
            preview: false,
            data: command,
          }),
        },
      );
      if (result.blockers.length) {
        setError(result.blockers.map((item) => item.message).join(" "));
        return;
      }
      const added = result.addedItems;
      setFeedback(
        added
          ? `${added} checklist ${added === 1 ? "item" : "items"} added.`
          : "These items are already on the checklist.",
      );
      close();
    } catch (failure) {
      if (failure instanceof ApiRequestError && failure.status === 409) {
        await refreshData().catch(() => undefined);
      }
      setError(
        failure instanceof Error
          ? failure.message
          : "Could not save this tag checklist. Try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  function selection(id: string, title: string) {
    return editable
      ? {
          label: `Include ${title}`,
          checked: selections.includes(id),
          onChange: (checked: boolean) => toggle(id, checked),
        }
      : undefined;
  }

  const rows: TagContentRow[] = [
    ...included.map(({ record, step }): TagContentRow => ({
      id: `saved:${record.id}:${step.id}`,
      title: (
        <Link
          href={checklistHref(record.id, step.id)}
          className="font-medium text-primary underline-offset-4 hover:underline focus-visible:underline"
        >
          {step.requirement}
          {(savedCounts.get(step.id) ?? 0) > 1 && (
            <span className="block text-xs text-muted-foreground">
              {record.templateName}
            </span>
          )}
        </Link>
      ),
      type: isTrackedTagDocumentStep(record, step)
        ? "Document"
        : step.customTagAddon
          ? "Custom"
          : "Check",
      required: step.required,
      included: true,
    })),
    ...(currentUser.role === "worker" ? [] : availableSteps).map(
      (step): TagContentRow => ({
        id: `step:${step.id}`,
        title: step.requirement,
        type: "Check",
        required: step.required,
        selection: selection(`step:${step.id}`, step.requirement),
      }),
    ),
    ...availableDocuments.map((document): TagContentRow => {
      const id = tagWorkDocumentStepId(document.id);
      return {
        id,
        title: document.title,
        type: "Document",
        required: document.required,
        phase: document.phase,
        selection: selection(id, document.title),
      };
    }),
    ...(editing ? customSteps : []).map((step, index): TagContentRow => ({
      id: step.id,
      title: (
        <Input
          aria-label={`Custom task ${index + 1}`}
          className="h-11"
          ref={index === customSteps.length - 1 ? customInput : undefined}
          maxLength={500}
          placeholder="Name the check or evidence"
          value={step.title}
          onChange={(event) =>
            setCustomSteps((items) =>
              items.map((item) =>
                item.id === step.id
                  ? { ...item, title: event.target.value }
                  : item,
              ),
            )
          }
        />
      ),
      type: "Custom",
      required: true,
      action: (
        <Button
          type="button"
          variant="ghost"
          className="size-11"
          aria-label={`Remove custom task ${index + 1}`}
          onClick={() =>
            setCustomSteps((items) =>
              items.filter((item) => item.id !== step.id),
            )
          }
        >
          <Trash2 aria-hidden="true" />
        </Button>
      ),
    })),
  ];

  return (
    <section
      className="space-y-3 rounded-xl border bg-card p-4 sm:p-5"
      aria-label="Tag checklist"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3
            ref={editorHeading}
            tabIndex={-1}
            className="scroll-mt-52 font-semibold focus:outline-none"
          >
            {level} tag content
          </h3>
          {savedCounts.size > 0 && (
            <p className="mt-1 text-sm text-muted-foreground">
              {savedCounts.size} {savedCounts.size === 1 ? "item" : "items"}{" "}
              added
            </p>
          )}
        </div>
        {sheet && (
          <Button variant="outline" asChild>
            <Link href={checklistHref(sheet.id)}>
              {checklistLabel(sheet)} <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>
      <form className="space-y-3" onSubmit={save}>
        <fieldset disabled={inactive || stale} className="min-w-0 space-y-3">
          <legend className="sr-only">{level} checklist items</legend>
          <TagContentTable rows={rows} label={`${level} checklist items`} />
          {!rows.length && (
            <p className="text-sm text-muted-foreground">
              {editable
                ? "No project items for this tag. Add a custom task for this asset."
                : "No checklist items on this tag yet."}
            </p>
          )}
          {editable && (
            <Button
              type="button"
              variant="outline"
              disabled={customSteps.length >= customLimit}
              onClick={() => {
                startDraft();
                setCustomSteps((items) => [
                  ...items,
                  { id: crypto.randomUUID(), title: "" },
                ]);
                requestAnimationFrame(() => customInput.current?.focus());
              }}
            >
              <Plus aria-hidden="true" />
              Add custom task
            </Button>
          )}
        </fieldset>
        {stale && (
          <p role="status" className="text-sm text-muted-foreground">
            This project changed. Review the current options before saving.
          </p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        {editing && (
          <div className="flex flex-wrap gap-2">
            {stale ? (
              <Button
                type="button"
                disabled={inactive}
                onClick={() => {
                  setVersion(state.version);
                  setError("");
                }}
              >
                Review current options
              </Button>
            ) : (
              <Button type="submit" disabled={!count || inactive}>
                {saving
                  ? "Saving…"
                  : count
                    ? `Add ${count} ${count === 1 ? "item" : "items"}`
                    : "Add selected items"}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={close}
            >
              Cancel
            </Button>
          </div>
        )}
      </form>
      {otherSheets.length > 0 && (
        <ul className="border-t pt-1 text-sm">
          {otherSheets.map((item) => (
            <li key={item.id}>
              <Link
                className="inline-flex min-h-11 items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"
                href={checklistHref(item.id)}
              >
                {checklistLabel(item)}
                <ArrowUpRight className="size-4" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {currentUser.role !== "worker" && !editable && (
        <p className="text-sm text-muted-foreground">
          {lockedReason ?? "This tag level is disabled in project setup."}
        </p>
      )}
      {editable && !isOnline && (
        <p role="status" className="text-sm text-muted-foreground">
          Reconnect to save checklist items.
        </p>
      )}
      {feedback && (
        <p role="status" className="text-sm text-primary">
          {feedback}
        </p>
      )}
    </section>
  );
}
