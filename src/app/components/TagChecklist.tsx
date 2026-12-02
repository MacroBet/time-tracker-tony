import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, Plus, Trash2 } from "lucide-react";
import { ApiRequestError } from "@/lib/api-client";
import type { ChecksheetInstance } from "@/lib/checksheets";
import type { Asset, Commissioning, Level } from "@/lib/commissioning";
import type { Task } from "@/lib/domain";
import {
  tagWorkChecklist,
  tagWorkDocumentStepId,
  tagWorkOptions,
  type TagWorkCommand,
  type TagWorkPreview,
} from "@/lib/tag-work";
import { useApp } from "../contexts/AppContext";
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
  const openButton = useRef<HTMLButtonElement>(null);
  const editorHeading = useRef<HTMLHeadingElement>(null);
  const customInput = useRef<HTMLInputElement>(null);
  const { sheet, lockedReason } = tagWorkChecklist(
    state,
    asset.id,
    level,
    task,
  );
  const otherSheets = existingSheets.filter((item) => item.id !== sheet?.id);
  const enabled = state.config.levels.includes(level);
  const editable = currentUser.role !== "worker" && enabled && !lockedReason;
  const editing = version !== undefined && editable;
  const stale = editing && version !== state.version;
  const inactive = saving || !isOnline;
  const included = sheet?.requirements ?? [];
  const includedIds = new Set(included.map((step) => step.id));
  const { steps, documents, revision } = tagWorkOptions(state, level, [
    asset.phase,
  ]);
  const availableSteps = steps.filter((step) => !includedIds.has(step.id));
  const availableDocuments = documents.filter(
    (document) => !includedIds.has(tagWorkDocumentStepId(document.id)),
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
  const checklistHref = (id: string) =>
    `/checksheets?${new URLSearchParams({ projectId: task.projectId, sheet: id })}`;
  const checklistLabel = (item: ChecksheetInstance) =>
    `Open ${item.level} ${item.raciAssignment ? "RACI" : "equipment"} checksheet`;

  function close() {
    setVersion(undefined);
    setSelections([]);
    setCustomSteps([]);
    setError("");
    requestAnimationFrame(() => openButton.current?.focus());
  }

  function toggle(id: string) {
    setSelections((ids) =>
      ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id],
    );
    setError("");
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

  return (
    <section
      className="space-y-3 rounded-xl border bg-card p-4 sm:p-5"
      aria-label="Tag checklist"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="font-semibold">Tag checklist</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {included.length
              ? `${included.length} ${included.length === 1 ? "item" : "items"} on this tag`
              : "No checklist items on this tag yet."}
          </p>
        </div>
        {sheet && (
          <Button variant="outline" asChild>
            <Link href={checklistHref(sheet.id)}>
              {checklistLabel(sheet)} <ArrowUpRight aria-hidden="true" />
            </Link>
          </Button>
        )}
      </div>
      {included.length > 0 && (
        <details className="border-t">
          <summary className="min-h-11 cursor-pointer content-center rounded text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring">
            View included items
          </summary>
          <ul className="max-h-72 divide-y overflow-y-auto overscroll-contain text-sm">
            {included.map((step) => (
              <li
                key={step.id}
                className="break-words py-2 [overflow-wrap:anywhere]"
              >
                {step.requirement}
              </li>
            ))}
          </ul>
        </details>
      )}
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
      {editable && !editing && (
        <Button
          type="button"
          variant="outline"
          ref={openButton}
          disabled={inactive}
          onClick={() => {
            setVersion(state.version);
            setFeedback("");
            requestAnimationFrame(() => editorHeading.current?.focus());
          }}
        >
          <Plus aria-hidden="true" />
          Add checklist items
        </Button>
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
      {editing && (
        <form className="space-y-4 border-t pt-4" onSubmit={save}>
          <h4
            ref={editorHeading}
            tabIndex={-1}
            className="scroll-mt-52 text-sm font-semibold focus:outline-none"
          >
            Add items to {level}
          </h4>
          <p className="max-w-prose text-sm text-muted-foreground">
            Tick the steps and documents that apply to this asset. Record
            answers and evidence in the saved checklist.
          </p>
          <fieldset disabled={inactive || stale} className="min-w-0 space-y-4">
            <legend className="sr-only">Items to add</legend>
            {(availableSteps.length > 0 || availableDocuments.length > 0) && (
              <div className="grid items-start gap-3 sm:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]">
                {availableSteps.length > 0 && (
                  <fieldset className="min-w-0 rounded-md border px-3 pb-2">
                    <legend className="px-1 text-sm font-semibold">
                      {revision
                        ? "Project checklist"
                        : `${level} starter checklist`}
                    </legend>
                    <div className="max-h-52 overflow-y-auto overscroll-contain sm:max-h-64">
                      {availableSteps.map((step) => (
                        <Option
                          key={step.id}
                          text={step.requirement}
                          required={step.required}
                          checked={selections.includes(`step:${step.id}`)}
                          onChange={() => toggle(`step:${step.id}`)}
                        />
                      ))}
                    </div>
                  </fieldset>
                )}
                {availableDocuments.length > 0 && (
                  <fieldset className="min-w-0 rounded-md border px-3 pb-2">
                    <legend className="px-1 text-sm font-semibold">
                      Documents
                    </legend>
                    <div className="max-h-52 overflow-y-auto overscroll-contain sm:max-h-64">
                      {availableDocuments.map((document) => {
                        const id = tagWorkDocumentStepId(document.id);
                        return (
                          <Option
                            key={id}
                            text={document.title}
                            required={document.required}
                            checked={selections.includes(id)}
                            onChange={() => toggle(id)}
                          />
                        );
                      })}
                    </div>
                  </fieldset>
                )}
              </div>
            )}
            {!availableSteps.length && !availableDocuments.length && (
              <p className="text-sm text-muted-foreground">
                No project items available to add. Add a custom task for work
                specific to this asset.
              </p>
            )}
            {customSteps.map((step, index) => (
              <div key={step.id} className="flex items-end gap-2">
                <label className="min-w-0 flex-1 text-sm font-medium">
                  Custom task {index + 1}
                  <Input
                    className="mt-1 h-11"
                    ref={index === customSteps.length - 1 ? customInput : null}
                    maxLength={500}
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
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove custom task ${index + 1}`}
                  onClick={() =>
                    setCustomSteps((items) =>
                      items.filter((item) => item.id !== step.id),
                    )
                  }
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </div>
            ))}
            <Button
              type="button"
              variant="outline"
              disabled={customSteps.length >= customLimit}
              onClick={() => {
                const id = crypto.randomUUID();
                setCustomSteps((items) => [...items, { id, title: "" }]);
                requestAnimationFrame(() => customInput.current?.focus());
              }}
            >
              <Plus aria-hidden="true" />
              Add custom task
            </Button>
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
        </form>
      )}
    </section>
  );
}

function Option({
  text,
  required,
  checked,
  onChange,
}: {
  text: string;
  required: boolean;
  checked: boolean;
  onChange: () => void;
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b py-2 text-sm last:border-b-0 has-[:disabled]:cursor-default">
      <input
        type="checkbox"
        className="size-4 shrink-0 accent-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        checked={checked}
        onChange={onChange}
      />
      <span className="min-w-0 break-words [overflow-wrap:anywhere]">
        {text}
      </span>
      {!required && (
        <span className="ml-auto shrink-0 text-xs text-muted-foreground">
          Optional
        </span>
      )}
    </label>
  );
}
