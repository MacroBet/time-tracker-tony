"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { LEVELS, type Level } from "@/lib/commissioning";
import type { User } from "@/lib/domain";
import type { EquipmentRaciDraft } from "@/lib/equipment-raci";
import type {
  ChecksheetRequirement,
  ProjectChecksheetState,
} from "@/lib/checksheets";
import { publishedTagTemplate } from "@/lib/tag-requirements";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

export const raciSelect = "field-select mt-1 min-h-10 w-full";
const roleFields = [
  ["responsibleRole", "Responsible role (R)"],
  ["verificationRole", "Accountable / review role (A)"],
  ["consultedRole", "Consulted (C)"],
  ["informedRole", "Informed (I)"],
] as const;
const newStep = (): ChecksheetRequirement => ({
  id: crypto.randomUUID(),
  requirement: "",
  required: true,
});

function PersonSelect({
  label,
  value,
  users,
  onChange,
}: {
  label: string;
  value?: string;
  users: User[];
  onChange: (value: string | undefined) => void;
}) {
  return (
    <label className="block min-w-0 text-sm">
      {label}
      <select
        className={raciSelect}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value || undefined)}
      >
        <option value="">Unassigned</option>
        {users.map((person) => (
          <option key={person.id} value={person.id}>
            {person.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function RaciDraftEditor({
  draft,
  onChange,
  users,
  state,
  equipmentTypes,
}: {
  draft: EquipmentRaciDraft;
  onChange: (draft: EquipmentRaciDraft) => void;
  users: User[];
  state: ProjectChecksheetState;
  equipmentTypes?: string[];
}) {
  const [level, setLevel] = useState<Level>(draft.tags[0]?.level ?? "L1");
  const [stepId, setStepId] = useState<string>();
  const [sourceGroup, setSourceGroup] = useState("");
  const tag = draft.tags.find((t) => t.level === level);
  const step = tag?.steps.find((s) => s.id === stepId) ?? tag?.steps[0];
  const party = (row: ChecksheetRequirement) =>
    row.responsibleRole || row.sourceResponsibility;
  const groups = [
    ...new Set(
      draft.tags
        .flatMap((t) => t.steps.map(party))
        .filter((v): v is string => !!v),
    ),
  ].sort();
  const published = publishedTagTemplate(state, level);
  const patchTag = (patch: Partial<EquipmentRaciDraft["tags"][number]>) =>
    onChange({
      ...draft,
      tags: draft.tags.map((t) => (t.level === level ? { ...t, ...patch } : t)),
    });
  const patchStep = (patch: Partial<ChecksheetRequirement>) =>
    patchTag({
      steps: tag!.steps.map((s) => (s === step ? { ...s, ...patch } : s)),
    });
  function addLevel(steps: ChecksheetRequirement[]) {
    onChange({ ...draft, tags: [...draft.tags, { level, steps }] });
    setStepId(steps[0]?.id);
  }
  function routeGroup(personId: string | undefined) {
    if (!sourceGroup || !personId) return;
    onChange({
      ...draft,
      tags: draft.tags.map((t) => ({
        ...t,
        steps: t.steps.map((s) =>
          party(s) === sourceGroup && !s.assigneeId
            ? { ...s, assigneeId: personId }
            : s,
        ),
      })),
    });
  }
  return (
    <div className="space-y-4">
      <label className="block max-w-2xl text-sm font-medium">
        Equipment type
        <Input
          value={draft.equipmentType}
          maxLength={150}
          className="mt-1"
          list="raci-equipment-types"
          onChange={(e) =>
            onChange({ ...draft, equipmentType: e.target.value })
          }
        />
        {equipmentTypes && (
          <datalist id="raci-equipment-types">
            {equipmentTypes.map((t) => (
              <option key={t} value={t} />
            ))}
          </datalist>
        )}
      </label>
      {groups.length > 0 && (
        <details className="border-y border-slate-200">
          <summary className="min-h-10 cursor-pointer py-2 text-sm font-medium">
            Assign people by responsibility
          </summary>
          <div className="grid gap-3 pb-3 sm:grid-cols-2">
            <label className="text-sm">
              Source party or responsible role
              <select
                className={raciSelect}
                value={sourceGroup}
                onChange={(e) => setSourceGroup(e.target.value)}
              >
                <option value="">Choose a responsibility</option>
                {groups.map((g) => (
                  <option key={g}>{g}</option>
                ))}
              </select>
            </label>
            <PersonSelect
              label="Fill unassigned matching steps across all tags"
              users={users}
              onChange={routeGroup}
            />
          </div>
        </details>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-40 text-sm font-medium">
          Tag to configure
          <select
            className={raciSelect}
            value={level}
            onChange={(e) => {
              setLevel(e.target.value as Level);
              setStepId(undefined);
            }}
          >
            {LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
                {draft.tags.some((t) => t.level === l) ? " · Required" : ""}
              </option>
            ))}
          </select>
        </label>
        {tag ? (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              onChange({ ...draft, tags: draft.tags.filter((t) => t !== tag) })
            }
          >
            Remove {level} from plan
          </Button>
        ) : (
          <>
            <Button
              type="button"
              variant="outline"
              onClick={() => addLevel([newStep()])}
            >
              <Plus /> Add {level} checklist
            </Button>
            {published && (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  addLevel(structuredClone(published.requirements))
                }
              >
                Use published {level} steps
              </Button>
            )}
          </>
        )}
      </div>
      {tag && (
        <div className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <PersonSelect
              label={level + " final tag approver"}
              users={users}
              value={tag.approverId}
              onChange={(approverId) => patchTag({ approverId })}
            />
            <label className="block min-w-0 text-sm">
              Checklist step
              <select
                className={raciSelect}
                value={step?.id ?? ""}
                onChange={(e) => setStepId(e.target.value)}
              >
                {tag.steps.map((s, i) => (
                  <option key={s.id} value={s.id}>
                    {i + 1}. {s.requirement || "New step"}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {step && (
            <div className="space-y-3 border-y border-slate-200 py-3">
              <label className="block text-sm font-medium">
                Requirement
                <Textarea
                  rows={2}
                  className="mt-1 min-h-14"
                  value={step.requirement}
                  maxLength={20000}
                  onChange={(e) => patchStep({ requirement: e.target.value })}
                />
              </label>
              {step.sourceResponsibility && (
                <p className="break-words text-sm text-slate-700">
                  Source responsibility ·{" "}
                  <strong>{step.sourceResponsibility}</strong>
                </p>
              )}
              {step.sourceRef && (
                <p className="break-words text-xs text-slate-600">
                  {step.sourceRef}
                </p>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {roleFields.map(([key, label]) => (
                  <label key={key} className="text-sm">
                    {label}
                    <Input
                      className="mt-1"
                      maxLength={80}
                      value={step[key] ?? ""}
                      onChange={(e) =>
                        patchStep({ [key]: e.target.value || undefined })
                      }
                    />
                  </label>
                ))}
                <PersonSelect
                  label="Person responsible for the answer"
                  value={step.assigneeId}
                  users={users}
                  onChange={(assigneeId) => patchStep({ assigneeId })}
                />
                <PersonSelect
                  label="Person accountable for review"
                  value={step.verifierId}
                  users={users}
                  onChange={(verifierId) => patchStep({ verifierId })}
                />
              </div>
              <div className="flex flex-wrap items-center gap-x-6 text-sm">
                <label className="inline-flex min-h-10 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={step.required}
                    onChange={(e) => patchStep({ required: e.target.checked })}
                  />
                  Required step
                </label>
                <label className="inline-flex min-h-10 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={!!step.evidenceRequired}
                    onChange={(e) =>
                      patchStep({ evidenceRequired: e.target.checked })
                    }
                  />
                  Evidence required
                </label>
              </div>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const added = newStep();
                patchTag({ steps: [...tag.steps, added] });
                setStepId(added.id);
              }}
            >
              <Plus />
              Add step
            </Button>
            {step && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  patchTag({ steps: tag.steps.filter((s) => s !== step) });
                  setStepId(undefined);
                }}
              >
                <X />
                Remove step
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
