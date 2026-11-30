"use client";

import { useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import type { Project } from "@/lib/domain";
import { commissioning, type ScheduleActivity } from "@/lib/commissioning";
import { nextWorkingActivityCode } from "@/lib/schedule-working";
import type { SetupActivityDraft } from "@/lib/setup-activity-draft";
import { apiRequest } from "@/lib/api-client";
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
  const [start, setStart] = useState("");
  const [finish, setFinish] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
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
  const reason = "First schedule activity reviewed in guided project setup.";
  async function perform(work: () => Promise<void>) {
    if (inFlight.current || !isOnline) return;
    inFlight.current = true;
    setBusy(true);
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
      setBusy(false);
    }
  }
  function suggest() {
    void perform(async () => {
      const suggestion = await apiRequest<{
        draft: SetupActivityDraft | null;
        clarification: string | null;
      }>(`${endpoint}/setup-draft`, {
        method: "POST",
        body: JSON.stringify({ brief }),
      });
      if (!suggestion.draft) {
        setNotice(
          suggestion.clarification ??
            "Describe the activity you would like to schedule.",
        );
        return;
      }
      setName(suggestion.draft.name);
      setStart(suggestion.draft.start ?? "");
      setFinish(suggestion.draft.finish ?? "");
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
    void perform(async () => {
      const activity: ScheduleActivity = {
        activityId: code,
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
    void perform(async () => {
      try {
        await mutate(`${endpoint}/commissioning`, {
          method: "PATCH",
          body: JSON.stringify({
            action: "schedule",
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
              disabled={busy || !isOnline || brief.trim().length < 3}
              onClick={suggest}
            >
              <Sparkles /> {busy ? "Preparing suggestion…" : "Suggest activity"}
            </Button>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => {
                setAI(false);
                setError("");
                setNotice("");
              }}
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
                {preview.activity.activityId} · {preview.activity.name}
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
          <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1 text-sm sm:col-span-2">
              Activity name{" "}
              <Input
                required
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Inspect the air handling unit"
              />
            </label>
            <label className="space-y-1 text-sm">
              Planned start (optional)
              <Input
                type="date"
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label className="space-y-1 text-sm">
              Planned finish (optional)
              <Input
                type="date"
                min={start || undefined}
                value={finish}
                onChange={(e) => setFinish(e.target.value)}
              />
            </label>
          </fieldset>
          <p className="text-sm text-slate-600">
            FieldTrack will assign activity ID <strong>{code}</strong>. You can
            add dates later in Schedule.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || !name.trim() || !isOnline}>
              {busy ? "Checking…" : "Preview activity"}
            </Button>
            {aiReady && (
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  setAI(true);
                  setNotice("");
                  setError("");
                }}
              >
                <Sparkles /> Draft with AI
              </Button>
            )}
          </div>
        </form>
      )}
      {notice && (
        <p role="status" className="text-sm text-slate-700">
          {notice}
        </p>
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
