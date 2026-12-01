"use client";

import { useId, useMemo, useState, type ReactNode } from "react";
import { CalendarDays, MapPin, MoveDownRight, MoveUpRight } from "lucide-react";
import styles from "./CommissioningBrief.module.css";

type Point = { date: string; planned: number | null; actual: number | null };
const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const displayDate = (date: string) =>
  dateFormatter.format(new Date(date + "T00:00:00Z"));
const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const displayValue = (n: number | null) =>
  n === null ? "—" : number.format(n) + "%";

export function CommissioningBrief({
  title,
  location,
  asOf,
  revision,
  points,
  actual,
  planned,
  partial,
  heading = "h2",
  actualLabel = "Recorded completion",
  planLabel = "Planned",
  actions,
  areaBreakdown,
  plotLink,
  notice,
  onRetry,
}: {
  heading?: "h1" | "h2";
  title: string;
  location?: string;
  asOf: string;
  revision?: number;
  points: Point[];
  actual: number | null;
  planned: number | null;
  partial?: boolean;
  actualLabel?: string;
  planLabel?: string;
  actions?: ReactNode;
  areaBreakdown?: ReactNode;
  plotLink?: ReactNode;
  notice?: string;
  onRetry?: () => void;
}) {
  const geometry = useMemo(() => {
    const first = points[0];
    const last = points.at(-1);
    const start = first ? Date.parse(first.date) : 0;
    const span = last ? Date.parse(last.date) - start : 0;
    const x = (date: string) =>
      span ? ((Date.parse(date) - start) / span) * 1000 : 500;
    const positions = points.map((p) => x(p.date));
    const path = (field: "planned" | "actual") =>
      points
        .map((point, i) => {
          const value = point[field];
          if (value === null) return "";
          return `${i > 0 && points[i - 1][field] !== null ? "L" : "M"}${positions[i].toFixed(2)},${100 - value}`;
        })
        .join(" ");
    const recorded = points.filter((p) => p.actual !== null);
    const firstActual = points.findIndex((p) => p.actual !== null);
    const lastActual = points.findLastIndex((p) => p.actual !== null);
    return {
      positions,
      x,
      actualPath: path("actual"),
      plannedPath: path("planned"),
      recorded,
      continuousActual:
        recorded.length > 1 && lastActual - firstActual + 1 === recorded.length,
      hasFigures: points.some((p) => p.planned !== null || p.actual !== null),
      dateIndex: Math.max(
        0,
        points.findIndex((p) => p.date === asOf),
      ),
    };
  }, [points, asOf]);
  const {
    positions,
    x,
    actualPath,
    plannedPath,
    recorded,
    continuousActual,
    hasFigures,
    dateIndex,
  } = geometry;
  const [selected, setSelected] = useState<number | null>(null);
  const grad = useId();
  const index = Math.min(selected ?? dateIndex, points.length - 1);
  const point = points[index];
  const actualSeries =
    actualLabel === "Recorded completion" ? "Actual" : "Completed";
  const direct =
    selected === null &&
    point?.date === asOf &&
    (point.planned !== null || point.actual !== null);
  const y = (value: number) => 100 - value;
  const delta =
    actual !== null && planned !== null
      ? Math.round((actual - planned) * 10) / 10
      : null;
  const gap = partial
    ? "Partial date coverage"
    : delta === null
      ? undefined
      : delta === 0
        ? "On plan"
        : `${number.format(Math.abs(delta))} pp ${delta < 0 ? "behind" : "ahead"}`;
  const inspectAt = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const target = ((event.clientX - box.left) / box.width) * 1000;
    let nearest = 0;
    positions.forEach((value, i) => {
      if (Math.abs(value - target) < Math.abs(positions[nearest] - target))
        nearest = i;
    });
    setSelected(nearest);
  };
  const Heading = heading;
  return (
    <section
      className={styles.brief}
      data-areas={areaBreakdown ? "true" : undefined}
      aria-label="Project overview"
    >
      <div className={styles.identity}>
        <Heading>{title}</Heading>
        <div className={styles.meta}>
          {location && (
            <span>
              <MapPin size={13} aria-hidden />
              {location}
            </span>
          )}
          <span>
            <CalendarDays size={13} aria-hidden />
            {displayDate(asOf)}
          </span>
          {revision !== undefined && <span>Rev {revision}</span>}
        </div>
        <div className={styles.readout}>
          <div>
            <span className={styles.label}>{actualLabel}</span>
            <strong>
              {actual === null ? "—" : number.format(actual)}
              {actual !== null && <small>%</small>}
            </strong>
          </div>
          <div className={styles.benchmark}>
            <span>
              {planLabel} <b>{displayValue(planned)}</b>
            </span>
            {gap && (
              <span
                className={
                  partial
                    ? styles.neutral
                    : delta !== null && delta < 0
                      ? styles.behind
                      : styles.ahead
                }
              >
                {!partial &&
                  delta !== null &&
                  delta !== 0 &&
                  (delta < 0 ? (
                    <MoveDownRight size={14} aria-hidden />
                  ) : (
                    <MoveUpRight size={14} aria-hidden />
                  ))}
                {gap}
              </span>
            )}
          </div>
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
      <div className={styles.plotPanel}>
        <div className={styles.plotHeader}>
          <h3>{plotLink ?? "Programme curve"}</h3>
          {!direct && (
            <div className={styles.legend}>
              <span>{planLabel}</span>
              <span>{actualSeries}</span>
            </div>
          )}
        </div>
        {point && hasFigures ? (
          <>
            <div className={styles.plotFrame}>
              <div className={styles.scale} aria-hidden="true">
                <span>100%</span>
                <span>50%</span>
                <span>0%</span>
              </div>
              <div
                className={styles.plot}
                role="slider"
                tabIndex={0}
                aria-label="Inspect programme curve by date"
                aria-valuemin={1}
                aria-valuemax={points.length}
                aria-valuenow={index + 1}
                aria-valuetext={`${displayDate(point.date)}, ${planLabel} ${displayValue(point.planned)}, recorded ${displayValue(point.actual)}`}
                onBlur={() => setSelected(null)}
                onPointerLeave={() => setSelected(null)}
                onPointerMove={inspectAt}
                onPointerDown={inspectAt}
                onKeyDown={(event) => {
                  const next = (
                    {
                      ArrowLeft: index - 1,
                      ArrowRight: index + 1,
                      ArrowDown: index - 1,
                      ArrowUp: index + 1,
                      Home: 0,
                      End: points.length - 1,
                    } as Record<string, number>
                  )[event.key];
                  if (next === undefined) return;
                  event.preventDefault();
                  setSelected(Math.min(points.length - 1, Math.max(0, next)));
                }}
              >
                <svg
                  viewBox="0 0 1000 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient
                      id={grad}
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                      gradientUnits="objectBoundingBox"
                    >
                      <stop
                        offset="0%"
                        stopColor="#48d5b3"
                        stopOpacity="0.36"
                      />
                      <stop
                        offset="100%"
                        stopColor="#48d5b3"
                        stopOpacity="0.025"
                      />
                    </linearGradient>
                  </defs>
                  {[0, 25, 50, 75, 100].map((v) => (
                    <line
                      key={v}
                      x1="0"
                      x2="1000"
                      y1={v}
                      y2={v}
                      stroke="#375061"
                      strokeDasharray="2 5"
                      vectorEffect="non-scaling-stroke"
                    />
                  ))}
                  {continuousActual && (
                    <path
                      d={`${actualPath} L${x(recorded[recorded.length - 1].date)},100 L${x(recorded[0].date)},100 Z`}
                      fill={`url(#${grad})`}
                    />
                  )}
                  <path
                    d={plannedPath}
                    fill="none"
                    stroke="#acbfdf"
                    strokeWidth="1.9"
                    strokeDasharray="5 5"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={actualPath}
                    fill="none"
                    stroke="#61e5c4"
                    strokeWidth="3"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <span
                  className={styles.cursor}
                  style={{ left: `${x(point.date) / 10}%` }}
                />
                {(["planned", "actual"] as const).map(
                  (field) =>
                    point[field] !== null && (
                      <i
                        key={field}
                        className={
                          field === "actual" ? styles.actualDot : styles.planDot
                        }
                        style={{
                          left: `${x(point.date) / 10}%`,
                          top: `${y(point[field])}%`,
                        }}
                      />
                    ),
                )}
                {direct &&
                  (["planned", "actual"] as const).map((field) => {
                    const value = point[field];
                    if (value === null) return null;
                    const other =
                      field === "planned" ? point.actual : point.planned;
                    const joined = other === value;
                    if (joined && field === "actual") return null;
                    const at = x(point.date) / 10;
                    let top = `clamp(7px, ${y(value)}%, calc(100% - 7px))`;
                    if (
                      other !== null &&
                      !joined &&
                      Math.abs(value - other) < 23
                    ) {
                      const mid = y((value + other) / 2);
                      top =
                        value > other
                          ? `clamp(7px, calc(${mid}% - 8px), calc(100% - 23px))`
                          : `clamp(23px, calc(${mid}% + 8px), calc(100% - 7px))`;
                    }
                    const label = joined
                      ? `${planLabel} / ${actualSeries}`
                      : field === "planned"
                        ? planLabel
                        : actualSeries;
                    return (
                      <span
                        aria-hidden="true"
                        key={field}
                        className={styles.directLabel}
                        data-field={joined ? "both" : field}
                        style={{
                          [at > 60 ? "right" : "left"]:
                            `calc(${at > 60 ? 100 - at : at}% + 6px)`,
                          maxWidth: `calc(${at > 60 ? at : 100 - at}% - 7px)`,
                          top,
                        }}
                      >
                        {label}
                      </span>
                    );
                  })}
                {selected !== null &&
                  point.date !== asOf &&
                  actual !== null && (
                    <i
                      aria-hidden
                      className={styles.actualDot}
                      style={{ left: `${x(asOf) / 10}%`, top: `${y(actual)}%` }}
                    />
                  )}
                {selected === null &&
                  point.date === asOf &&
                  Math.min(point.actual ?? 100, point.planned ?? 100) >= 14 && (
                    <span
                      aria-hidden
                      className={styles.asOfMarker}
                      style={{
                        [x(asOf) > 780 ? "right" : "left"]:
                          `${(x(asOf) > 780 ? 1000 - x(asOf) : x(asOf)) / 10}%`,
                      }}
                    >
                      As of{" "}
                      {dateFormatter
                        .format(new Date(asOf + "T00:00:00Z"))
                        .split(" ")
                        .slice(0, 2)
                        .join(" ")}
                    </span>
                  )}
                {selected !== null && (
                  <output
                    className={styles.tooltip}
                    style={{
                      [x(point.date) > 500 ? "right" : "left"]:
                        `${(x(point.date) > 500 ? 1000 - x(point.date) : x(point.date)) / 10}%`,
                    }}
                  >
                    {displayDate(point.date)}
                    <br />
                    {planLabel} {displayValue(point.planned)} · Actual{" "}
                    {displayValue(point.actual)}
                  </output>
                )}
              </div>
            </div>
            <div className={styles.axis}>
              <span>{displayDate(points[0].date)}</span>
              <span>{displayDate(points[points.length - 1].date)}</span>
            </div>
          </>
        ) : (
          <div className={styles.noChart} role="status">
            {notice || "Programme dates are needed to draw the curve."}
            {onRetry && <button onClick={onRetry}>Retry</button>}
          </div>
        )}
      </div>
      {areaBreakdown}
    </section>
  );
}
