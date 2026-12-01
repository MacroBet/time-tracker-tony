"use client";

import { FieldSelect } from "./ui/field-select";
import { useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, Check, Plus, Trash2 } from "lucide-react";
import {
  LEVELS,
  type Asset,
  type Level,
  type ScheduleActivity,
} from "@/lib/commissioning";
import {
  checksheetRequirementSchema,
  type ChecksheetCommand,
  type ChecksheetRequirement,
  type ProjectChecksheetState,
} from "@/lib/checksheets";
import {
  initialTagSteps,
  sameSteps,
  publishedTagTemplate,
  stepChanges,
  suggestedProcessRoles,
  tagTemplateId,
} from "@/lib/tag-requirements";
import type { User } from "@/lib/domain";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { TagStepSuggestions } from "./TagStepSuggestions";

const select = "mt-1 min-h-11 w-full";
type Props = {
  projectId: string;
  state: ProjectChecksheetState;
  users: User[];
  assets: Asset[];
  enabledLevels: Level[];
  schedule: ScheduleActivity[];
  busy: boolean;
  onCommand: (command: ChecksheetCommand) => Promise<void>;
};

export function TagRequirementsEditor(props: Props) {
  const [level, setLevel] = useState<Level>("L2");
  const [opened, setOpened] = useState<Level[]>(["L2"]);
  return (
    <section className="space-y-5">
      <label className="block max-w-xs text-sm font-medium">
        Tag level
        <FieldSelect
          className={select}
          aria-label="Tag level"
          value={level}
          onValueChange={(selectedValue) => {
            const next = selectedValue as Level;
            setLevel(next);
            if (!opened.includes(next)) setOpened([...opened, next]);
          }}
          options={LEVELS.map((l) => ({ value: l, label: l }))}
        />
      </label>
      {opened.map((item) => (
        <div key={item} hidden={item !== level}>
          <LevelEditor {...props} level={item} />
        </div>
      ))}
    </section>
  );
}

