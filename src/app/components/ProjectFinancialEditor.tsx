"use client";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { useApp } from "../contexts/AppContext";
import { apiRequest, ApiRequestError } from "@/lib/api-client";
import {
  projectPriorities,
  projectStatuses,
  type ProjectDetails,
  type ProjectDetailsRecord,
} from "@/lib/project-details";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { FieldSelect } from "./ui/field-select";
import { Button } from "./ui/button";

export type DetailSection = "project" | "scope" | "financials";
type FieldName =
  Exclude<keyof ProjectDetails, "governance"> | "name" | "location";
type Field = {
  key: FieldName;
  label: string;
  type?: "text" | "date" | "number" | "long" | "currency" | "select";
  options?: readonly string[];
};
export const projectFields: Field[] = [
  { key: "name", label: "FieldTrack project name" },
  { key: "location", label: "Location" },
  { key: "client", label: "Client" },
  { key: "sponsor", label: "Project sponsor" },
  { key: "projectManager", label: "Project manager" },
  {
    key: "status",
    label: "Project status",
    type: "select",
    options: projectStatuses,
  },
  {
    key: "priority",
    label: "Project priority",
    type: "select",
    options: projectPriorities,
  },
  { key: "proposedStart", label: "Proposed start", type: "date" },
  { key: "targetCompletion", label: "Target completion", type: "date" },
  { key: "description", label: "Project description", type: "long" },
];
export const scopeFields: Field[] = [
  { key: "objectives", label: "Objectives" },
  { key: "scope", label: "Scope of works" },
  { key: "deliverables", label: "Key deliverables" },
  { key: "acceptanceCriteria", label: "Acceptance criteria" },
  { key: "requirements", label: "Client and regulatory requirements" },
  { key: "exclusions", label: "Exclusions" },
  { key: "assumptions", label: "Assumptions" },
  { key: "constraints", label: "Constraints" },
  { key: "reportingRequirements", label: "Reporting requirements" },
];
export const financialFields: Field[] = [
  { key: "currency", label: "Reporting currency", type: "currency" },
  { key: "approvedBudget", label: "Approved budget", type: "number" },
  { key: "cumulativeRevenue", label: "Revenue to date", type: "number" },
  { key: "cumulativeCost", label: "Cost to date", type: "number" },
  { key: "financialAsOf", label: "Financial reporting date", type: "date" },
];
const fieldsBySection = {
  project: projectFields,
  scope: scopeFields,
  financials: financialFields,
};
type EditorProps = {
  profile: ProjectDetailsRecord;
  onSaved: (profile: ProjectDetailsRecord) => void;
  onCancel: () => void;
};
const currencyOptions = Intl.supportedValuesOf("currency");
const unset = "__unset";
export function ProjectDetailInput({
  field,
  initialValue,
  onChange,
  multiline = false,
}: {
  field: Field;
  initialValue?: string | number;
  onChange?: (value: string) => void;
  multiline?: boolean;
}) {
  const { key, label, type } = field;
  const required = key === "name" || key === "location";
  const shared = {
    name: key,
    defaultValue: initialValue ?? "",
    className: "mt-1",
  };
  return (
    <label
      className={`block min-w-0 text-sm font-medium ${type === "long" ? "sm:col-span-2" : ""}`}
    >
      {label}
      {type === "select" || type === "currency" ? (
        <FieldSelect
          name={key}
          aria-label={label}
          className="mt-1 w-full"
          defaultValue={String(initialValue ?? unset)}
          onValueChange={(value) => onChange?.(value === unset ? "" : value)}
          options={[
            { value: unset, label: "Not set" },
            ...(field.options ?? currencyOptions).map((value) => ({
              value,
              label: value,
            })),
          ]}
        />
      ) : type === "long" || multiline ? (
        <Textarea {...shared} rows={2} maxLength={2000} />
      ) : (
        <Input
          {...shared}
          type={type ?? "text"}
          min={type === "number" ? 0 : undefined}
          step={type === "number" ? "any" : undefined}
          max={type === "number" ? 999_999_999_999_999 : undefined}
          required={required}
          minLength={key === "name" ? 3 : key === "location" ? 2 : undefined}
          maxLength={key === "name" ? 150 : 200}
          onChange={(event) => onChange?.(event.target.value)}
        />
      )}
    </label>
  );
}
export function readDetailFields(data: FormData, fields: Field[]) {
  const values: Record<string, string | number> = {};
  for (const field of fields) {
    const value = String(data.get(field.key) ?? "").trim();
    if (value && value !== unset)
      values[field.key] = field.type === "number" ? Number(value) : value;
  }
  return values;
}
export function ProjectSectionEditor({
  profile: latest,
  section,
  onSaved,
  onCancel,
}: EditorProps & { section: DetailSection }) {
  const { isOnline, mutate } = useApp();
  // Keep the revision the user actually edited if the dashboard refreshes mid-form.
  const [profile] = useState(latest);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [name, setName] = useState(profile.name);
  const [currency, setCurrency] = useState(profile.details.currency ?? "");
  const pending = useRef<{ signature: string; requestId: string } | null>(null);
  const inFlight = useRef(false);
  const fields = fieldsBySection[section];
  const renamed = section === "project" && name.trim() !== profile.name;
  const changedCurrency =
    section === "financials" &&
    currency &&
    profile.details.currency &&
    currency !== profile.details.currency &&
    [
      profile.details.approvedBudget,
      profile.details.cumulativeCost,
      profile.details.cumulativeRevenue,
    ].some((value) => value !== undefined);
  const apiPath = `/api/projects/${encodeURIComponent(profile.id)}/details`;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!latest.canEdit || !isOnline || inFlight.current || conflict) return;
    const form = new FormData(event.currentTarget);
    const values = readDetailFields(form, fields);
    const payload = {
      section,
      values,
      expectedVersion: profile.version,
      ...(section === "project"
        ? {
            expectedName: profile.name,
            ...(renamed ? { renameReason: form.get("renameReason") } : {}),
          }
        : {}),
      ...(section === "financials" && form.get("confirmCurrencyChange")
        ? { confirmCurrencyChange: true }
        : {}),
    };
    const signature = JSON.stringify(payload);
    if (pending.current?.signature !== signature)
      pending.current = { signature, requestId: crypto.randomUUID() };
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const saved = await mutate<ProjectDetailsRecord>(apiPath, {
        method: "PATCH",
        body: JSON.stringify({
          ...payload,
          requestId: pending.current.requestId,
        }),
      });
      onSaved(saved);
      toast.success(
        section === "financials"
          ? "Financials saved."
          : "Project details saved.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save your changes. Try again.",
      );
      setConflict(cause instanceof ApiRequestError && cause.status === 409);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }
  async function reload() {
    setBusy(true);
    try {
      onSaved(await apiRequest<ProjectDetailsRecord>(apiPath));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not reload the saved details.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form method="post" onSubmit={submit} className="space-y-4">
      {section === "financials" && (
        <p className="max-w-prose text-sm text-muted-foreground">
          Enter cumulative revenue and cost for the same reporting date in the
          project currency.
        </p>
      )}
      <fieldset
        disabled={busy || !latest.canEdit}
        className="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {fields.map((field) => (
          <ProjectDetailInput
            key={field.key}
            field={field}
            multiline={section === "scope"}
            initialValue={
              field.key === "name" || field.key === "location"
                ? profile[field.key]
                : profile.details[field.key]
            }
            onChange={
              field.key === "name"
                ? setName
                : field.key === "currency"
                  ? setCurrency
                  : undefined
            }
          />
        ))}
      </fieldset>
      {renamed && (
        <div className="space-y-2 border-t pt-3">
          <label className="block text-sm">
            Reason for name change
            <Input
              name="renameReason"
              required
              minLength={10}
              maxLength={1000}
              className="mt-1"
            />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" required key={name} />
            Confirm the name change from {profile.name} to {name.trim()}.
          </label>
        </div>
      )}
      {changedCurrency && (
        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" name="confirmCurrencyChange" key={currency} />I
          have reviewed all amounts in {currency}. Changing currency does not
          convert values.
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {conflict ? (
          <Button
            type="button"
            disabled={busy || !isOnline}
            onClick={() => void reload()}
          >
            Reload saved details
          </Button>
        ) : (
          <Button type="submit" disabled={busy || !isOnline || !latest.canEdit}>
            {busy
              ? "Saving…"
              : section === "financials"
                ? "Save financials"
                : "Save changes"}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          disabled={busy}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
export function ProjectFinancialEditor(props: EditorProps) {
  return (
    <ProjectSectionEditor
      key={props.profile.id}
      {...props}
      section="financials"
    />
  );
}
