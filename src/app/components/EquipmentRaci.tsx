"use client";
import { FieldSelect } from "./ui/field-select";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Copy, Plus } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import {
  commissioning,
  hasModule,
  type Asset,
  type Level,
} from "@/lib/commissioning";
import type { Project, User } from "@/lib/domain";
import {
  emptyChecksheetState,
  type ProjectChecksheetState,
  type ChecksheetCommand,
} from "@/lib/checksheets";
import {
  equipmentRaciDraftSchema,
  type EquipmentRaciDraft,
  type EquipmentRaciProfile,
} from "@/lib/equipment-raci";
import { RaciDraftEditor, raciSelect } from "./RaciDraftEditor";
import { Input } from "./ui/input";
import { Button } from "./ui/button";

const blank = (equipmentType = ""): EquipmentRaciDraft => ({
  equipmentType,
  tags: [],
});
const copyDraft = ({ equipmentType, tags }: EquipmentRaciDraft) => ({
  equipmentType,
  tags: structuredClone(tags),
});
const errors = (e: unknown) =>
  e instanceof Error
    ? e.message
    : "The change could not be saved. Reopen the current plan and try again.";
function validate(draft: EquipmentRaciDraft) {
  if (!draft.equipmentType.trim()) return "Enter an equipment type.";
  if (!draft.tags.length) return "Add at least one required tag.";
  for (const tag of draft.tags) {
    if (!tag.steps.length || tag.steps.some((s) => !s.requirement.trim()))
      return `Enter a requirement for each step in ${tag.level}.`;
    if (!tag.steps.some((s) => s.required))
      return `Select a required step in ${tag.level}, or remove the level.`;
  }
  return equipmentRaciDraftSchema.safeParse(draft).success
    ? ""
    : "Check the equipment name, roles and requirements before continuing.";
}
function PlanSummary({
  draft,
  users,
}: {
  draft: EquipmentRaciDraft;
  users: User[];
}) {
  const people = new Map(users.map((u) => [u.id, u.name]));
  return (
    <ul className="divide-y border-y text-sm">
      {draft.tags.map((tag) => {
        const required = tag.steps.filter((s) => s.required);
        const unrouted = required.filter(
          (s) => !s.assigneeId || (s.verificationRole && !s.verifierId),
        ).length;
        return (
          <li
            key={tag.level}
            className="grid gap-x-3 gap-y-1 py-2 sm:grid-cols-[4rem_1fr_1.2fr]"
          >
            <strong>{tag.level}</strong>
            <span>
              {required.length} required / {tag.steps.length}{" "}
              {tag.steps.length === 1 ? "step" : "steps"}
              {unrouted
                ? ` · ${unrouted} ${unrouted === 1 ? "needs" : "need"} an assignment`
                : ""}
            </span>
            <span>
              Approver · {people.get(tag.approverId ?? "") ?? "Unassigned"}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function DisabledRaciLevels({
  draft,
  enabledLevels,
  projectId,
}: {
  draft: EquipmentRaciDraft;
  enabledLevels: Level[];
  projectId: string;
}) {
  const disabled = draft.tags
    .filter((tag) => !enabledLevels.includes(tag.level))
    .map((tag) => tag.level);
  if (!disabled.length) return null;
  return (
    <p className="text-sm text-slate-700">
      Enable {disabled.join(", ")} before assigning this standard.{" "}
      <Link
        href={`/admin?projectId=${encodeURIComponent(projectId)}#commissioning-levels`}
        className="text-blue-700 underline"
      >
        Configure project levels
      </Link>
    </p>
  );
}

type AdminProps = {
  projectId: string;
  enabledLevels: Level[];
  state: ProjectChecksheetState;
  users: User[];
  assets: Asset[];
  onCommand: (c: ChecksheetCommand) => Promise<void>;
  busy: boolean;
};
export function EquipmentRaciAdmin({
  projectId,
  enabledLevels,
  state,
  users,
  assets,
  onCommand,
  busy,
}: AdminProps) {
  const profiles = state.equipmentRaci ?? [];
  const eligible = users.filter((u) => hasModule(u, "commissioning"));
  const [editing, setEditing] = useState<{
    id: string;
    revision: number;
    draft: EquipmentRaciDraft;
  }>();
  const [preview, setPreview] = useState(false);
  const [imported, setImported] = useState<EquipmentRaciDraft[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [importedFile, setImportedFile] = useState("");
  const [importChoice, setImportChoice] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState(false);
  const equipmentTypes = [
    ...new Set(assets.map((a) => a.equipmentType)),
  ].sort();
  function edit(draft: EquipmentRaciDraft, profile?: EquipmentRaciProfile) {
    setEditing({
      id: profile?.id ?? crypto.randomUUID(),
      revision: profile?.revision ?? 0,
      draft: copyDraft(draft),
    });
    setPreview(false);
    setError("");
    setMessage("");
  }
  async function importWorkbook(file: File) {
    setReading(true);
    setError("");
    setWarnings([]);
    setImported([]);
    setImportedFile("");
    setImportChoice("");
    setMessage("");
    try {
      const { readEquipmentRaciWorkbook } =
        await import("@/lib/equipment-raci-xlsx");
      const result = await readEquipmentRaciWorkbook(file);
      setImported(result.profiles);
      setImportedFile(file.name);
      setWarnings(result.warnings);
      setMessage(
        `${result.profiles.length} equipment standards available for review.`,
      );
    } catch (e) {
      setError(errors(e));
    } finally {
      setReading(false);
    }
  }
  async function publish() {
    if (!editing) return;
    const problem = validate(editing.draft);
    if (problem) {
      setError(problem);
      return;
    }
    if (!preview) {
      setPreview(true);
      setError("");
      return;
    }
    try {
      await onCommand({
        kind: "publish-equipment-raci",
        profileId: editing.id,
        expectedRevision: editing.revision,
        draft: editing.draft,
      });
      setMessage(`Published ${editing.draft.equipmentType}.`);
      setEditing(undefined);
      setPreview(false);
      setError("");
    } catch (e) {
      setError(errors(e));
    }
  }
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="block min-w-0 flex-1 text-sm font-medium">
          Published equipment standards
          <FieldSelect
            className={raciSelect}
            value={
              editing && profiles.some((p) => p.id === editing.id)
                ? editing.id
                : ""
            }
            disabled={busy}
            onValueChange={(selectedValue) => {
              const p = profiles.find((i) => i.id === selectedValue);
              if (p) edit(p, p);
            }}
            options={[
              {
                value: "",
                label: profiles.length
                  ? "Choose a standard to edit"
                  : "No published standards",
              },
              ...profiles.map((p) => ({
                value: p.id,
                label: `${p.equipmentType} · r${p.revision}`,
              })),
            ]}
          />
        </label>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={() => edit(blank())}
        >
          <Plus />
          New equipment type
        </Button>
        {editing && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => edit({ ...editing.draft, equipmentType: "" })}
          >
            <Copy />
            Copy as new type
          </Button>
        )}
      </div>
      <details className="border-y border-slate-200">
        <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-sm">
          Import responsibility matrix (.xlsx)
        </summary>
        <div className="space-y-2 pb-3 text-sm">
          <label className="block">
            Choose the equipment responsibility workbook
            <Input
              type="file"
              accept=".xlsx"
              className="mt-1 max-w-lg"
              disabled={reading || busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void importWorkbook(file);
              }}
            />
          </label>
          {reading && <p role="status">Reading workbook…</p>}
          {importedFile && (
            <p className="break-words">
              Loaded {importedFile} · {imported.length} equipment{" "}
              {imported.length === 1 ? "standard" : "standards"}
            </p>
          )}
          {imported.length > 0 && (
            <label className="block max-w-2xl">
              Equipment to review
              <FieldSelect
                className={raciSelect}
                value={importChoice}
                onValueChange={(selectedValue) => {
                  setImportChoice(selectedValue);
                  if (selectedValue === "") return;
                  const candidate = imported[Number(selectedValue)];
                  edit(
                    candidate,
                    profiles.find(
                      (p) =>
                        p.equipmentType.toLowerCase() ===
                        candidate.equipmentType.toLowerCase(),
                    ),
                  );
                }}
                options={[
                  { value: "", label: "Choose equipment from the workbook" },
                  ...imported.map((p, i) => ({
                    value: String(i),
                    label: p.equipmentType,
                  })),
                ]}
              />
            </label>
          )}
          {warnings.length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-slate-700">
              {warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
        </div>
      </details>
      {editing && (
        <fieldset disabled={busy} className="min-w-0 space-y-4">
          <h2 className="text-lg font-semibold">
            {preview
              ? "Review equipment standard"
              : editing.revision
                ? `Edit revision ${editing.revision}`
                : "Equipment standard"}
          </h2>
          {preview ? (
            <>
              <p className="text-sm">
                {editing.draft.equipmentType} · Revision {editing.revision + 1}.
                Assigned sheets keep their current revision.
              </p>
              <PlanSummary draft={editing.draft} users={eligible} />
              <DisabledRaciLevels
                draft={editing.draft}
                enabledLevels={enabledLevels}
                projectId={projectId}
              />
            </>
          ) : (
            <RaciDraftEditor
              key={editing.id}
              state={state}
              users={eligible}
              equipmentTypes={equipmentTypes}
              draft={editing.draft}
              onChange={(draft) => {
                setEditing({ ...editing, draft });
                setError("");
              }}
            />
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" onClick={() => void publish()}>
              {preview ? "Publish equipment standard" : "Review standard"}
            </Button>
            {preview && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setPreview(false)}
              >
                Back to editing
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setEditing(undefined);
                setPreview(false);
                setError("");
              }}
            >
              Cancel
            </Button>
          </div>
        </fieldset>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-slate-700">
          {message}
        </p>
      )}
    </section>
  );
}

type PlanMode = "standard" | "custom";
export function AssetRaciPanel({
  project,
  asset,
}: {
  project: Project;
  asset: Asset;
}) {
  const app = useApp(),
    state = commissioning(project),
    sheets = state.checksheets ?? emptyChecksheetState();
  const profiles = sheets.equipmentRaci ?? [];
  const assigned = sheets.sheets.filter(
    (s) => s.assetId === asset.id && !!s.raciAssignment,
  );
  const [mode, setMode] = useState<PlanMode>();
  const [selected, setSelected] = useState("");
  const [draft, setDraft] = useState<EquipmentRaciDraft>(() =>
    blank(asset.equipmentType),
  );
  const [version, setVersion] = useState(state.version);
  const [baseRevision, setBaseRevision] = useState<number>();
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const members = new Set(
    app.memberships
      .filter((m) => m.projectId === project.id)
      .map((m) => m.userId),
  );
  const users = app.users.filter(
    (u) => members.has(u.id) && hasModule(u, "commissioning"),
  );
  const admin = app.currentUser.role === "admin";
  const disabled = busy || !app.isOnline;
  const adminHref = `/checksheets?projectId=${encodeURIComponent(project.id)}&view=raci`;
  function currentDraft(): EquipmentRaciDraft {
    return {
      equipmentType: asset.equipmentType,
      tags: assigned.map((s) => ({
        level: s.level!,
        steps: structuredClone(s.requirements),
        approverId: s.raciAssignment?.approverId,
      })),
    };
  }
  function choose(id: string) {
    const p = profiles.find((prof) => prof.id === id);
    setSelected(id);
    setBaseRevision(p?.revision);
    setDraft(p ? copyDraft(p) : currentDraft());
    setPreview(false);
    setError("");
  }
  function open(next: PlanMode) {
    setVersion(state.version);
    setMode(next);
    setMessage("");
    setError("");
    const match = profiles.find(
      (p) =>
        p.equipmentType.toLowerCase() === asset.equipmentType.toLowerCase(),
    );
    choose(next === "custom" && assigned.length ? "" : (match?.id ?? ""));
  }
  async function apply() {
    if (!mode) return;
    if (mode === "standard" && (!selected || !baseRevision)) {
      setError("Choose a published equipment standard.");
      return;
    }
    const problem = validate(draft);
    if (problem) {
      setError(problem);
      return;
    }
    const unavailable = draft.tags.filter(
      (t) => !state.config.levels.includes(t.level),
    );
    if (unavailable.length) {
      setError(
        `Enable ${unavailable.map((t) => t.level).join(", ")} in project setup before applying these tags.`,
      );
      return;
    }
    if (!preview) {
      setPreview(true);
      setError("");
      return;
    }
    const source =
      selected && baseRevision
        ? { profileId: selected, revision: baseRevision }
        : undefined;
    const plan =
      mode === "standard"
        ? { mode, profile: source! }
        : { mode, draft, profile: source };
    setBusy(true);
    try {
      await app.mutate(
        `/api/projects/${encodeURIComponent(project.id)}/checksheets`,
        {
          method: "PATCH",
          body: JSON.stringify({
            version,
            reason: `Apply ${mode} equipment RACI to ${asset.id}`,
            command: { kind: "apply-equipment-raci", assetId: asset.id, plan },
          }),
        },
      );
      setMode(undefined);
      setPreview(false);
      setError("");
      setMessage("Equipment RACI saved.");
    } catch (e) {
      setError(errors(e));
    } finally {
      setBusy(false);
    }
  }
  const supplied = new Set(draft.tags.map((t) => t.level));
  const otherLevels = asset.levels.filter((l) => !supplied.has(l));
  const previousSheets = sheets.sheets.filter(
    (s) =>
      s.assetId === asset.id &&
      s.level &&
      supplied.has(s.level) &&
      !s.raciAssignment,
  );
  return (
    <section
      className="min-w-0 space-y-3 border-t border-slate-200 pt-4"
      aria-label="Equipment RACI"
    >
      <h3 className="font-semibold">Equipment RACI</h3>
      {assigned.length ? (
        <ul className="divide-y border-y text-sm">
          {assigned.map((s) => (
            <li key={s.id}>
              <Link
                className="flex min-h-11 flex-wrap items-center justify-between gap-2 py-1 text-blue-800 underline"
                href={`/checksheets?projectId=${encodeURIComponent(project.id)}&sheet=${encodeURIComponent(s.id)}`}
              >
                <span>
                  {s.level} ·{" "}
                  {s.raciAssignment!.mode === "standard"
                    ? "Standard"
                    : "Custom"}{" "}
                  · {s.requirements.length}{" "}
                  {s.requirements.length === 1 ? "step" : "steps"}
                </span>
                <span className="inline-flex items-center gap-1">
                  {s.raciApproval ? "Approved" : "Open checklist"}
                  <ArrowUpRight className="size-4" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600">No equipment RACI assigned.</p>
      )}
      {admin && !mode && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => open("standard")}
          >
            Apply standard RACI
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={disabled}
            onClick={() => open("custom")}
          >
            Custom RACI
          </Button>
          <Link
            className="inline-flex min-h-10 items-center text-sm text-blue-700 underline"
            href={adminHref}
          >
            Manage equipment standards
          </Link>
        </div>
      )}
      {admin && mode && (
        <fieldset className="min-w-0 space-y-4" disabled={disabled}>
          <h4 className="text-base font-semibold">
            {preview
              ? "Review tag assignment"
              : mode === "standard"
                ? "Apply standard RACI"
                : "Custom RACI"}
          </h4>
          {!preview && (
            <label className="block max-w-xl text-sm">
              {mode === "standard" ? "Equipment standard" : "Start from"}
              <FieldSelect
                className={raciSelect}
                value={selected}
                onValueChange={(selectedValue) => choose(selectedValue)}
                options={[
                  {
                    value: "",
                    label:
                      mode === "standard"
                        ? "Choose a published standard"
                        : assigned.length
                          ? "Current asset RACI"
                          : "Empty custom plan",
                  },
                  ...profiles.map((p) => ({
                    value: p.id,
                    label: `${p.equipmentType} · r${p.revision}`,
                  })),
                ]}
              />
            </label>
          )}
          {!preview && mode === "standard" && !profiles.length && (
            <Link
              className="inline-flex items-center min-h-10 text-sm text-blue-700 underline"
              href={adminHref}
            >
              Create the first equipment standard
            </Link>
          )}
          {!preview && mode === "custom" ? (
            <RaciDraftEditor
              key={selected || asset.id}
              draft={draft}
              users={users}
              onChange={setDraft}
              state={sheets}
            />
          ) : (
            (mode === "custom" || selected) && (
              <PlanSummary draft={draft} users={users} />
            )
          )}
          <DisabledRaciLevels
            draft={draft}
            enabledLevels={state.config.levels}
            projectId={project.id}
          />
          {preview && (
            <div className="space-y-1 text-sm text-slate-700">
              <p>
                {asset.name} · {draft.tags.map((t) => t.level).join(", ")}. Each
                tag requires the named approver’s sign-off.
              </p>
              {otherLevels.length > 0 && (
                <p>Other required tags retained · {otherLevels.join(", ")}</p>
              )}
              {previousSheets.length > 0 && (
                <p>
                  {previousSheets.length} existing checksheet(s) retain their
                  records. These RACI checklists start separately.
                </p>
              )}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              disabled={mode === "standard" && !selected}
              onClick={() => void apply()}
            >
              {preview ? "Confirm RACI assignment" : "Review assignment"}
            </Button>
            {preview && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setPreview(false)}
              >
                Back to editing
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setMode(undefined);
                setError("");
              }}
            >
              Cancel
            </Button>
          </div>
        </fieldset>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="text-sm text-slate-700">
          {message}
        </p>
      )}
    </section>
  );
}
