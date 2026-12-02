"use client";

import { FieldSelect } from "./ui/field-select";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  LEVELS,
  type Level,
  type DocumentRequirements,
} from "@/lib/commissioning";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type Draft = NonNullable<DocumentRequirements[Level]>[number] & {
  level: Level;
};

const starterDocuments: Partial<Record<Level, readonly string[]>> = {
  L2: [
    "L2B RAMS Approved",
    "Sec Inj Testing",
    "Breaker Settings Report",
    "BMS P2G Testing",
    "L2 Test Equipment Calibration Certs",
    "Torque Report",
    "As Built Drawings",
    "Bus-Bar/LV Cable Dead Testing Complete",
    "HV Cable Pressure Test Complete",
    "Control Cable/Comms Cable Tested",
    "Mech Pressure Testing Complete",
    "Flushing Complete",
    "Water Quality Report",
    "Asset L2 ACC Checklist Complete",
    "Asset Vendor Dead Testing Complete",
    "Panel White Gloved",
    "Room Ready Checklist",
  ],
  L3: [
    "SOO Approved",
    "L3 CX Rams Approved",
    "Install & Start Up Docs",
    "L3 Vendor CX Complete",
    "BMS PTG Complete",
    "CHW TAB",
    "HVAC TAB",
    "LV Cable Live Testing Complete",
    "Thermal Monitoring Checklist",
    "L3 Test Equipment Calibration Certs",
    "Asset L3 ACC Checklist Complete",
  ],
};
const titleKey = (title: string) =>
  title.trim().replace(/\s+/g, " ").toLowerCase();

