"use client";

import Link from "next/link";
import { useState } from "react";
import { commissioning, type Level } from "@/lib/commissioning";
import {
  daysToMilestone,
  type DashboardMilestones,
  type LevelDate,
  type MilestoneEdge,
} from "@/lib/dashboard-milestones";
import type { Project } from "@/lib/domain";
import { apiRequest } from "@/lib/api-client";
import { useApp } from "../contexts/AppContext";
import { InfoPopover } from "./InfoPopover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { TagLevel } from "./TagLevel";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
  year: "2-digit",
});
type Activity = {
  id: string;
  activityId: string;
  name: string;
  start?: string;
  finish?: string;
};

function DateCell({
  point,
  asOf,
  edge,
}: {
  point?: LevelDate;
  asOf: string;
  edge: MilestoneEdge;
}) {
  if (!point || point.missingActivity)
    return (
      <span className="text-xs text-slate-500">
        {point ? "Activity unavailable" : "Not linked"}
      </span>
    );
  const contents = !point.date ? (
    <span className="text-xs">Date not recorded</span>
  ) : (
    <>
      <span className="font-medium tabular-nums">
        {dateFormat.format(new Date(point.date + "T12:00:00Z"))}
      </span>
      <span className="block text-xs text-slate-600">
        {daysToMilestone(point.date, asOf)}
        {point.basis === "milestone" ? " · Milestone" : ""}
      </span>
    </>
  );
  return point.activity ? (
    <Link
      className="inline-block py-1 text-blue-800 hover:underline focus-visible:outline-2"
      href={point.activity.href}
      title={`${point.basis === "milestone" ? "Project milestone" : edge === "start" ? "First linked equipment start" : "Last linked equipment finish"} · ${point.activity.code} · ${point.activity.name}`}
    >
      {contents}
    </Link>
  ) : (
    contents
  );
}

