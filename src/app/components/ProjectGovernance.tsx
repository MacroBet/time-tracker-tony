"use client";
import { useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { Pencil } from "lucide-react";
import { apiRequest, ApiRequestError } from "@/lib/api-client";
import {
  riskRatings,
  type ProjectDetailsRecord,
  type ProjectGovernanceEntry,
} from "@/lib/project-details";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { FieldSelect } from "./ui/field-select";

type Props = {
  profile: ProjectDetailsRecord;
  onSaved: (profile: ProjectDetailsRecord) => void;
};
const statusOptions = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Closed" },
];
const kindOptions = [
  { value: "risk", label: "Risk" },
  { value: "decision", label: "Decision" },
];
const ratings = [
  { value: "unset", label: "Not set" },
  ...riskRatings.map((value) => ({ value, label: value })),
];
const registerLink = (id: string) =>
  `/api/projects/${encodeURIComponent(id)}/details`;
function EntryForm({
  profile,
  entry,
  onSaved,
  onCancel,
}: Props & { entry: ProjectGovernanceEntry; onCancel: () => void }) {
  const { mutate, isOnline } = useApp();
  const [version] = useState(profile.version);
  const [kind, setKind] = useState(entry.kind);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [conflict, setConflict] = useState(false);
  const pending = useRef<{ signature: string; id: string } | null>(null);
  const inFlight = useRef(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlight.current || !profile.canEdit || !isOnline || conflict) return;
    const data = new FormData(e.currentTarget);
    const values: Record<string, string> = { id: entry.id, kind };
    for (const key of [
      "title",
      "status",
      "owner",
      "due",
      "response",
      ...(kind === "risk" ? ["probability", "impact"] : []),
    ]) {
      const value = String(data.get(key) ?? "").trim();
      if (value && value !== "unset") values[key] = value;
    }
    const signature = JSON.stringify(values);
    if (pending.current?.signature !== signature)
      pending.current = { signature, id: crypto.randomUUID() };
    inFlight.current = true;
    setBusy(true);
    setError("");
    try {
      const record = await mutate<ProjectDetailsRecord>(
        registerLink(profile.id),
        {
          method: "PATCH",
          body: JSON.stringify({
            section: "governance",
            expectedVersion: version,
            requestId: pending.current.id,
            values,
          }),
        },
      );
      onSaved(record);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save this entry.",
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
      onSaved(await apiRequest<ProjectDetailsRecord>(registerLink(profile.id)));
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not reload the register.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={save} method="post" className="space-y-3">
      <fieldset
        disabled={busy || !profile.canEdit}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        <label className="text-sm">
          Entry type
          <FieldSelect
            className="mt-1"
            aria-label="Entry type"
            value={kind}
            onValueChange={(v) => setKind(v as typeof kind)}
            options={kindOptions}
          />
        </label>
        <label className="text-sm sm:col-span-2">
          Title
          <Input
            className="mt-1"
            name="title"
            defaultValue={entry.title}
            minLength={2}
            maxLength={200}
            required
          />
        </label>
        <label className="text-sm">
          Owner
          <Input
            className="mt-1"
            name="owner"
            defaultValue={entry.owner}
            maxLength={200}
          />
        </label>
        <label className="text-sm">
          Due date
          <Input
            className="mt-1"
            name="due"
            defaultValue={entry.due}
            type="date"
          />
        </label>
        <label className="text-sm">
          Status
          <FieldSelect
            className="mt-1"
            name="status"
            aria-label="Status"
            defaultValue={entry.status}
            options={statusOptions}
          />
        </label>
        {kind === "risk" && (
          <>
            {(["probability", "impact"] as const).map((key) => (
              <label key={key} className="text-sm capitalize">
                {key}
                <FieldSelect
                  className="mt-1"
                  aria-label={key}
                  name={key}
                  defaultValue={entry[key] ?? "unset"}
                  options={ratings}
                />
              </label>
            ))}
          </>
        )}
        <label className="text-sm sm:col-span-2">
          {kind === "risk" ? "Mitigation" : "Decision or next action"}
          <Textarea
            className="mt-1"
            rows={2}
            name="response"
            maxLength={2000}
            defaultValue={entry.response}
          />
        </label>
      </fieldset>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {conflict ? (
          <Button
            type="button"
            onClick={() => void reload()}
            disabled={busy || !isOnline}
          >
            Reload saved details
          </Button>
        ) : (
          <Button type="submit" disabled={busy || !isOnline}>
            {busy ? "Saving…" : "Save entry"}
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
export function ProjectGovernance({
  profile,
  onSaved,
  otherEditing = false,
  onEditing,
}: Props & { otherEditing?: boolean; onEditing?: (editing: boolean) => void }) {
  const { isOnline } = useApp();
  const query = useSearchParams();
  const [filter, setFilter] = useState(
    ["decision", "risk"].includes(query.get("register") ?? "")
      ? query.get("register")!
      : "all",
  );
  const [status, setStatus] = useState(
    query.get("status") === "closed" ? "closed" : "open",
  );
  const [editing, setEditing] = useState<ProjectGovernanceEntry | null>(null);
  const [expanded, setExpanded] = useState(query.get("entry"));
  const [notice, setNotice] = useState("");
  const entries = profile.details.governance ?? [];
  const visible = entries
    .filter(
      (item) =>
        (filter === "all" || item.kind === filter) && item.status === status,
    )
    .sort(
      (a, b) =>
        (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
        a.title.localeCompare(b.title),
    );
  const selectEntry = (entry: ProjectGovernanceEntry | null) => {
    setEditing(entry);
    setNotice("");
    onEditing?.(Boolean(entry));
  };
  const add = () =>
    selectEntry({
      id: crypto.randomUUID(),
      kind: filter === "decision" ? "decision" : "risk",
      title: "",
      status: "open",
    });
  return (
    <section
      className="scroll-mt-40 border-t py-4 sm:py-5"
      id="governance"
      aria-label="Risks and decisions"
    >
      <div className="mb-2 flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold">Risks and decisions</h3>
        {!editing && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="min-h-11"
            disabled={!profile.canEdit || !isOnline || otherEditing}
            onClick={add}
          >
            Add entry
          </Button>
        )}
      </div>
      {editing ? (
        <EntryForm
          key={editing.id}
          entry={editing}
          profile={profile}
          onCancel={() => selectEntry(null)}
          onSaved={(p) => {
            onSaved(p);
            selectEntry(null);
            setNotice("Register updated.");
          }}
        />
      ) : (
        <>
          {(entries.length > 0 || filter !== "all") && (
            <div className="mb-3 grid max-w-sm grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] items-center gap-2">
              <FieldSelect
                aria-label="Register type"
                size="sm"
                value={filter}
                onValueChange={setFilter}
                options={[
                  { value: "all", label: "Risks and decisions" },
                  { value: "risk", label: "Risks" },
                  { value: "decision", label: "Decisions" },
                ]}
              />
              <FieldSelect
                aria-label="Register status"
                size="sm"
                value={status}
                onValueChange={setStatus}
                options={statusOptions}
              />
            </div>
          )}
          {visible.length ? (
            <ul className="divide-y border-y">
              {visible.map((entry) => (
                <li key={entry.id} className="py-1">
                  <div className="flex items-center justify-between gap-3">
                    <button
                      type="button"
                      aria-expanded={expanded === entry.id}
                      onClick={() =>
                        setExpanded(expanded === entry.id ? null : entry.id)
                      }
                      className="min-h-11 min-w-0 flex-1 rounded text-left font-medium hover:text-primary focus-visible:outline-2"
                    >
                      <span className="block break-words text-sm">
                        {entry.title}
                      </span>
                      <span className="block text-xs font-normal text-muted-foreground">
                        {[
                          entry.kind === "risk" ? "Risk" : "Decision",
                          entry.owner,
                          entry.due && `Due ${entry.due}`,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                    </button>
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-11"
                      size="sm"
                      aria-label={`Edit ${entry.title}`}
                      disabled={!profile.canEdit || !isOnline || otherEditing}
                      onClick={() => selectEntry(entry)}
                    >
                      <Pencil aria-hidden="true" />
                      Edit
                    </Button>
                  </div>
                  {expanded === entry.id && (
                    <dl className="grid gap-2 py-2 text-sm sm:grid-cols-2">
                      {entry.kind === "risk" && (
                        <>
                          <div>
                            <dt className="text-muted-foreground">
                              Probability
                            </dt>
                            <dd>{entry.probability ?? "Not recorded"}</dd>
                          </div>
                          <div>
                            <dt className="text-muted-foreground">Impact</dt>
                            <dd>{entry.impact ?? "Not recorded"}</dd>
                          </div>
                        </>
                      )}
                      <div className="sm:col-span-2">
                        <dt className="text-muted-foreground">
                          {entry.kind === "risk"
                            ? "Mitigation"
                            : "Decision or next action"}
                        </dt>
                        <dd className="whitespace-pre-line break-words">
                          {entry.response ?? "Not recorded"}
                        </dd>
                      </div>
                    </dl>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              {!entries.length
                ? "No risks or decisions recorded."
                : "No entries match this view."}
            </p>
          )}
          {notice && (
            <p role="status" className="mt-2 text-sm">
              {notice}
            </p>
          )}
        </>
      )}
    </section>
  );
}