export function DocumentRequirementsEditor({
  initial = {},
  defaultLevel = "L1",
  phases = [],
  disabled,
}: {
  initial?: DocumentRequirements;
  defaultLevel?: Level;
  phases?: string[];
  disabled: boolean;
}) {
  const [rows, setRows] = useState<Draft[]>(() =>
    LEVELS.flatMap((level) =>
      (initial[level] ?? []).map((item) => ({ ...item, level })),
    ),
  );
  const [level, setLevel] = useState<Level>(
    () =>
      LEVELS.find((item) => initial[item]?.length) ??
      (starterDocuments[defaultLevel] ? defaultLevel : "L2"),
  );
  const [notice, setNotice] = useState("");
  const values: DocumentRequirements = {};
  for (const { level: rowLevel, ...item } of rows) {
    (values[rowLevel] ??= []).push(item);
  }
  const visible = rows.filter((row) => row.level === level);
  const preset = starterDocuments[level] ?? [];
  const existingTitles = new Set(visible.map((row) => titleKey(row.title)));
  const missingPreset = preset.filter(
    (title) => !existingTitles.has(titleKey(title)),
  );
  const remaining = 50 - visible.length;
  const phaseOptions = Array.from(
    new Set([
      ...phases,
      ...rows.flatMap((row) => (row.phase ? [row.phase] : [])),
    ]),
  ).sort();

  function edit(id: string, patch: Partial<Draft>) {
    setRows((current) =>
      current.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  }
  function chooseLevel(next: Level) {
    if (visible.some((row) => !row.title.trim())) {
      setNotice("Enter a name for each custom column or remove the empty row.");
      return;
    }
    setNotice("");
    setLevel(next);
  }
  function addPreset() {
    const next = missingPreset.slice(0, remaining).map((title) => ({
      id: crypto.randomUUID(),
      title,
      required: true,
      level,
    }));
    setRows((current) => [...current, ...next]);
    setNotice(
      `${next.length} ${level} default ${next.length === 1 ? "column" : "columns"} added to the draft.`,
    );
  }

  return (
    <details id="document-columns" className="scroll-mt-24 border-t pt-4" open>
      <summary className="min-h-11 cursor-pointer content-center font-semibold">
        Document columns
      </summary>
      <fieldset disabled={disabled} className="mt-2 min-w-0 space-y-4">
        <legend className="sr-only">Project document columns</legend>
        <p className="max-w-prose text-sm text-muted-foreground">
          Required documents count toward progress. Optional documents stay
          visible in the tracker.
        </p>
        <input
          type="hidden"
          name="documentRequirements"
          value={JSON.stringify(values)}
        />
        <div className="flex flex-wrap items-end gap-3">
          <label className="min-w-32 text-sm font-medium">
            Tag level
            <FieldSelect
              aria-label="Document column tag level"
              className="mt-1 h-11 w-full"
              value={level}
              onValueChange={(next) => chooseLevel(next as Level)}
              options={LEVELS.map((item) => ({
                value: item,
                label: item,
              }))}
            />
          </label>
          {preset.length > 0 && (
            <Button
              type="button"
              variant="outline"
              disabled={remaining === 0 || !missingPreset.length}
              onClick={addPreset}
            >
              <Plus aria-hidden="true" />
              Add {level} defaults
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            disabled={remaining === 0}
            onClick={() => {
              const id = crypto.randomUUID();
              setRows((current) => [
                ...current,
                { id, level, title: "", required: true },
              ]);
              setNotice("");
              requestAnimationFrame(() =>
                document.getElementById(`document-column-${id}`)?.focus(),
              );
            }}
          >
            <Plus aria-hidden="true" />
            Add custom column
          </Button>
        </div>
        {preset.length > 0 && missingPreset.length > 0 && (
          <details className="border-y">
            <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">
              Preview {missingPreset.length} available {level} default{" "}
              {missingPreset.length === 1 ? "column" : "columns"}
            </summary>
            <ul className="grid gap-x-6 gap-y-1 pb-3 text-sm text-muted-foreground sm:grid-cols-2">
              {missingPreset.map((title) => (
                <li className="break-words" key={title}>
                  {title}
                </li>
              ))}
            </ul>
          </details>
        )}
        {notice && (
          <p role="status" className="text-sm text-muted-foreground">
            {notice}
          </p>
        )}
        {visible.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No {level} document columns configured.
          </p>
        )}
        {visible.length > 0 && (
          <ul className="divide-y border-y">
            {visible.map((row, index) => (
              <li
                key={row.id}
                className="grid gap-x-3 gap-y-2 py-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1.9fr)_minmax(8rem,1fr)_6rem_auto_auto] sm:items-end"
              >
                <label className="min-w-0 text-sm sm:col-span-2 xl:col-span-1">
                  Column title
                  <Input
                    id={`document-column-${row.id}`}
                    className="mt-1 h-11"
                    aria-label={`Document ${index + 1} name`}
                    maxLength={200}
                    required
                    value={row.title}
                    onChange={(event) =>
                      edit(row.id, { title: event.target.value })
                    }
                  />
                </label>
                <label className="min-w-0 text-sm">
                  Phase
                  <FieldSelect
                    aria-label={`Document ${index + 1} phase`}
                    className="mt-1 h-11 w-full"
                    value={row.phase ?? ""}
                    onValueChange={(selectedValue) =>
                      edit(row.id, { phase: selectedValue || undefined })
                    }
                    options={[
                      { value: "", label: "All phases" },
                      ...phaseOptions.map((phase) => ({
                        value: phase,
                        label: phase,
                      })),
                    ]}
                  />
                </label>
                <label className="min-w-0 text-sm">
                  Tag
                  <FieldSelect
                    aria-label={`Document ${index + 1} tag`}
                    className="mt-1 h-11 w-full"
                    disabled={!row.title.trim()}
                    value={row.level}
                    onValueChange={(next) => {
                      edit(row.id, { level: next as Level });
                      setNotice(`“${row.title}” moved to ${next}.`);
                    }}
                    options={LEVELS.map((item) => ({
                      value: item,
                      label: item,
                      disabled:
                        item !== row.level && (values[item]?.length ?? 0) >= 50,
                    }))}
                  />
                </label>
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-primary"
                    aria-label={`Document ${index + 1} required`}
                    checked={row.required}
                    onChange={(event) =>
                      edit(row.id, { required: event.target.checked })
                    }
                  />
                  Required
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="justify-self-start"
                  title={`Remove ${row.title || "document column"}`}
                  aria-label={`Remove document ${index + 1}`}
                  onClick={() =>
                    setRows((current) =>
                      current.filter((item) => item.id !== row.id),
                    )
                  }
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-sm text-muted-foreground">
          {remaining === 0
            ? "This tag level has all 50 column slots filled. "
            : ""}
          Save project setup below to publish the columns.
        </p>
      </fieldset>
    </details>
  );
}

export function DocumentRequirementsList({
  items,
}: {
  items: NonNullable<DocumentRequirements[Level]>;
}) {
  return (
    <div className="border-t pt-4">
      <h3 className="font-semibold text-sm">Project document requirements</h3>
      {items.length ? (
        <ul className="mt-2 divide-y divide-slate-200">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2 text-sm"
            >
              <span className="min-w-0 break-words [overflow-wrap:anywhere]">
                {item.title}
              </span>
              <span className="shrink-0 text-slate-600">
                {item.required ? "Required" : "Not required"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-slate-600">
          No document checklist configured for this tag.
        </p>
      )}
    </div>
  );
}
