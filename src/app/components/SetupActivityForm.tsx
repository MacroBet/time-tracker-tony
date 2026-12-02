"use client";

import { useId, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import type { Project } from "@/lib/domain";
import { commissioning, type ScheduleActivity } from "@/lib/commissioning";
import { nextWorkingActivityCode } from "@/lib/schedule-working";
import type { SetupActivityDraft } from "@/lib/setup-activity-draft";
import { dateNeedingYear } from "@/lib/setup-date-hint";
import { apiRequest, ApiRequestError } from "@/lib/api-client";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

export function SetupActivityForm({
  project,
  initialAI,
  aiReady,
  onClose,
}: {
  project: Project;
  initialAI: boolean;
  aiReady: boolean;
  onClose: () => void;
}) {
  const { mutate, refreshData, isOnline } = useApp();
  const state = commissioning(project);
  const [ai, setAI] = useState(initialAI);
  const [brief, setBrief] = useState("");
  const [name, setName] = useState("");
  const [activityId, setActivityId] = useState<string | null>(null);
  const [start, setStart] = useState("");
  const [finish, setFinish] = useState("");
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState<"suggest" | "preview" | "save" | null>(
    null,
  );
  const busy = pending !== null;
  const [suggestionFailure, setSuggestionFailure] = useState("");
  const [accessBlocked, setAccessBlocked] = useState(false);
  const edited = useRef({ name: false, start: false, finish: false });
  const inFlight = useRef(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<{
    version: number;
    activity: ScheduleActivity;
  } | null>(null);
  const endpoint = `/api/projects/${encodeURIComponent(project.id)}`;
  const code = nextWorkingActivityCode(
    state.schedule.map((row) => row.activityId),
  );
  const activityIdField = useId();
  const reason = "First schedule activity reviewed in guided project setup.";
  const missingYear = dateNeedingYear(brief);
  async function perform(
    action: NonNullable<typeof pending>,
    work: () => Promise<void>,
  ) {
    if (inFlight.current || !isOnline) return;
    inFlight.current = true;
    setPending(action);
    setError("");
    try {
      await work();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The request failed. Review your details and retry.",
      );
    } finally {
      inFlight.current = false;
      setPending(null);
    }
  }
  function enterManually() {
    if (!name && !edited.current.name)
      setName(brief.trim().replace(/\s+/g, " ").slice(0, 150).trimEnd());
    setNotice("");
    setError("");
    setAI(false);
  }
  function suggest() {
    void perform("suggest", async () => {
      setNotice("");
      let suggestion: {
        draft: SetupActivityDraft | null;
        clarification: string | null;
      };
      try {
        suggestion = await apiRequest<typeof suggestion>(
          `${endpoint}/setup-draft`,
          {
            method: "POST",
            body: JSON.stringify({ brief }),
          },
        );
      } catch (cause) {
        if (cause instanceof ApiRequestError) {
          if ([401, 403, 404].includes(cause.status)) {
            setAccessBlocked(true);
            setAI(true);
          }
          if (cause.status < 500 && cause.status !== 429) throw cause;
        } else if (!(cause instanceof TypeError)) throw cause;
        enterManually();
        setSuggestionFailure(
          cause instanceof ApiRequestError
            ? cause.message
            : "The project assistant could not be reached.",
        );
        return;
      }
      setSuggestionFailure("");
      if (!suggestion.draft) {
        setAI(true);
        setNotice(
          suggestion.clarification ??
            "Describe the activity you would like to schedule.",
        );
        return;
      }
      if (!edited.current.name) setName(suggestion.draft.name);
      if (!edited.current.start) setStart(suggestion.draft.start ?? "");
      if (!edited.current.finish) setFinish(suggestion.draft.finish ?? "");
      setPreview(null);
      setAI(false);
      setNotice(
        "AI suggestion ready. Check the activity and dates before previewing.",
      );
    });
  }
  function review(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("");
    void perform("preview", async () => {
      const activity: ScheduleActivity = {
        activityId: activityId?.trim() || code,
        name: name.trim(),
        ...(start ? { start } : {}),
        ...(finish ? { finish } : {}),
      };
      const version = state.version;
      const result = await apiRequest<{ errors: string[] }>(
        `${endpoint}/commissioning`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "schedule",
            createOnly: true,
            version,
            activity,
            reason,
            preview: true,
          }),
        },
      );
      if (result.errors.length) throw new Error(result.errors.join(" "));
      setPreview({ version, activity });
    });
  }
  function save() {
    if (!preview || preview.version !== state.version) return;
    void perform("save", async () => {
      try {
        await mutate(`${endpoint}/commissioning`, {
          method: "PATCH",
          body: JSON.stringify({
            action: "schedule",
            createOnly: true,
            version: preview.version,
            activity: preview.activity,
            reason,
          }),
        });
      } catch (cause) {
        await refreshData().catch(() => {});
        throw cause;
      }
      setNotice("Schedule activity saved.");
      onClose();
    });
  }
  return (
    <div className="space-y-4 border-t pt-5">
      <h3 className="text-lg font-semibold">
        {ai
          ? "Describe your first activity"
          : preview
            ? "Review your activity"
            : "Add your first activity"}
      </h3>
      {notice && (
        <p role="status" className="text-sm text-slate-700">
          {notice}
        </p>
      )}
      {!ai && !preview && suggestionFailure && (
        <p role="status" className="text-sm leading-6 text-amber-900">
          {suggestionFailure} You can edit the activity below.
        </p>
      )}
      {ai ? (
        <div className="space-y-3">
          <label className="block space-y-2 text-sm">
            What needs to happen?
            <Textarea
              value={brief}
              onChange={(e) => {
                setBrief(e.target.value);
                setNotice("");
              }}
              maxLength={1800}
              disabled={busy}
              placeholder="Inspect the air handling unit by 4 December 2026."
            />
          </label>
          <p className="text-sm leading-6 text-slate-600">
            The project assistant uses your description to suggest an editable
            title and dates.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={
                accessBlocked || busy || !isOnline || brief.trim().length < 3
              }
              onClick={suggest}
            >
              <Sparkles /> {busy ? "Preparing suggestion…" : "Suggest activity"}
            </Button>
            <Button
              variant="outline"
              disabled={busy || accessBlocked}
              onClick={enterManually}
            >
              Enter manually
            </Button>
          </div>
        </div>
      ) : preview ? (
        <div className="space-y-4">
          <p className="text-sm leading-6">
            Save one activity to <strong>{project.name}</strong>.
          </p>
          <dl className="space-y-2 border-y py-4 text-sm">
            <div>
              <dt className="text-slate-600">Activity</dt>
              <dd className="mt-1 break-words font-medium">
                {preview.activity.name}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Activity ID</dt>
              <dd className="mt-1 break-words font-medium">
                {preview.activity.activityId}
              </dd>
            </div>
            <div>
              <dt className="text-slate-600">Planned start / finish</dt>
              <dd className="mt-1">
                {preview.activity.start || "Unscheduled"} /{" "}
                {preview.activity.finish || "Unscheduled"}
              </dd>
            </div>
          </dl>
          {preview.version !== state.version && (
            <p role="alert" className="text-sm text-amber-900">
              Project details changed. Edit and preview the current revision
              before saving.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button
              disabled={busy || !isOnline || preview.version !== state.version}
              onClick={save}
            >
              {busy ? "Saving…" : "Confirm & save activity"}
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setPreview(null);
                setError("");
              }}
            >
              Edit activity
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={review} className="space-y-4">
          {brief.trim() && brief.trim() !== name && (
            <details
              open={brief.length <= 250}
              className="text-sm text-slate-700"
            >
              <summary className="cursor-pointer font-medium">
                Your description
              </summary>
              <p className="mt-2 whitespace-pre-wrap break-words">{brief}</p>
            </details>
          )}
          <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm sm:col-span-2">
              Activity name{" "}
              <Input
                required
                maxLength={150}
                value={name}
                onChange={(e) => {
                  edited.current.name = true;
                  setName(e.target.value);
                }}
                placeholder="Inspect the air handling unit"
              />
            </label>
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor={activityIdField} className="block text-sm">
                Activity ID
              </label>
              <Input
                id={activityIdField}
                className="sm:max-w-xs"
                value={activityId ?? code}
                placeholder={code}
                maxLength={150}
                spellCheck={false}
                autoCapitalize="none"
                autoComplete="off"
                aria-describedby={`${activityIdField}-help`}
                onChange={(e) => setActivityId(e.target.value)}
              />
              <p
                id={`${activityIdField}-help`}
                className="text-sm text-slate-600"
              >
                Enter your own ID or leave the field blank to use {code}.
              </p>
            </div>
            <label className="space-y-1 text-sm">
              Planned start (optional)
              <Input
                type="date"
                value={start}
                onChange={(e) => {
                  edited.current.start = true;
                  setStart(e.target.value);
                }}
              />
            </label>
            <label className="space-y-1 text-sm">
              Planned finish (optional)
              <Input
                type="date"
                min={start || undefined}
                value={finish}
                onChange={(e) => {
                  edited.current.finish = true;
                  setFinish(e.target.value);
                }}
              />
            </label>
          </fieldset>
          {missingYear && (
            <p className="text-sm text-slate-700">
              Your description says “{missingYear}” without a year. Check the
              full date before saving, or leave the activity unscheduled.
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || !name.trim() || !isOnline}>
              {pending === "preview" ? "Checking…" : "Preview activity"}
            </Button>
            {aiReady && (
              <Button
                type="button"
                variant="outline"
                disabled={busy || !isOnline}
                onClick={() => {
                  if (suggestionFailure) suggest();
                  else {
                    if (!brief.trim()) setBrief(name);
                    setAI(true);
                    setNotice("");
                    setError("");
                  }
                }}
              >
                <Sparkles />{" "}
                {pending === "suggest"
                  ? "Preparing suggestion…"
                  : suggestionFailure
                    ? "Retry AI suggestion"
                    : "Draft with AI"}
              </Button>
            )}
          </div>
        </form>
      )}
      {!isOnline && (
        <p role="status" className="text-sm text-amber-900">
          Reconnect to preview and save this activity.
        </p>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <Button variant="ghost" disabled={busy} onClick={onClose}>
        Cancel
      </Button>
    </div>
  );
}