export function DashboardLevelDates({
  project,
  dates,
  asOf,
  error,
}: {
  project: Project;
  dates?: DashboardMilestones;
  asOf?: string;
  error?: string;
}) {
  const { currentUser } = useApp();
  const state = commissioning(project);
  const [editing, setEditing] = useState(false);
  const levels = state.config.levels.filter(
    (level) =>
      dates?.[level] ||
      state.assets.some((asset) => asset.levels.includes(level)),
  );
  return (
    <section
      aria-label="Programme dates by tag level"
      className="min-w-0 self-start overflow-hidden rounded-xl border bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2 border-b px-3 sm:px-4">
        <div className="flex items-center">
          <h2 className="font-semibold text-slate-950">Programme dates</h2>
          <InfoPopover label="About level dates">
            <p>
              Dates cover the whole project. A linked milestone uses the
              selected activity’s current start or finish. Other dates show the
              first start and last finish among Schedule activities explicitly
              linked to required equipment levels.
            </p>
            <p>
              Days are counted from the date of this dashboard. Open a date to
              inspect its Schedule activity.
            </p>
          </InfoPopover>
        </div>
        {currentUser.role === "admin" && !!state.config.levels.length && (
          <button
            className="min-h-11 rounded px-1 text-sm font-medium text-blue-800 hover:underline focus-visible:outline-2"
            type="button"
            onClick={() => setEditing(true)}
          >
            Link milestone
          </button>
        )}
      </div>
      {dates && asOf && levels.length ? (
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Current start and finish by tag level for the whole project
          </caption>
          <thead className="bg-slate-50 text-xs text-slate-600">
            <tr>
              <th scope="col" className="py-2 pl-4 font-medium">
                Level
              </th>
              <th scope="col" className="py-2 font-medium">
                Start
              </th>
              <th scope="col" className="py-2 pr-3 font-medium">
                Finish
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {levels.map((level) => (
              <tr key={level}>
                <th scope="row" className="py-2 pl-4 text-sm font-medium">
                  <TagLevel
                    level={level}
                    presentation={state.config.phasePresentation}
                    compact
                  />
                </th>
                <td className="py-1 pr-1">
                  <DateCell
                    point={dates[level]?.start}
                    asOf={asOf}
                    edge="start"
                  />
                </td>
                <td className="py-1 pr-3">
                  <DateCell
                    point={dates[level]?.finish}
                    asOf={asOf}
                    edge="finish"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p role="status" className="px-4 py-3 text-sm text-slate-600">
          {error ||
            (dates
              ? "No project milestones or required equipment levels are linked yet."
              : "Loading programme dates…")}
        </p>
      )}
      {editing && (
        <MilestoneEditor
          key={project.id}
          project={project}
          onClose={() => setEditing(false)}
        />
      )}
    </section>
  );
}

function MilestoneEditor({
  project,
  onClose,
}: {
  project: Project;
  onClose: () => void;
}) {
  const { isOnline, mutate } = useApp();
  const state = commissioning(project);
  const [version] = useState(state.version);
  const [level, setLevel] = useState<Level>(state.config.levels[0]);
  const [edge, setEdge] = useState<MilestoneEdge>("finish");
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<{
    rows: Activity[];
    matching: number;
  }>();
  const [selected, setSelected] = useState<Activity | null>();
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const existing = state.config.levelMilestones?.[level]?.[edge];
  const api = "/api/projects/" + encodeURIComponent(project.id);
  async function find() {
    setBusy(true);
    setError("");
    setSelected(undefined);
    setResult(undefined);
    try {
      const found = await apiRequest<{
        version: number;
        rows: Activity[];
        matching: number;
      }>(
        api +
          "/schedule-records?" +
          new URLSearchParams({
            q: search.trim(),
            mode: "records",
            projection: "working",
            version: String(version),
          }),
      );
      setResult(found);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "The Schedule could not be searched.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (selected === undefined) return;
    setBusy(true);
    setError("");
    try {
      await mutate(api + "/commissioning", {
        method: "PATCH",
        body: JSON.stringify({
          action: "link-level-milestone",
          version,
          level,
          edge,
          reference: selected?.id ?? null,
          reason,
        }),
      });
      onClose();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not save this milestone.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Link a project milestone</DialogTitle>
          <DialogDescription>
            Use the current start or finish of one working Schedule activity.
          </DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm">
            Tag level
            <select
              aria-label="Tag level"
              className="field-select mt-1"
              value={level}
              disabled={busy}
              onChange={(e) => {
                setLevel(e.target.value as Level);
                setSelected(undefined);
              }}
            >
              {state.config.levels.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Milestone date
            <select
              aria-label="Milestone date"
              className="field-select mt-1"
              value={edge}
              disabled={busy}
              onChange={(e) => {
                setEdge(e.target.value as MilestoneEdge);
                setSelected(undefined);
              }}
            >
              <option value="start">Start</option>
              <option value="finish">Finish</option>
            </select>
          </label>
        </div>
        {existing && (
          <button
            type="button"
            disabled={busy}
            className="w-fit rounded text-sm text-blue-800 hover:underline focus-visible:outline-2"
            onClick={() => setSelected(null)}
          >
            Remove current milestone link
          </button>
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void find();
          }}
        >
          <label className="min-w-0 grow text-sm">
            Schedule activity
            <Input
              className="mt-1"
              placeholder="Search by activity ID or name"
              value={search}
              disabled={busy}
              onChange={(e) => {
                setSearch(e.target.value);
                setResult(undefined);
                setSelected(undefined);
              }}
              maxLength={500}
            />
          </label>
          <Button variant="outline" type="submit" disabled={!isOnline || busy}>
            Search
          </Button>
        </form>
        {result && (
          <fieldset className="max-h-44 overflow-y-auto rounded-lg border">
            <legend className="px-1 text-xs text-slate-600">
              {result.matching} activities
              {result.matching > result.rows.length ? " · First 50 shown" : ""}
            </legend>
            {result.rows.map((row) => (
              <label
                key={row.id}
                className="flex cursor-pointer items-start gap-2 border-b px-2 py-2 text-sm last:border-0"
              >
                <input
                  type="radio"
                  name="milestone-activity"
                  checked={selected?.id === row.id}
                  disabled={busy}
                  onChange={() => setSelected(row)}
                  className="mt-1"
                />
                <span>
                  <strong className="font-medium">{row.activityId}</strong> ·{" "}
                  {row.name}
                  <span className="block text-xs text-slate-600">
                    {edge === "start" ? "Start" : "Finish"} ·{" "}
                    {row[edge] ?? "Date not recorded"}
                  </span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        {selected !== undefined && (
          <div className="space-y-2 border-t pt-3">
            <p className="text-sm font-medium">
              {level} {edge} ·{" "}
              {selected
                ? selected.activityId +
                  " · " +
                  (selected[edge] ?? "Date not recorded")
                : "Remove milestone link"}
            </p>
            <label className="block text-sm">
              Reason for change
              <Input
                className="mt-1"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={1000}
                placeholder="Why this activity marks the milestone"
                disabled={busy}
              />
            </label>
            <Button
              disabled={!isOnline || busy || reason.trim().length < 10}
              onClick={() => void save()}
            >
              Save milestone link
            </Button>
          </div>
        )}
        {error && (
          <p role="alert" className="text-sm text-red-700">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
