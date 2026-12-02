"use client";

import { FieldSelect } from "./ui/field-select";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FileCheck2, Upload, Plus, Trash2 } from "lucide-react";
import { LEVELS, type Asset, type Level } from "@/lib/commissioning";
import type { Attachment, Task, User } from "@/lib/domain";
import {
  canSignChecksheet,
  canWorkOnAsset,
  checksheetProgress,
  checksheetTemplateSchema,
  emptyChecksheetState,
  evidenceForStep,
  signatoryApplies,
  type ChecksheetCommand,
  type ChecksheetInstance,
  type ProjectChecksheetState,
  type SignatorySlot,
} from "@/lib/checksheets";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { InfoPopover } from "./InfoPopover";
import { applicableChecks } from "@/lib/tag-requirements";
import {
  canReviewChecksheetStep,
  canWorkOnTagDocuments,
  canEditTagDocumentSheet,
  isTagDocumentSheet,
  isTrackedTagDocumentStep,
  tagDocumentResponseStatus,
} from "@/lib/tag-document-progress";
import {
  raciApprovalReadiness,
  routedRaciEvidence,
} from "@/lib/equipment-raci";
import { TagDates } from "./TagDates";

const selectClass = "mt-1 min-h-11 min-w-0 w-full";
export type ChecksheetWorkspaceProps = {
  projectId: string;
  state?: ProjectChecksheetState;
  assets: Asset[];
  enabledLevels: Level[];
  users: User[];
  currentUser: User;
  tasks: Task[];
  attachments?: Attachment[];
  initialTemplateId?: string;
  initialSheetId?: string;
  initialStepId?: string;
  initialRole?: string;
  initialLevel?: string;
  busy?: boolean;
  onCommand: (command: ChecksheetCommand) => Promise<void>;
};
export function ChecksheetWorkspace({
  projectId,
  state,
  assets,
  enabledLevels,
  users,
  currentUser,
  tasks,
  attachments = [],
  initialTemplateId,
  initialSheetId,
  initialStepId,
  initialRole,
  initialLevel,
  busy,
  onCommand,
}: ChecksheetWorkspaceProps) {
  const data = state ?? emptyChecksheetState();
  const manage = currentUser.role !== "worker";
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [assetId, setAssetId] = useState("");
  const initialTemplate = data.templates.find(
    (t) => t.id === initialTemplateId,
  );
  const [templateId, setTemplateId] = useState(initialTemplate?.id ?? "");
  const [tagLevel, setTagLevel] = useState<string>(
    initialTemplate?.tagLevel ?? "",
  );
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(initialSheetId ?? "");
  const [roleFilter, setRoleFilter] = useState(initialRole ?? "");
  const [levelFilter, setLevelFilter] = useState(initialLevel ?? "");
  const [slots, setSlots] = useState<SignatorySlot[] | null>(null);
  const disabled = busy || pending;
  const editableSlots = slots ?? data.signatorySlots;
  const availableAssets = assets.filter((a) =>
    canWorkOnAsset(currentUser, a.id, tasks),
  );
  const sheetRows = data.sheets.filter((s) => {
    if (levelFilter && s.level !== levelFilter) return false;
    if (
      roleFilter &&
      !s.requirements.some((r) =>
        [
          r.responsibleRole,
          r.verificationRole,
          r.consultedRole,
          r.informedRole,
        ].includes(roleFilter),
      )
    )
      return false;
    const asset = assets.find((a) => a.id === s.assetId);
    return `${asset?.name ?? ""} ${s.templateName} ${s.assetId}`
      .toLowerCase()
      .includes(search.toLowerCase());
  });
  const nativeLevel = data.templates.find(
    (template) => template.id === templateId,
  )?.tagLevel;
  const assignableAssets = availableAssets.filter(
    (a) =>
      !nativeLevel ||
      (enabledLevels.includes(nativeLevel) &&
        a.levels.includes(nativeLevel) &&
        !data.sheets.some(
          (sheet) =>
            sheet.assetId === a.id &&
            sheet.level === nativeLevel &&
            sheet.templateId === templateId,
        )),
  );
  const active = sheetRows.find((s) => s.id === selected);
  const availableRoles = [
    ...new Set(
      data.sheets.flatMap((sheet) =>
        sheet.requirements
          .flatMap((r) => [
            r.responsibleRole,
            r.verificationRole,
            r.consultedRole,
            r.informedRole,
          ])
          .filter((r): r is string => !!r),
      ),
    ),
  ].sort();
  async function run(command: ChecksheetCommand) {
    setError("");
    setPending(true);
    try {
      await onCommand(command);
      return true;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message
          : "Could not save. Refresh the project and try again.",
      );
      return false;
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="space-y-6" aria-labelledby="checksheets-heading">
      <div className="flex items-center gap-1">
        <h2 id="checksheets-heading" className="text-xl font-semibold">
          Equipment checksheets
        </h2>
        <InfoPopover label="About equipment checksheets">
          <p>
            Associate a requirement template with specific equipment. Record
            answers and explicit results, then sign using the project’s
            configured signatories.
          </p>
        </InfoPopover>
      </div>
      {error && (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {error}
        </p>
      )}
      {pending && (
        <p role="status" className="text-sm text-slate-600">
          Saving checksheet changes…
        </p>
      )}
      {manage && (
        <details className="rounded-lg border border-slate-200 p-4">
          <summary className="min-h-11 cursor-pointer py-2 font-medium focus-visible:outline-2 focus-visible:outline-blue-700">
            Templates and signatories
          </summary>
          <div className="mt-5 space-y-6">
            <div>
              <div className="flex items-center gap-1">
                <h3 className="font-semibold">Requirement templates</h3>
                <InfoPopover label="About requirement templates">
                  <p>
                    Imported requirements begin without answers, results or
                    signatures. Importing a template does not create tasks or
                    equipment associations.
                  </p>
                </InfoPopover>
              </div>
              <ul className="mt-3 divide-y divide-slate-200">
                {data.templates.map((t) => (
                  <li key={t.id} className="py-3 text-sm">
                    <span className="font-medium">{t.name}</span>
                    <span className="ml-2 text-slate-600">
                      Revision {t.revision} · {t.requirements.length}{" "}
                      requirements
                    </span>
                  </li>
                ))}
              </ul>
              {!data.templates.length && (
                <p className="my-3 text-sm text-slate-600">
                  No requirement templates in this project.
                </p>
              )}
              <label
                aria-disabled={disabled}
                className="mt-3 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-sm font-medium hover:bg-slate-50 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-700 aria-disabled:cursor-default aria-disabled:opacity-50"
              >
                <Upload className="size-4" />
                Import template JSON
                <input
                  type="file"
                  accept=".json,application/json"
                  disabled={disabled}
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    setError("");
                    try {
                      if (file.size > 4 * 1024 * 1024)
                        throw new Error(
                          "Choose a template file smaller than 4 MiB.",
                        );
                      const raw: unknown = JSON.parse(await file.text());
                      const candidates = Array.isArray(raw)
                        ? raw
                        : raw && typeof raw === "object" && "templates" in raw
                          ? (raw as { templates: unknown }).templates
                          : [raw];
                      if (!Array.isArray(candidates))
                        throw new Error(
                          "The file must contain a templates array.",
                        );
                      const templates = candidates.map((t) =>
                        checksheetTemplateSchema.parse(t),
                      );
                      await run({ kind: "save-templates", templates });
                    } catch (err) {
                      setError(
                        err instanceof Error
                          ? err.message
                          : "Template file could not be read.",
                      );
                    }
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <form
              className="space-y-4 border-t border-slate-200 pt-5"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await run({
                    kind: "configure-signatories",
                    slots: editableSlots,
                  })
                )
                  setSlots(null);
              }}
            >
              <h3 className="font-semibold">Project signatories</h3>
              <p className="text-sm text-slate-600">
                Choose an existing project user for each signature. Leave the
                tag blank to use it across all levels. Changing this
                configuration invalidates existing signatures while retaining
                their history.
              </p>
              <ul className="divide-y divide-slate-200">
                {editableSlots.map((slot, index) => (
                  <li
                    key={slot.id}
                    className="grid gap-3 py-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem_auto] md:items-end"
                  >
                    <label className="text-sm">
                      Signature name
                      <Input
                        required
                        maxLength={150}
                        value={slot.label}
                        disabled={disabled}
                        onChange={(e) =>
                          setSlots(
                            editableSlots.map((s) =>
                              s.id === slot.id
                                ? { ...s, label: e.target.value }
                                : s,
                            ),
                          )
                        }
                        className="mt-1 min-h-11"
                      />
                    </label>
                    <label className="text-sm">
                      Project user
                      <FieldSelect
                        className={selectClass}
                        required={slot.roles.length === 0}
                        value={slot.userIds[0] ?? ""}
                        disabled={disabled}
                        onValueChange={(selectedValue) =>
                          setSlots(
                            editableSlots.map((s) =>
                              s.id === slot.id
                                ? {
                                    ...s,
                                    userIds: selectedValue
                                      ? [selectedValue]
                                      : [],
                                    roles: [],
                                  }
                                : s,
                            ),
                          )
                        }
                        options={[
                          { value: "", label: "Choose a user" },
                          ...users.map((u) => ({
                            value: u.id,
                            label: `${u.name} · ${u.role}`,
                          })),
                        ]}
                      />
                      {slot.roles.length > 0 && (
                        <span className="mt-1 block text-xs text-slate-600">
                          Existing role policy: {slot.roles.join(", ")}.
                          Choosing a user replaces it.
                        </span>
                      )}
                    </label>
                    <label className="text-sm">
                      Tag level
                      <FieldSelect
                        className={selectClass}
                        value={slot.level ?? ""}
                        disabled={disabled}
                        onValueChange={(selectedValue) =>
                          setSlots(
                            editableSlots.map((s) =>
                              s.id === slot.id
                                ? {
                                    ...s,
                                    level:
                                      (selectedValue as SignatorySlot["level"]) ||
                                      undefined,
                                  }
                                : s,
                            ),
                          )
                        }
                        options={[
                          { value: "", label: "All levels" },
                          ...LEVELS.map((l) => ({ value: l, label: l })),
                        ]}
                      />
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-11"
                      disabled={disabled}
                      aria-label={`Remove signature ${index + 1}`}
                      onClick={() =>
                        setSlots(editableSlots.filter((s) => s.id !== slot.id))
                      }
                    >
                      <Trash2 className="size-4" />
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
              {!editableSlots.length && (
                <p className="text-sm text-slate-600">
                  No signatories configured. No approval is inferred.
                </p>
              )}
              <div className="flex flex-wrap gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  disabled={disabled || editableSlots.length >= 50}
                  onClick={() =>
                    setSlots([
                      ...editableSlots,
                      {
                        id: crypto.randomUUID(),
                        label: "",
                        userIds: [],
                        roles: [],
                      },
                    ])
                  }
                >
                  <Plus className="size-4" />
                  Add signatory
                </Button>
                <Button type="submit" disabled={disabled} className="min-h-11">
                  Save signatories
                </Button>
              </div>
            </form>
          </div>
        </details>
      )}
      {manage && (
        <details
          className="border-y border-slate-200 py-2"
          open={initialTemplate ? true : undefined}
        >
          <summary className="min-h-11 cursor-pointer py-2 font-medium focus-visible:outline-2 focus-visible:outline-blue-700">
            Associate a checksheet
          </summary>
          {(!assets.length || !data.templates.length) && (
            <p className="pb-3 text-sm text-slate-600">
              {!assets.length
                ? "Add equipment in Assets before associating a checksheet."
                : "Import a requirement template in Templates and signatories first."}
            </p>
          )}
          <form
            className="grid gap-4 pb-4 pt-2 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_8rem_auto] md:items-end"
            onSubmit={async (e) => {
              e.preventDefault();
              const id = crypto.randomUUID();
              if (
                await run({
                  kind: "associate",
                  id,
                  assetId,
                  templateId,
                  level: (tagLevel as SignatorySlot["level"]) || undefined,
                })
              )
                setSelected(id);
            }}
          >
            <label className="min-w-0 text-sm">
              Equipment
              <FieldSelect
                aria-label="Equipment"
                required
                className={selectClass}
                value={assetId}
                disabled={disabled}
                onValueChange={setAssetId}
                options={[
                  { value: "", label: "Choose equipment" },
                  ...assignableAssets.map((a) => ({
                    value: a.id,
                    label: `${a.name} · ${a.equipmentType} · ${a.phase || "No phase"} · ${a.id}`,
                  })),
                ]}
              />
            </label>
            <label className="min-w-0 text-sm">
              Requirement template
              <FieldSelect
                aria-label="Requirement template"
                required
                className={selectClass}
                value={templateId}
                disabled={disabled}
                onValueChange={(selectedValue) => {
                  const template = data.templates.find(
                    (t) => t.id === selectedValue,
                  );
                  setTemplateId(selectedValue);
                  if (template?.tagLevel) {
                    setTagLevel(template.tagLevel);
                    setAssetId("");
                  }
                }}
                options={[
                  { value: "", label: "Choose a template" },
                  ...data.templates.map((t) => ({
                    value: t.id,
                    label: `${t.name} · ${t.revision}`,
                  })),
                ]}
              />
            </label>
            <label className="text-sm">
              Tag level
              <FieldSelect
                aria-label="Tag level"
                className={selectClass}
                value={tagLevel}
                disabled={disabled || !!nativeLevel}
                onValueChange={setTagLevel}
                options={[
                  { value: "", label: "No tag" },
                  ...LEVELS.map((l) => ({ value: l, label: l })),
                ]}
              />
            </label>
            <Button
              className="min-h-11"
              disabled={
                disabled || !assignableAssets.length || !data.templates.length
              }
            >
              <FileCheck2 className="size-4" />
              Associate checksheet
            </Button>
          </form>
          {nativeLevel && !assignableAssets.length && (
            <p className="pb-2 text-sm text-slate-600">
              Enable {nativeLevel} in the project and select equipment with that
              level. Equipment with a requirements sheet keeps its existing
              revision.
            </p>
          )}
        </details>
      )}
      <div className="space-y-3">
        <label className="block max-w-lg text-sm">
          Find an equipment checksheet
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Equipment name or template"
            className="mt-1 min-h-11"
          />
        </label>
        <p className="text-sm text-slate-600">
          {sheetRows.length} associated checksheet
          {sheetRows.length === 1 ? "" : "s"}
        </p>
        {data.sheets.length > 0 && (
          <div className="flex flex-wrap gap-3">
            <label className="text-sm">
              Filter by tag level
              <FieldSelect
                className={selectClass}
                value={levelFilter}
                onValueChange={setLevelFilter}
                options={[
                  { value: "", label: "All levels" },
                  ...LEVELS.map((l) => ({ value: l, label: l })),
                ]}
              />
            </label>
            <label className="text-sm">
              Filter by process role
              <FieldSelect
                className={selectClass}
                value={roleFilter}
                onValueChange={setRoleFilter}
                options={[
                  { value: "", label: "All roles" },
                  ...availableRoles.map((r) => ({ value: r, label: r })),
                ]}
              />
            </label>
          </div>
        )}
        <ul className="divide-y divide-slate-200">
          {sheetRows.map((s) => {
            const p = checksheetProgress(s);
            return (
              <li key={s.id}>
                <button
                  type="button"
                  aria-pressed={selected === s.id}
                  onClick={() => setSelected(s.id)}
                  className="flex min-h-14 w-full flex-wrap items-center justify-between gap-2 rounded-md px-3 py-3 text-left hover:bg-slate-50 aria-pressed:bg-blue-50 aria-pressed:text-blue-900 focus-visible:outline-2 focus-visible:outline-blue-700"
                >
                  <span className="min-w-0 break-words">
                    <span className="block font-medium">
                      {assets.find((a) => a.id === s.assetId)?.name ??
                        s.assetId}
                    </span>
                    <span className="text-sm text-slate-600">
                      {s.templateName} · {s.level ?? "No tag level"}
                    </span>
                  </span>
                  <span className="text-sm text-slate-600">
                    {p.answered}/{p.total} answered · {p.activeSignatures}{" "}
                    signatures
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {!sheetRows.length && (
          <p className="py-4 text-sm text-slate-600">
            {(search.trim() || roleFilter || levelFilter) && data.sheets.length
              ? "No checksheets match these filters."
              : manage
                ? "Associate a template with an equipment item to begin."
                : "No checksheets linked to your assigned equipment yet."}
          </p>
        )}
      </div>
      {active && (
        <SheetDetail
          key={active.id}
          sheet={active}
          initialStepId={
            active.id === initialSheetId ? initialStepId : undefined
          }
          projectId={projectId}
          slots={data.signatorySlots}
          asset={assets.find((a) => a.id === active.assetId)}
          user={currentUser}
          roleFilter={roleFilter}
          users={users}
          tasks={tasks}
          attachments={attachments}
          milestones={
            data.tagMilestones?.find(
              (m) => m.assetId === active.assetId && m.level === active.level,
            )?.values
          }
          disabled={!!disabled}
          run={run}
        />
      )}
    </section>
  );
}
function SheetDetail({
  projectId,
  sheet,
  initialStepId,
  slots,
  asset,
  user,
  users,
  roleFilter,
  tasks,
  attachments,
  milestones,
  disabled,
  run,
}: {
  projectId: string;
  sheet: ChecksheetInstance;
  initialStepId?: string;
  slots: SignatorySlot[];
  asset?: Asset;
  user: User;
  users: User[];
  roleFilter: string;
  tasks: Task[];
  attachments: Attachment[];
  milestones?: NonNullable<
    ProjectChecksheetState["tagMilestones"]
  >[number]["values"];
  disabled: boolean;
  run: (c: ChecksheetCommand) => Promise<boolean>;
}) {
  const progress = checksheetProgress(sheet);
  const checks = applicableChecks(sheet);
  const evidence = evidenceForStep(
    sheet.assetId,
    sheet.level,
    tasks,
    attachments,
  );
  const raci = sheet.raciAssignment;
  const documentSheet = isTagDocumentSheet(sheet);
  const ready = raci ? raciApprovalReadiness(sheet) : undefined;
  const native =
    documentSheet ||
    !!raci ||
    sheet.templateId.startsWith("fieldtrack-tag-requirements:");
  const StepContent = native ? "details" : "div";
  const equipmentTasks = tasks.filter(
    (t) =>
      t.cx?.assetId === sheet.assetId &&
      (!sheet.level || !t.cx.level || t.cx.level === sheet.level),
  );
  const documentEditable = canEditTagDocumentSheet(sheet, equipmentTasks);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const stepHeading = useRef<HTMLElement>(null);
  useEffect(() => {
    const target = stepHeading.current ?? detailHeading.current;
    target?.scrollIntoView({ block: "start" });
    target?.focus({ preventScroll: true });
  }, [initialStepId]);
  return (
    <section
      className="space-y-5 border-t border-slate-300 pt-6"
      aria-label="Selected checksheet"
    >
      <div>
        <h3
          ref={detailHeading}
          tabIndex={-1}
          className="scroll-mt-36 break-words text-lg font-semibold focus:outline-none"
        >
          {asset?.name ?? sheet.assetId} · {sheet.templateName}
        </h3>
        {documentSheet ? (
          <p className="mt-1 text-sm text-muted-foreground">
            Submit evidence for each document. A reviewer can approve it or
            return it for correction.
          </p>
        ) : (
          <p className="mt-1 text-sm text-slate-600">
            {sheet.configuredForTag
              ? "Selected checklist items"
              : `Revision ${sheet.templateRevision}`}{" "}
            · {progress.answered}/{progress.total} answered. Results and
            signatures are recorded separately.
          </p>
        )}
        {native && !documentSheet && (
          <p className="mt-2 font-medium">
            {checks.passed} of {checks.applicable} applicable checks passed ·{" "}
            {checks.excluded} N/A
          </p>
        )}
      </div>
      {raci && ready && (
        <section
          className="space-y-2 border-y border-slate-200 py-3"
          aria-label="RACI tag approval"
        >
          <h4 className="font-semibold">RACI tag approval</h4>
          <p className="text-sm">
            {sheet.raciApproval
              ? `Approved by ${sheet.raciApproval.name} · ${new Date(sheet.raciApproval.at).toLocaleDateString()}`
              : `${ready.completed} / ${ready.total} required steps cleared · Approver: ${users.find((u) => u.id === raci.approverId)?.name ?? (raci.approverId ? "Project member" : "Unassigned")}`}
          </p>
          {!sheet.raciApproval && raci.approverId === user.id && (
            <Button
              type="button"
              disabled={disabled || !ready.ready}
              onClick={() =>
                void run({ kind: "approve-raci-tag", sheetId: sheet.id })
              }
            >
              Approve {sheet.level} tag
            </Button>
          )}
          {!raci.approverId && (
            <p className="text-sm text-slate-600">
              An administrator can assign the final approver in the asset’s
              RACI.
            </p>
          )}
        </section>
      )}
      {sheet.level && native && !documentSheet && (
        <TagDates
          key={JSON.stringify(milestones)}
          values={milestones}
          admin={user.role === "admin"}
          sheetId={sheet.id}
          disabled={disabled}
          run={run}
        />
      )}
      <ol className="divide-y divide-slate-200">
        {sheet.requirements.map((step, index) => {
          if (
            roleFilter &&
            ![
              step.responsibleRole,
              step.verificationRole,
              step.consultedRole,
              step.informedRole,
            ].includes(roleFilter)
          )
            return null;
          const saved = sheet.responses.find((r) => r.stepId === step.id);
          const documentStep = isTrackedTagDocumentStep(sheet, step);
          const documentStatus = documentStep
            ? tagDocumentResponseStatus(saved)
            : undefined;
          const historicalDocument = documentStep && !documentEditable;
          const assignee = step.assigneeId
            ? (users.find((member) => member.id === step.assigneeId)?.name ??
              "Project member")
            : undefined;
          const responsible =
            [step.responsibleRole, assignee].filter(Boolean).join(" · ") ||
            "Unassigned";
          const canAnswer =
            !disabled &&
            !historicalDocument &&
            (!documentStep ||
              canWorkOnTagDocuments(sheet.assetId, sheet.level, user, tasks)) &&
            (raci
              ? step.assigneeId === user.id &&
                (!step.verificationRole || !!step.verifierId)
              : user.role !== "worker" ||
                !step.assigneeId ||
                step.assigneeId === user.id);
          const routedFile = routedRaciEvidence(sheet, user.id, step.id);
          const file = saved?.evidenceId
            ? evidence.find((item) => item.id === saved.evidenceId)
            : undefined;
          return (
            <li key={step.id} className={native ? "py-2" : "py-5"}>
              <StepContent
                open={native && step.id === initialStepId ? true : undefined}
              >
                {native && (
                  <summary
                    ref={step.id === initialStepId ? stepHeading : undefined}
                    className="min-h-11 cursor-pointer content-center scroll-mt-40 text-sm"
                  >
                    <strong>
                      {index + 1}. {step.requirement}
                    </strong>{" "}
                    ·{" "}
                    {documentStatus
                      ? documentReviewLabels[documentStatus]
                      : `${responsible} · ${saved?.result === "not-applicable" ? "N/A" : (saved?.result ?? (saved?.answer ? "Answered" : "To do"))}`}
                  </summary>
                )}
                <form
                  key={`${step.id}:${saved?.updatedAt ?? "new"}`}
                  className="space-y-3"
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const f = new FormData(e.currentTarget);
                    await run({
                      kind: "save-response",
                      sheetId: sheet.id,
                      stepId: step.id,
                      answer: String(f.get("answer") ?? ""),
                      evidenceId:
                        String(f.get("evidenceId") ?? "") || undefined,
                      result: (String(f.get("result") ?? "") || undefined) as
                        "passed" | "failed" | "not-applicable" | undefined,
                    });
                  }}
                >
                  {!native && (
                    <h4
                      ref={
                        step.id === initialStepId
                          ? (heading) => {
                              stepHeading.current = heading;
                            }
                          : undefined
                      }
                      tabIndex={step.id === initialStepId ? -1 : undefined}
                      className="max-w-prose scroll-mt-40 break-words font-medium"
                    >
                      {step.item ?? index + 1}. {step.requirement}
                    </h4>
                  )}
                  <p className="text-xs text-slate-600">
                    {documentStep
                      ? step.required
                        ? "Required document"
                        : "Optional document"
                      : step.required
                        ? "Required answer"
                        : "Optional answer"}
                    {step.equipment ? ` · ${step.equipment}` : ""}
                    {step.discipline ? ` · ${step.discipline}` : ""}
                  </p>
                  {native && !documentSheet && (
                    <p className="text-sm text-slate-700">
                      Responsible · {responsible}
                      {step.verificationRole
                        ? ` · Verify: ${step.verificationRole}`
                        : ""}
                      {raci && step.consultedRole
                        ? ` · Consulted: ${step.consultedRole}`
                        : ""}
                      {raci && step.informedRole
                        ? ` · Informed: ${step.informedRole}`
                        : ""}
                      {raci && step.verifierId
                        ? ` · Reviewer: ${users.find((u) => u.id === step.verifierId)?.name ?? "Project member"}`
                        : ""}
                      {step.linkedActivityId
                        ? ` · Schedule ${step.linkedActivityId}`
                        : ""}
                    </p>
                  )}
                  {raci && step.sourceResponsibility && (
                    <p className="text-sm">
                      Source responsibility · {step.sourceResponsibility}
                    </p>
                  )}
                  {raci &&
                    (!step.assigneeId ||
                      (step.verificationRole && !step.verifierId)) && (
                      <p className="text-sm text-amber-900">
                        An administrator must assign this step’s routing before
                        work can be recorded.
                      </p>
                    )}
                  {step.notes && (
                    <details>
                      <summary className="min-h-11 cursor-pointer py-2 text-sm text-slate-700 focus-visible:outline-2 focus-visible:outline-blue-700">
                        Requirement notes
                      </summary>
                      <p className="mt-2 max-w-prose whitespace-pre-wrap break-words text-sm text-slate-600">
                        {step.notes}
                      </p>
                    </details>
                  )}
                  {step.sourceRef && (
                    <p className="break-words text-xs text-slate-600">
                      Source: {step.sourceRef}
                    </p>
                  )}
                  {historicalDocument && (
                    <p className="text-sm text-muted-foreground">
                      This entry is part of the recorded tag history. Open
                      document review from the asset to prepare a new
                      submission.
                    </p>
                  )}
                  <label className="block text-sm">
                    {documentStep
                      ? "Submission note or reason for N/A"
                      : native
                        ? "Answer or reason for N/A"
                        : "Answer / observation"}
                    <Textarea
                      name="answer"
                      required={documentStep}
                      maxLength={10000}
                      defaultValue={saved?.answer ?? ""}
                      disabled={!canAnswer}
                      className="mt-1 min-h-24"
                    />
                  </label>
                  <div className="flex flex-wrap items-end gap-3">
                    <label className="min-w-48 text-sm">
                      {documentStep ? "Applicability" : "Recorded result"}
                      <FieldSelect
                        name="result"
                        defaultValue={
                          documentStep
                            ? saved?.result === "not-applicable"
                              ? "not-applicable"
                              : ""
                            : (saved?.result ?? "")
                        }
                        disabled={!canAnswer}
                        className={selectClass}
                        options={
                          documentStep
                            ? [
                                { value: "", label: "Applicable" },
                                {
                                  value: "not-applicable",
                                  label: "Request N/A",
                                },
                              ]
                            : [
                                { value: "", label: "No result recorded" },
                                { value: "passed", label: "Passed" },
                                { value: "failed", label: "Failed" },
                                {
                                  value: "not-applicable",
                                  label: "Not applicable",
                                },
                              ]
                        }
                      />
                    </label>
                    {(native || step.evidenceRequired || saved?.evidenceId) && (
                      <label className="min-w-0 text-sm">
                        {documentStep ? "Document evidence" : "Step evidence"}
                        {step.evidenceRequired
                          ? " (required for applicable answers)"
                          : ""}
                        <FieldSelect
                          name="evidenceId"
                          className={selectClass}
                          defaultValue={file?.id ?? ""}
                          disabled={!canAnswer}
                          options={[
                            { value: "", label: "Choose evidence" },
                            ...evidence.map((a) => ({
                              value: a.id,
                              label: a.name,
                            })),
                          ]}
                        />
                      </label>
                    )}
                    <Button
                      type="submit"
                      variant="outline"
                      disabled={!canAnswer}
                      className="min-h-11"
                    >
                      {documentStep ? "Submit for review" : "Save answer"}
                    </Button>
                  </div>
                  {(native || step.evidenceRequired) && (
                    <div className="flex flex-wrap gap-3 text-sm">
                      {file && (
                        <a
                          className="inline-flex min-h-11 items-center text-blue-700 underline"
                          href={`/api/attachments/${encodeURIComponent(file.id)}`}
                        >
                          Open {file.name}
                        </a>
                      )}
                      {!file && routedFile && (
                        <a
                          className="inline-flex min-h-11 items-center text-blue-700 underline"
                          href={`/api/attachments/${encodeURIComponent(routedFile)}?${new URLSearchParams({ projectId, sheet: sheet.id, step: step.id })}`}
                        >
                          Open submitted step evidence
                        </a>
                      )}
                      {equipmentTasks[0] && (
                        <Link
                          className="inline-flex min-h-11 items-center text-blue-700 underline"
                          href={`/tasks/${encodeURIComponent(equipmentTasks[0].id)}#test-evidence`}
                        >
                          Upload equipment evidence
                        </Link>
                      )}
                      {step.evidenceRequired && !equipmentTasks.length && (
                        <p className="text-slate-600">
                          Ask project management to associate a task with this
                          equipment to upload evidence.
                        </p>
                      )}
                    </div>
                  )}
                </form>
                {native && (step.verifierId || documentStep) && (
                  <div className="mt-3 border-t py-3 text-sm">
                    <p>
                      {documentStep ? "Document review" : "Step review"} ·{" "}
                      {saved?.review
                        ? `${saved.review.decision} · ${new Date(saved.review.at).toLocaleString()} · ${users.find((u) => u.id === saved.review?.by)?.name ?? "Project member"}`
                        : documentStatus
                          ? documentReviewLabels[documentStatus]
                          : "Awaiting review"}
                      {saved?.review?.note ? ` · ${saved.review.note}` : ""}
                    </p>
                    {!historicalDocument &&
                      canReviewChecksheetStep(sheet, step, user) &&
                      saved?.answer.trim() &&
                      (!documentStep || documentStatus !== "missing") && (
                        <form
                          className="mt-2 flex flex-wrap items-end gap-2"
                          onSubmit={async (e) => {
                            e.preventDefault();
                            const f = new FormData(e.currentTarget);
                            await run({
                              kind: "review-response",
                              sheetId: sheet.id,
                              stepId: step.id,
                              decision:
                                f.get("decision") === "accepted"
                                  ? "accepted"
                                  : "returned",
                              note: String(f.get("note") ?? ""),
                            });
                          }}
                        >
                          <label>
                            Review decision
                            <FieldSelect
                              name="decision"
                              className={selectClass}
                              required
                              defaultValue=""
                              options={[
                                { value: "", label: "Choose decision" },
                                {
                                  value: "accepted",
                                  label: documentStep
                                    ? "Approve submission"
                                    : "Accept step evidence / answer",
                                },
                                {
                                  value: "returned",
                                  label: "Return for correction",
                                },
                              ]}
                            />
                          </label>
                          <label>
                            Review note
                            <Input name="note" maxLength={1000} />
                          </label>
                          <Button
                            variant="outline"
                            className="min-h-11"
                            disabled={disabled}
                          >
                            Save review
                          </Button>
                        </form>
                      )}
                  </div>
                )}
              </StepContent>
            </li>
          );
        })}
      </ol>
      {!documentSheet && (
        <div className="border-t border-slate-200 pt-5">
          <h4 className="font-semibold">Signatures</h4>
          <p className="mt-1 text-sm text-slate-600">
            Signing records your identity and time. Editing an answer
            invalidates existing signatures; history is retained.
          </p>
          <ul className="mt-3 divide-y divide-slate-200">
            {slots
              .filter((slot) => signatoryApplies(slot, sheet))
              .map((slot) => {
                const signed = sheet.signatures.find(
                  (s) => s.slotId === slot.id && !s.invalidatedAt,
                );
                return (
                  <li
                    key={slot.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 break-words">
                      <p className="font-medium">{slot.label}</p>
                      <p className="text-sm text-slate-600">
                        {signed
                          ? `${signed.userName} · ${new Date(signed.signedAt).toLocaleString()}`
                          : "Unsigned"}
                      </p>
                    </div>
                    {!signed && canSignChecksheet(slot, user) && (
                      <div className="max-w-full space-y-1">
                        <Button
                          type="button"
                          className="min-h-11 max-w-full whitespace-normal text-left"
                          disabled={
                            disabled ||
                            (!!raci && !sheet.raciApproval) ||
                            progress.requiredAnswered < progress.requiredTotal
                          }
                          onClick={() =>
                            void run({
                              kind: "sign",
                              sheetId: sheet.id,
                              slotId: slot.id,
                            })
                          }
                        >
                          Sign as {user.name}
                        </Button>
                        {raci && !sheet.raciApproval && (
                          <p className="text-xs text-slate-600">
                            Awaiting the named tag approver.
                          </p>
                        )}
                        {progress.requiredAnswered < progress.requiredTotal && (
                          <p className="text-xs text-slate-600">
                            {progress.requiredTotal - progress.requiredAnswered}{" "}
                            required answers still missing.
                          </p>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
          </ul>
          {!slots.some((slot) => signatoryApplies(slot, sheet)) && (
            <p className="mt-3 text-sm text-slate-600">
              No signatories configured for this level.
            </p>
          )}
          {sheet.signatures.some((s) => s.invalidatedAt) && (
            <details className="mt-4">
              <summary className="min-h-11 cursor-pointer py-2 text-sm focus-visible:outline-2 focus-visible:outline-blue-700">
                Previous signatures
              </summary>
              <ul className="mt-2 space-y-2">
                {sheet.signatures
                  .filter((s) => s.invalidatedAt)
                  .map((sig, index) => (
                    <li
                      key={`${sig.slotId}:${sig.signedAt}:${index}`}
                      className="text-sm text-slate-600"
                    >
                      {sig.label} · {sig.userName} ·{" "}
                      {new Date(sig.signedAt).toLocaleString()} · invalidated:{" "}
                      {sig.invalidationReason}
                    </li>
                  ))}
              </ul>
            </details>
          )}
        </div>
      )}
    </section>
  );
}

const documentReviewLabels = {
  missing: "To submit",
  "in-review": "In review",
  approved: "Approved",
  returned: "Returned",
  "not-applicable": "N/A approved",
};
