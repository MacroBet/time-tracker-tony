"use client";

import { FieldSelect } from "./ui/field-select";
import Link from "./WorkspaceLink";
import { useState } from "react";
import { ArrowUpRight, Link2 } from "lucide-react";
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
import { DashboardLevelLabel } from "./DashboardLevelLabel";
import styles from "./DashboardDelivery.module.css";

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

function stamp(value?: string) {
  if (!value) return undefined;
  const ms = Date.parse(value + "T00:00:00Z");
  return Number.isFinite(ms) ? ms : undefined;
}

function timelineAxis(
  dates: DashboardMilestones | undefined,
  levels: Level[],
  asOf?: string,
) {
  const points = levels.flatMap((level) => [
    dates?.[level]?.start,
    dates?.[level]?.finish,
  ]);
  const times = points
    .map((p) => stamp(p?.date))
    .filter((t): t is number => t !== undefined);
  if (!times.length) return undefined;
  const first = Math.min(...times),
    last = Math.max(...times);
  const position = (time: number) =>
    last === first ? 50 : (100 * (time - first)) / (last - first);
  const snapshot = stamp(asOf);
  const spansYears =
    new Date(first).getUTCFullYear() !== new Date(last).getUTCFullYear();
  const tickFormat = new Intl.DateTimeFormat("en-GB", {
    timeZone: "UTC",
    month: "short",
    ...(spansYears ? { year: "2-digit" } : { day: "numeric" }),
  });
  return {
    first,
    last,
    position,
    firstLabel: tickFormat.format(first),
    lastLabel: tickFormat.format(last),
    snapshot:
      snapshot !== undefined && snapshot >= first && snapshot <= last
        ? position(snapshot)
        : undefined,
    equipment: points.some(
      (point) =>
        point?.basis === "equipment" && stamp(point.date) !== undefined,
    ),
    milestone: points.some(
      (point) =>
        point?.basis === "milestone" && stamp(point.date) !== undefined,
    ),
  };
}

