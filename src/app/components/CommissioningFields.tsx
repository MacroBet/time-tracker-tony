"use client";
import { useState } from "react";
import {
  commissioning,
  hasModule,
  TAG_REVIEWS,
  tagReviewLabels,
  type CommissioningTask,
} from "@/lib/commissioning";
import type { Project, Task } from "@/lib/domain";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Button } from "./ui/button";
import { useApp } from "../contexts/AppContext";
import { toast } from "sonner";
import { TaskActivityPicker } from "./TaskActivityPicker";
export function cxFromForm(
  form: FormData,
  base?: CommissioningTask,
): CommissioningTask {
  const text = (key: string) =>
    String(form.get(`cx-${key}`) ?? "").trim() || undefined;
  const number = (key: string) =>
    text(key) === undefined ? undefined : Number(text(key));
  return {
    ...base,
    kind: (text("kind") ?? "task") as CommissioningTask["kind"],
    result: base?.result ?? "untested",
    assetId: text("assetId"),
    activityId: text("activityId"),
    level: text("level") as CommissioningTask["level"],
    qualityTag: text("qualityTag"),
    tagReview:
      text("kind") === "tag"
        ? (text("tagReview") as CommissioningTask["tagReview"])
        : undefined,
    blockerRisk: text("blockerRisk"),
    handoverType: text("handoverType") as CommissioningTask["handoverType"],
    conforming: number("conforming"),
    nonConforming: number("nonConforming"),
  };
}
export function CommissioningFields({
  project,
  value,
}: {
  project?: Project;
  value?: CommissioningTask;
}) {
  const { currentUser } = useApp();
  const state = commissioning(project),
    [kind, setKind] = useState(value?.kind ?? "task"),
    [assetId, setAssetId] = useState(value?.assetId ?? "");
  const asset = state.assets.find((a) => a.id === assetId);
  const levels = state.config.levels.filter(
    (l) => !asset || asset.levels.includes(l),
  );
  return (
    <fieldset className="border-t pt-4 space-y-3">
      <legend className="text-sm font-semibold">Commissioning links</legend>
      <div className="rounded-lg bg-slate-50 p-3 text-sm">
        <p className="text-sm font-medium text-slate-600">Schedule ID</p>
        <p className="mt-1 break-words">
          {state.programmeId || "Not recorded"}
        </p>
        <p className="mt-1 text-xs text-slate-600">
          Activity IDs below belong to this project’s schedule.
        </p>
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="text-sm">
          Record type
          <select
            name="cx-kind"
            className="field-select"
            value={kind}
            onChange={(event) =>
              setKind(event.target.value as CommissioningTask["kind"])
            }
          >
            {["task", "issue", "tag", "documentation"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        {kind === "tag" && (
          <label className="text-sm">
            Tag review status
            <select
              name="cx-tagReview"
              className="field-select"
              defaultValue={value?.tagReview ?? ""}
            >
              <option value="">Not recorded (legacy workflow approval)</option>
              {TAG_REVIEWS.map((review) => (
                <option key={review} value={review}>
                  {tagReviewLabels[review]}
                </option>
              ))}
            </select>
            <span className="mt-1 block text-xs font-normal text-slate-600">
              Separate from workflow and test result. Only A counts as explicit
              approval; AC requires further review.
            </span>
          </label>
        )}
        <label className="text-sm">
          Asset
          <select
            name="cx-assetId"
            className="field-select"
            value={assetId}
            required={kind === "tag"}
            onChange={(e) => setAssetId(e.target.value)}
          >
            <option value="">Unlinked</option>
            {state.assets.map((a) => (
              <option key={a.id} value={a.id}>
                {a.id} · {a.name}
              </option>
            ))}
          </select>
        </label>
        {project &&
        state.sourceProgrammeSummary &&
        hasModule(currentUser, "commissioning") &&
        currentUser.role !== "worker" ? (
          <TaskActivityPicker
            key={project.id}
            projectId={project.id}
            initial={value?.activityId}
          />
        ) : (
          <label className="text-sm">
            Schedule Activity ID
            <select
              name="cx-activityId"
              className="field-select"
              defaultValue={value?.activityId ?? ""}
            >
              <option value="">Unlinked</option>
              {value?.activityId &&
                !state.schedule.some(
                  (row) => row.activityId === value.activityId,
                ) && (
                  <option value={value.activityId}>{value.activityId}</option>
                )}
              {state.schedule.map((s) => (
                <option key={s.activityId} value={s.activityId}>
                  {s.activityId} · {s.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="text-sm">
          {kind === "tag" ? "Required tag level" : "Commissioning level"}
          <select
            key={assetId}
            name="cx-level"
            className="field-select"
            defaultValue={value?.level ?? ""}
            required={kind === "tag"}
          >
            <option value="">Not specified</option>
            {[
              ...new Set([...levels, ...(value?.level ? [value.level] : [])]),
            ].map((l) => (
              <option key={l}>{l}</option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          Tag reference / colour
          <Input
            name="cx-qualityTag"
            defaultValue={value?.qualityTag}
            maxLength={100}
            placeholder="Tag reference / colour"
          />
        </label>
        <label className="text-sm">
          Handover document type
          <select
            name="cx-handoverType"
            className="field-select"
            defaultValue={value?.handoverType ?? ""}
          >
            <option value="">Not applicable</option>
            {["manual", "warranty", "training", "sign-off", "test-report"].map(
              (t) => (
                <option key={t}>{t}</option>
              ),
            )}
          </select>
        </label>
        <label className="text-sm">
          Conforming observations
          <Input
            type="number"
            min={0}
            max={100000}
            name="cx-conforming"
            defaultValue={value?.conforming}
            placeholder="Not recorded"
          />
        </label>
        <label className="text-sm">
          Non-conforming observations
          <Input
            type="number"
            min={0}
            max={100000}
            name="cx-nonConforming"
            defaultValue={value?.nonConforming}
            placeholder="Not recorded"
          />
        </label>
      </div>
      <label className="block text-sm">
        Blocker impact / risk
        <Textarea
          name="cx-blockerRisk"
          maxLength={2000}
          defaultValue={value?.blockerRisk}
        />
      </label>
      <p className="text-xs text-slate-600">
        Linked schedule finish determines whether the task is overdue. A tag
        belongs to one asset and one applicable level. Its test result,
        observations and test sheet documents stay on that tag task.
      </p>
    </fieldset>
  );
}
export function TestProgress({ task }: { task: Task }) {
  const { mutate, isOnline } = useApp(),
    [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await mutate(`/api/tasks/${task.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          version: task.version,
          result: f.get("result"),
          ...(f.get("progress") !== ""
            ? { progress: Number(f.get("progress")) }
            : {}),
          notes: f.get("note"),
        }),
      });
      toast.success("Test result recorded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      key={task.version}
      onSubmit={save}
      className="rounded-xl border bg-white p-5 space-y-3"
    >
      <h3 className="font-semibold">Record test result</h3>
      <p className="text-xs text-slate-600">
        Recording a passed test does not approve or close the task.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          Test result
          <select
            name="result"
            className="field-select min-h-11"
            defaultValue={task.cx?.result ?? "untested"}
          >
            {["untested", "passed", "failed", "retest"].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
        <details className="self-start text-sm">
          <summary className="min-h-11 content-center cursor-pointer font-medium py-2">
            Execution progress · optional
          </summary>
          <label className="mt-2 block text-sm">
            Progress (%)
            <Input
              name="progress"
              type="number"
              min={0}
              max={100}
              defaultValue={task.cx?.progress}
              className="mt-1 h-11"
            />
          </label>
        </details>
      </div>
      <label className="block text-sm">
        Test observations / retest note
        <Textarea
          className="mt-2"
          rows={3}
          name="note"
          required
          minLength={10}
          maxLength={5000}
          placeholder="Record what was tested, the outcome and any follow-up needed."
        />
        <span className="mt-1 block text-xs font-normal text-slate-600">
          At least 10 characters. Saved in this task’s history.
        </span>
      </label>
      <Button className="h-11 w-full sm:w-auto" disabled={busy || !isOnline}>
        {busy ? "Saving…" : "Record test result"}
      </Button>
    </form>
  );
}
