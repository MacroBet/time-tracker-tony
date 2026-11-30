"use client";

import type {
  ChecksheetCommand,
  ProjectChecksheetState,
} from "@/lib/checksheets";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

type Values = NonNullable<
  ProjectChecksheetState["tagMilestones"]
>[number]["values"];
const dates = [
  ["plannedOn", "Planned date"],
  ["forecastOn", "Forecast date"],
  ["issuedOn", "Issued date"],
  ["achievedOn", "Achieved date"],
  ["fittedOn", "Tag fitted date"],
] as const;

export function TagDates({
  values = {},
  admin,
  sheetId,
  disabled,
  run,
}: {
  values?: Values;
  admin: boolean;
  sheetId: string;
  disabled: boolean;
  run: (command: ChecksheetCommand) => Promise<boolean>;
}) {
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <h4 className="font-semibold">Tag delivery record</h4>
      <dl className="grid gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-slate-600">Issued to</dt>
          <dd className="font-medium">
            {[values.issuedTo, values.issuedOn].filter(Boolean).join(" · ") ||
              "Not recorded"}
          </dd>
        </div>
        <div>
          <dt className="text-slate-600">Achieved date</dt>
          <dd className="font-medium">{values.achievedOn ?? "Not recorded"}</dd>
        </div>
        <div>
          <dt className="text-slate-600">Tag fitted</dt>
          <dd className="font-medium">{values.fittedOn ?? "Not recorded"}</dd>
        </div>
      </dl>
      {(values.plannedOn || values.forecastOn) && (
        <p className="text-sm">
          Planned · {values.plannedOn ?? "Not recorded"}　 Forecast ·{" "}
          {values.forecastOn ?? "Not recorded"}
        </p>
      )}
      {values.comments && (
        <p className="whitespace-pre-wrap break-words text-sm">
          Comments / constraints · {values.comments}
        </p>
      )}
      {admin && (
        <details className="border-t pt-1">
          <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">
            Edit recorded dates and comments
          </summary>
          <form
            className="grid gap-3 sm:grid-cols-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const next = Object.fromEntries(
                [...data]
                  .map(([name, v]) => [name, String(v).trim()])
                  .filter(([, v]) => v),
              );
              await run({
                kind: "record-tag-milestones",
                sheetId,
                values: next,
              });
            }}
          >
            {dates.map(([key, label]) => (
              <label key={key} className="text-sm">
                {label}
                <Input
                  type="date"
                  name={key}
                  disabled={disabled}
                  defaultValue={values[key] ?? ""}
                />
              </label>
            ))}
            <label className="text-sm">
              Issued to
              <Input
                name="issuedTo"
                maxLength={150}
                disabled={disabled}
                defaultValue={values.issuedTo ?? ""}
              />
            </label>
            <label className="text-sm sm:col-span-3">
              Comments / constraints
              <Input
                name="comments"
                maxLength={2000}
                disabled={disabled}
                defaultValue={values.comments ?? ""}
              />
            </label>
            <Button className="w-fit" disabled={disabled}>
              Save delivery record
            </Button>
          </form>
        </details>
      )}
    </section>
  );
}