function DateLane({
  start,
  finish,
  axis,
}: {
  start?: LevelDate;
  finish?: LevelDate;
  axis: NonNullable<ReturnType<typeof timelineAxis>>;
}) {
  const a = stamp(start?.date),
    b = stamp(finish?.date);
  const ends = [
    { point: start, time: a },
    { point: finish, time: b },
  ];
  return (
    <span className={styles.lane} aria-hidden="true">
      {axis.snapshot !== undefined && (
        <i
          className={styles.snapshotLine}
          style={{ left: axis.snapshot + "%" }}
        />
      )}
      {a !== undefined && b !== undefined && b > a && (
        <i
          className={styles.interval}
          style={{
            left: axis.position(a) + "%",
            width: axis.position(b) - axis.position(a) + "%",
          }}
        />
      )}
      {ends.map(
        ({ point, time }, i) =>
          time !== undefined && (
            <i
              key={i}
              className={styles.marker}
              data-basis={point?.basis}
              style={{ left: axis.position(time) + "%" }}
            />
          ),
      )}
    </span>
  );
}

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
      <span className={styles.missing}>
        {point ? "Activity unavailable" : "Not linked"}
      </span>
    );
  const time = stamp(point.date);
  const contents =
    time === undefined || !point.date ? (
      <span className={styles.missing}>Date not recorded</span>
    ) : (
      <>
        <time dateTime={point.date}>{dateFormat.format(time)}</time>
        <small>
          {daysToMilestone(point.date, asOf)}
          {point.basis === "milestone" ? " · Milestone" : ""}
        </small>
      </>
    );
  return point.activity ? (
    <Link
      prefetch={false}
      className={styles.date}
      href={point.activity.href}
      title={`${point.basis === "milestone" ? "Project milestone" : edge === "start" ? "First linked equipment start" : "Last linked equipment finish"} · ${point.activity.code} · ${point.activity.name}`}
    >
      {contents}
    </Link>
  ) : (
    <span className={styles.date}>{contents}</span>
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
  const axis = timelineAxis(dates, levels, asOf);
  const finishDates = levels
    .flatMap((level) => {
      const finish = dates?.[level]?.finish;
      if (
        !asOf ||
        !finish?.date ||
        finish.missingActivity ||
        finish.date < asOf ||
        stamp(finish.date) === undefined
      )
        return [];
      return [{ level, date: finish.date, activity: finish.activity }];
    })
    .sort((a, b) => a.date.localeCompare(b.date));
  const nextFinish = finishDates[0]?.date;
  const nextLevels = nextFinish
    ? finishDates.filter(({ date }) => date === nextFinish)
    : [];
  return (
    <section aria-label="Programme dates by tag level" className={styles.panel}>
      <div className={styles.heading}>
        <div className="flex items-center">
          <h2>Programme dates</h2>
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
            className={styles.action}
            type="button"
            onClick={() => setEditing(true)}
          >
            <Link2 aria-hidden="true" size={15} />
            Link milestone
          </button>
        )}
      </div>
      {dates && asOf && levels.length ? (
        <>
          {nextFinish && (
            <div className={styles.nextFinish}>
              <span>
                {nextLevels.length === 1 ? "Next finish" : "Next finishes"}
              </span>
              <div className={styles.nextDates}>
                {nextLevels.map(({ level, activity }) =>
                  activity ? (
                    <Link
                      prefetch={false}
                      key={level}
                      href={activity.href}
                      aria-label={`View ${level} finish in Schedule`}
                      title={`${activity.code} · ${activity.name}`}
                    >
                      {level}
                      <ArrowUpRight size={12} aria-hidden />
                    </Link>
                  ) : (
                    <b key={level}>{level}</b>
                  ),
                )}
                <time dateTime={nextFinish}>
                  {dateFormat.format(stamp(nextFinish))}
                </time>
              </div>
            </div>
          )}
          <table className={styles.dates} data-dated={!!axis}>
            <caption className="sr-only">
              Current start and finish by tag level for the whole project
            </caption>
            <thead>
              <tr>
                <th scope="col">Level</th>
                <th scope="col">Start</th>
                {axis && (
                  <th scope="col" className={styles.scaleHead}>
                    <span className="sr-only">
                      Timeline from {dateFormat.format(axis.first)} to{" "}
                      {dateFormat.format(axis.last)}
                    </span>
                    <span
                      className={styles.scaleTicks}
                      aria-hidden="true"
                      data-single={axis.first === axis.last}
                    >
                      <span>{axis.firstLabel}</span>
                      {axis.first !== axis.last && (
                        <span>{axis.lastLabel}</span>
                      )}
                    </span>
                  </th>
                )}
                <th scope="col">Finish</th>
              </tr>
            </thead>
            <tbody>
              {levels.map((level) => (
                <tr key={level}>
                  <th scope="row">
                    <DashboardLevelLabel
                      level={level}
                      presentation={state.config.phasePresentation}
                      compact
                    />
                  </th>
                  <td>
                    <DateCell
                      point={dates[level]?.start}
                      asOf={asOf}
                      edge="start"
                    />
                  </td>
                  {axis && (
                    <td className={styles.laneCell}>
                      <DateLane
                        start={dates[level]?.start}
                        finish={dates[level]?.finish}
                        axis={axis}
                      />
                    </td>
                  )}
                  <td>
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
          {axis && (
            <div className={styles.footer}>
              <ul aria-label="Timeline legend" className={styles.legend}>
                {axis.equipment && (
                  <li>
                    <i aria-hidden="true" className={styles.equipmentKey} />{" "}
                    Equipment date
                  </li>
                )}
                {axis.milestone && (
                  <li>
                    <i aria-hidden="true" className={styles.milestoneKey} />{" "}
                    Milestone
                  </li>
                )}
                {axis.snapshot !== undefined && (
                  <li>
                    <i aria-hidden="true" className={styles.snapshotKey} /> As
                    of {dateFormat.format(stamp(asOf))}
                  </li>
                )}
              </ul>
            </div>
          )}
        </>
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
            <FieldSelect
              aria-label="Tag level"
              className="mt-1"
              value={level}
              disabled={busy}
              onValueChange={(selectedValue) => {
                setLevel(selectedValue as Level);
                setSelected(undefined);
              }}
              options={state.config.levels.map((l) => ({ value: l, label: l }))}
            />
          </label>
          <label className="text-sm">
            Milestone date
            <FieldSelect
              aria-label="Milestone date"
              className="mt-1"
              value={edge}
              disabled={busy}
              onValueChange={(selectedValue) => {
                setEdge(selectedValue as MilestoneEdge);
                setSelected(undefined);
              }}
              options={[
                { value: "start", label: "Start" },
                { value: "finish", label: "Finish" },
              ]}
            />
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