function LevelEditor({
  state,
  level,
  projectId,
  users,
  assets,
  enabledLevels,
  schedule,
  onCommand,
  busy,
}: Props & { level: Level }) {
  const published = publishedTagTemplate(state, level);
  const savedDraft = state.tagDrafts?.find((d) => d.level === level);
  const [steps, setSteps] = useState<ChecksheetRequirement[]>(() =>
    structuredClone(
      savedDraft?.requirements ??
        published?.requirements ??
        initialTagSteps(level),
    ),
  );
  const [selected, setSelected] = useState<string | undefined>(steps[0]?.id);
  const [expected, setExpected] = useState(() => ({
    baseRevision: published?.revision ?? null,
    expectedDraftVersion: savedDraft?.draftVersion ?? 0,
  }));
  const [preview, setPreview] = useState(false);
  const [unassigned, setUnassigned] = useState(false);
  const [newRole, setNewRole] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const editHeading = useRef<HTMLHeadingElement>(null);
  const selectedStep = steps.find((s) => s.id === selected);
  const roles = state.processRoles ?? suggestedProcessRoles;
  const diff = stepChanges(published?.requirements ?? [], steps);
  const pinned = state.sheets.filter(
    (s) => s.templateId === tagTemplateId(level),
  );
  const pinnedAssets = new Set(pinned.map((sheet) => sheet.assetId));
  const eligible = assets.filter(
    (asset) =>
      enabledLevels.includes(level) &&
      asset.levels.includes(level) &&
      !pinnedAssets.has(asset.id),
  );
  const previous =
    state.tagRevisionHistory?.filter((t) => t.tagLevel === level) ?? [];
  const disabled = pending || busy;
  const changed =
    diff.added.length + diff.edited.length + diff.removed.length > 0 ||
    diff.reordered;
  const matchesSaved = savedDraft && sameSteps(steps, savedDraft.requirements);
  function edit(patch: Partial<ChecksheetRequirement>) {
    setSteps((rows) =>
      rows.map((s) => (s.id === selected ? { ...s, ...patch } : s)),
    );
    setStatus("");
    setError("");
  }
  function selectStep(id: string) {
    setSelected(id);
    requestAnimationFrame(() =>
      editHeading.current?.focus({ preventScroll: window.innerWidth >= 1024 }),
    );
  }
  function move(offset: number) {
    const index = steps.findIndex((s) => s.id === selected);
    if (index < 0 || !steps[index + offset]) return;
    const next = [...steps];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    setSteps(next);
    setStatus("Step order updated in the draft.");
  }
  function validate() {
    if (!steps.length) {
      setError("Add at least one step before saving.");
      return false;
    }
    const invalid = steps.find(
      (step) => !checksheetRequirementSchema.safeParse(step).success,
    );
    if (invalid) {
      setError("Enter a name for each step.");
      setSelected(invalid.id);
      setPreview(false);
      return false;
    }
    return true;
  }
  async function run(command: ChecksheetCommand, message: string) {
    setPending(true);
    setError("");
    setStatus("");
    try {
      await onCommand(command);
      setStatus(message);
      return true;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save these changes. Reopen the editor to see the latest version.",
      );
      return false;
    } finally {
      setPending(false);
    }
  }
  async function save(action: "save-draft" | "publish") {
    if (!validate()) return;
    const nextRev = String(Number(expected.baseRevision ?? 0) + 1);
    if (
      !(await run(
        {
          kind: "edit-tag-template",
          action,
          level,
          requirements: steps,
          ...expected,
        },
        action === "publish"
          ? `Revision ${nextRev} is published. Choose equipment to start a checksheet.`
          : "Draft saved. You can return to it later.",
      ))
    )
      return;
    if (action === "publish") {
      setExpected({ baseRevision: nextRev, expectedDraftVersion: 0 });
      setPreview(false);
    } else
      setExpected({
        ...expected,
        expectedDraftVersion: expected.expectedDraftVersion + 1,
      });
  }
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-xl font-semibold">{level} tag requirements</h2>
          <p className="mt-1 text-sm text-slate-600">
            {published
              ? changed
                ? `Draft based on revision ${published.revision}`
                : `Published revision ${published.revision}`
              : "Unpublished"}{" "}
            · {steps.length} steps ·{" "}
            {steps.filter((s) => !s.responsibleRole).length} unassigned
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {preview ? (
            <Button
              variant="outline"
              onClick={() => setPreview(false)}
              disabled={disabled}
            >
              Back to editor
            </Button>
          ) : (
            <Button
              variant="outline"
              disabled={disabled || !!matchesSaved}
              onClick={() => void save("save-draft")}
            >
              Save draft
            </Button>
          )}
          {preview ? (
            <Button
              disabled={disabled || !changed}
              onClick={() => void save("publish")}
            >
              Publish revision
            </Button>
          ) : (
            <Button
              disabled={disabled || !changed}
              onClick={() => {
                if (validate()) {
                  setPreview(true);
                  setError("");
                  setStatus("");
                }
              }}
            >
              Preview revision
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-700">
          {error}
        </p>
      )}
      {status && (
        <p role="status" className="text-sm font-medium text-blue-800">
          {status}
        </p>
      )}
      {preview ? (
        <div className="space-y-4">
          <h3 className="text-lg font-semibold">
            Review revision {Number(expected.baseRevision ?? 0) + 1}
          </h3>
          <p className="text-sm text-slate-700">
            {diff.added.length} added · {diff.edited.length} edited ·{" "}
            {diff.removed.length} removed
            {diff.reordered ? " · Order changed" : ""}.{" "}
            {pinned.length === 1
              ? "1 existing checksheet keeps its assigned revision."
              : `${pinned.length} existing checksheets keep their assigned revision.`}
          </p>
          <details className="border-y py-2">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">
              Show changes and eligible equipment ({eligible.length})
            </summary>
            {(["added", "edited", "removed"] as const).map(
              (k) =>
                diff[k].length > 0 && (
                  <p key={k} className="pb-2 text-sm">
                    <strong className="capitalize">{k}</strong> ·{" "}
                    {diff[k].join(", ")}
                  </p>
                ),
            )}
            <p className="pb-2 text-sm">
              Eligible equipment ·{" "}
              {eligible.map((asset) => asset.name).join(", ") ||
                "No equipment uses this tag yet."}
            </p>
          </details>
          <ol className="divide-y border-y">
            {steps.map((s, i) => (
              <li className="grid gap-1 py-3 sm:grid-cols-2" key={s.id}>
                <strong className="text-sm">
                  {i + 1}. {s.requirement}
                </strong>
                <span className="text-sm text-slate-700">
                  {s.responsibleRole ?? "Unassigned"} ·{" "}
                  {s.verificationRole
                    ? `Verify: ${s.verificationRole}`
                    : "No verifier"}
                  {s.evidenceRequired ? " · Evidence required" : ""}
                  {!s.required ? " · Optional" : ""}
                  {s.assigneeId
                    ? ` · ${users.find((u) => u.id === s.assigneeId)?.name ?? "Project member"}`
                    : ""}
                  {s.linkedActivityId ? ` · ${s.linkedActivityId}` : ""}
                  {s.verifierId
                    ? ` · Reviewer: ${users.find((u) => u.id === s.verifierId)?.name ?? "Project member"}`
                    : ""}
                  {s.sourceRef && (
                    <small className="mt-1 block">Source · {s.sourceRef}</small>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <>
          <details className="border-b pb-2">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">
              Project roles · {roles.length}
            </summary>
            <p className="mb-2 text-sm text-slate-600">
              These labels describe responsibilities. Project access and
              signatories are configured separately.
            </p>
            <ul className="flex flex-wrap gap-2">
              {roles.map((r) => (
                <li
                  key={r}
                  className="flex items-center gap-1 rounded-md border pl-2 text-sm"
                >
                  {r}
                  <button
                    type="button"
                    disabled={
                      disabled ||
                      steps.some(
                        (s) =>
                          s.responsibleRole === r || s.verificationRole === r,
                      )
                    }
                    aria-label={`Retire role ${r}`}
                    className="min-h-11 px-2 text-slate-600 disabled:opacity-40"
                    onClick={() =>
                      void run(
                        {
                          kind: "set-process-roles",
                          roles: roles.filter((v) => v !== r),
                        },
                        "Role retired from new assignments. Published sheets keep their recorded role.",
                      )
                    }
                  >
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="my-3 flex max-w-sm items-end gap-2"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  roles.some(
                    (r) => r.toLowerCase() === newRole.trim().toLowerCase(),
                  )
                ) {
                  setError("That project role already exists.");
                  return;
                }
                if (
                  await run(
                    {
                      kind: "set-process-roles",
                      roles: [...roles, newRole.trim()],
                    },
                    "Project role added.",
                  )
                )
                  setNewRole("");
              }}
            >
              <label className="grow text-sm">
                New project role
                <Input
                  value={newRole}
                  maxLength={80}
                  onChange={(e) => setNewRole(e.target.value)}
                />
              </label>
              <Button variant="outline" disabled={disabled || !newRole.trim()}>
                Add role
              </Button>
            </form>
          </details>
          <div className="grid gap-5 lg:grid-cols-[minmax(15rem,0.85fr)_minmax(19rem,1.15fr)]">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">Steps</h3>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={disabled || steps.length >= 500}
                  onClick={() => {
                    const id = crypto.randomUUID();
                    setSteps([
                      ...steps,
                      { id, requirement: "", required: true },
                    ]);
                    setUnassigned(false);
                    selectStep(id);
                  }}
                >
                  <Plus className="size-4" />
                  Add step
                </Button>
              </div>
              <div className="mt-2">
                <TagStepSuggestions
                  projectId={projectId}
                  level={level}
                  busy={disabled}
                  remaining={500 - steps.length}
                  onAccept={(suggestions) => {
                    if (
                      !suggestions.length ||
                      steps.length + suggestions.length > 500
                    )
                      return;
                    setSteps((rows) => [...rows, ...suggestions]);
                    setUnassigned(false);
                    setPreview(false);
                    setError("");
                    setStatus("");
                    selectStep(suggestions[0].id);
                  }}
                />
              </div>
              <label className="my-2 flex min-h-11 items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={unassigned}
                  onChange={(e) => setUnassigned(e.target.checked)}
                />
                Show unassigned roles only
              </label>
              <ol className="max-h-96 overflow-y-auto border-y">
                {steps.map(
                  (s, i) =>
                    (!unassigned || !s.responsibleRole) && (
                      <li key={s.id}>
                        <button
                          type="button"
                          className="flex min-h-12 w-full items-center gap-2 border-b px-2 py-2 text-left text-sm hover:bg-slate-50 aria-pressed:bg-blue-50 aria-pressed:text-blue-950"
                          aria-pressed={selected === s.id}
                          onClick={() => selectStep(s.id)}
                        >
                          <span className="w-6 shrink-0 tabular-nums text-slate-600">
                            {i + 1}
                          </span>
                          <span className="min-w-0 grow break-words font-medium">
                            {s.requirement || "Untitled step"}
                          </span>
                          <span className="shrink-0 text-xs text-slate-600">
                            {s.responsibleRole || "Assign role"}
                          </span>
                        </button>
                      </li>
                    ),
                )}
              </ol>
              {(!steps.length ||
                (unassigned && steps.every((s) => s.responsibleRole))) && (
                <p className="py-3 text-sm text-slate-600">
                  {steps.length
                    ? "Every step has a responsible role."
                    : "Add the first requirement for this level."}
                </p>
              )}
            </div>
            {selectedStep && (
              <fieldset
                disabled={disabled}
                className="min-w-0 space-y-3 rounded-lg bg-slate-50 p-4"
              >
                <h3
                  ref={editHeading}
                  tabIndex={-1}
                  className="scroll-mt-32 font-semibold"
                >
                  Edit step {steps.findIndex((s) => s.id === selected) + 1}
                </h3>
                <label className="block text-sm">
                  Step name
                  <Input
                    value={selectedStep.requirement}
                    onChange={(e) => edit({ requirement: e.target.value })}
                    maxLength={20000}
                  />
                </label>
                {selectedStep.sourceRef && (
                  <details className="border-y py-1 text-sm">
                    <summary className="min-h-11 cursor-pointer content-center">
                      Source · {selectedStep.sourceRef}
                    </summary>
                    {selectedStep.notes && (
                      <p className="mb-2 whitespace-pre-wrap break-words">
                        {selectedStep.notes}
                      </p>
                    )}
                  </details>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["responsibleRole", "verificationRole"] as const).map(
                    (key) => (
                      <label key={key} className="text-sm">
                        {key === "responsibleRole"
                          ? "Responsible role"
                          : "Verification role"}
                        <FieldSelect
                          className={select}
                          aria-label={
                            key === "responsibleRole"
                              ? "Responsible role"
                              : "Verification role"
                          }
                          value={selectedStep[key] ?? ""}
                          onValueChange={(selectedValue) =>
                            edit({ [key]: selectedValue || undefined })
                          }
                          options={[
                            {
                              value: "",
                              label:
                                key === "responsibleRole"
                                  ? "Assign role"
                                  : "No verifier",
                            },
                            ...[
                              ...new Set([
                                ...roles,
                                ...(selectedStep[key]
                                  ? [selectedStep[key]]
                                  : []),
                              ]),
                            ].map((r) => ({ value: r, label: r })),
                          ]}
                        />
                      </label>
                    ),
                  )}
                  {(["assigneeId", "verifierId"] as const).map((field) => (
                    <label key={field} className="text-sm">
                      {field === "assigneeId"
                        ? "Assigned member"
                        : "Verifying member"}
                      <FieldSelect
                        className={select}
                        aria-label={
                          field === "assigneeId"
                            ? "Assigned member"
                            : "Verifying member"
                        }
                        value={selectedStep[field] ?? ""}
                        onValueChange={(selectedValue) =>
                          edit({ [field]: selectedValue || undefined })
                        }
                        options={[
                          { value: "", label: "Select a member (optional)" },
                          ...users.map((u) => ({ value: u.id, label: u.name })),
                        ]}
                      />
                    </label>
                  ))}
                  <label className="text-sm">
                    Linked managed activity
                    <FieldSelect
                      className={select}
                      aria-label="Linked managed activity"
                      value={selectedStep.linkedActivityId ?? ""}
                      onValueChange={(selectedValue) =>
                        edit({ linkedActivityId: selectedValue || undefined })
                      }
                      options={[
                        { value: "", label: "Select an activity (optional)" },
                        ...schedule.map((s) => ({
                          value: s.activityId,
                          label: `${s.activityId} · ${s.name}`,
                        })),
                      ]}
                    />
                  </label>
                </div>
                {(selectedStep.assigneeId || selectedStep.verifierId) && (
                  <p className="text-sm text-slate-600">
                    A named worker opens this sheet through an assigned
                    equipment task.
                  </p>
                )}
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={selectedStep.required}
                    onChange={(e) => edit({ required: e.target.checked })}
                  />
                  Required answer
                </label>
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={!!selectedStep.evidenceRequired}
                    onChange={(e) =>
                      edit({ evidenceRequired: e.target.checked || undefined })
                    }
                  />
                  Require supporting evidence
                </label>
                <div className="flex flex-wrap gap-2 border-t pt-3">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={steps[0].id === selected}
                    onClick={() => move(-1)}
                  >
                    <ArrowUp className="size-4" />
                    Move up
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={steps.at(-1)?.id === selected}
                    onClick={() => move(1)}
                  >
                    <ArrowDown className="size-4" />
                    Move down
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const next = steps.filter((s) => s.id !== selected);
                      setSteps(next);
                      setSelected(next[0]?.id);
                    }}
                  >
                    <Trash2 className="size-4" />
                    Remove step
                  </Button>
                </div>
              </fieldset>
            )}
          </div>
        </>
      )}
      {published && (
        <div className="space-y-3 border-t pt-4">
          <Link
            className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-blue-700 underline"
            href={`/checksheets?projectId=${encodeURIComponent(projectId)}&templateId=${encodeURIComponent(published.id)}`}
          >
            <Check className="size-4" />
            Use revision {published.revision} on equipment
          </Link>
          {previous.length > 0 && (
            <details>
              <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">
                Previous revisions ({previous.length})
              </summary>
              {previous.map((t) => (
                <details key={t.revision} className="border-t py-2">
                  <summary className="min-h-11 cursor-pointer content-center text-sm">
                    Revision {t.revision} · {t.requirements.length} steps
                  </summary>
                  <ol className="list-decimal space-y-1 pl-5 text-sm">
                    {t.requirements.map((s) => (
                      <li key={s.id}>
                        {s.requirement} · {s.responsibleRole ?? "Unassigned"}
                      </li>
                    ))}
                  </ol>
                </details>
              ))}
            </details>
          )}
        </div>
      )}
    </div>
  );
}
