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

type ProjectIdentity = {
  heading?: "h1" | "h2";
  title: string;
  location?: string;
  asOf: string;
  revision?: number;
  actions?: ReactNode;
};

export function CommissioningBriefIdentity({
  heading: Heading = "h2",
  title,
  location,
  asOf,
  revision,
  actions,
}: ProjectIdentity) {
  return (
    <header className={styles.identity}>
      <div className={styles.project}>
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
            <time dateTime={asOf}>{displayDate(asOf)}</time>
          </span>
          {revision !== undefined && <span>Rev {revision}</span>}
        </div>
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  );
}

export function CommissioningBrief({
  title,
  location,
  asOf,
  revision,
  points,
  actual,
  planned,
  partial,
  heading,
  actualLabel = "Recorded completion",
  planLabel = "Planned",
  actions,
  areaBreakdown,
  plotLink,
  plotScope,
  notice,
  onRetry,
}: Partial<ProjectIdentity> & {
  asOf: string;
  points: Point[];
  actual: number | null;
  planned: number | null;
  partial?: boolean;
  actualLabel?: string;
  planLabel?: string;
  areaBreakdown?: ReactNode;
  plotLink?: ReactNode;
  plotScope?: string;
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
    const day = 86_400_000;
    const ticks = [
      ...new Set(
        [0, 0.25, 0.5, 0.75, 1].map(
          (fraction) => start + Math.round((fraction * span) / day) * day,
        ),
      ),
    ].map((time, i, all) => ({
      left: span ? ((time - start) / span) * 100 : 50,
      date: new Date(time).toISOString().slice(0, 10),
      edge:
        all.length === 1
          ? "single"
          : i === 0
            ? "first"
            : i === all.length - 1
              ? "last"
              : undefined,
    }));
    const recorded = points.filter((p) => p.actual !== null);
    const firstActual = points.findIndex((p) => p.actual !== null);
    const lastActual = points.findLastIndex((p) => p.actual !== null);
    return {
      positions,
      ticks,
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
    ticks,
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
  const PlotHeading = title ? "h3" : "h2";
  return (
    <section
      className={styles.brief}
      data-areas={areaBreakdown ? "true" : undefined}
      aria-label={title ? "Project overview" : "Programme progress"}
    >
      {title && (
        <CommissioningBriefIdentity
          heading={heading}
          title={title}
          location={location}
          asOf={asOf}
          revision={revision}
          actions={actions}
        />
      )}
      <div className={styles.plotPanel}>
        <div className={styles.plotHeader}>
          <PlotHeading>{plotLink ?? "Programme curve"}</PlotHeading>
          {plotScope && <span className={styles.plotScope}>{plotScope}</span>}
        </div>
        <div className={styles.figure}>
          <div className={styles.readout}>
            <div className={styles.readoutPair}>
              <div className={styles.measure}>
                <span className={styles.label} data-series="actual">
                  {actualLabel}
                </span>
                <strong>
                  {actual === null ? "—" : number.format(actual)}
                  {actual !== null && <small>%</small>}
                </strong>
              </div>
              <div className={styles.measure}>
                <span className={styles.label} data-series="planned">
                  {planLabel}
                </span>
                <strong>
                  {planned === null ? "—" : number.format(planned)}
                  {planned !== null && <small>%</small>}
                </strong>
              </div>
            </div>
            {gap && (
              <span
                className={styles.gap}
                data-state={
                  partial || delta === null
                    ? "partial"
                    : delta < 0
                      ? "behind"
                      : "ahead"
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
          <div className={styles.chart}>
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
                      setSelected(
                        Math.min(points.length - 1, Math.max(0, next)),
                      );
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
                            stopColor="var(--trace)"
                            stopOpacity="0.26"
                          />
                          <stop
                            offset="100%"
                            stopColor="var(--trace)"
                            stopOpacity="0.025"
                          />
                        </linearGradient>
                      </defs>
                      {ticks.map(({ left, date }) => (
                        <line
                          key={date}
                          x1={left * 10}
                          x2={left * 10}
                          y1="0"
                          y2="100"
                          stroke="var(--grid)"
                          strokeDasharray="1 5"
                          vectorEffect="non-scaling-stroke"
                        />
                      ))}
                      {[0, 25, 50, 75, 100].map((v) => (
                        <line
                          key={v}
                          x1="0"
                          x2="1000"
                          y1={v}
                          y2={v}
                          stroke="var(--grid)"
                          strokeDasharray={
                            v === 100 || v === 0 ? undefined : "2 4"
                          }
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
                        stroke="var(--plan)"
                        strokeWidth="1.9"
                        strokeDasharray="5 5"
                        vectorEffect="non-scaling-stroke"
                      />
                      <path
                        d={actualPath}
                        fill="none"
                        stroke="var(--trace)"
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
                              field === "actual"
                                ? styles.actualDot
                                : styles.planDot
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
                          style={{
                            left: `${x(asOf) / 10}%`,
                            top: `${y(actual)}%`,
                          }}
                        />
                      )}
                    {selected === null &&
                      point.date === asOf &&
                      Math.min(point.actual ?? 100, point.planned ?? 100) >=
                        14 && (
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
                <div className={styles.axis} aria-hidden="true">
                  {ticks.map((tick) => (
                    <span
                      key={tick.date}
                      style={{ left: `${tick.left}%` }}
                      data-edge={tick.edge}
                    >
                      {tick.edge
                        ? displayDate(tick.date)
                        : displayDate(tick.date)
                            .split(" ")
                            .slice(0, 2)
                            .join(" ")}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <div className={styles.noChart} role="status">
                {notice || "Programme dates are needed to draw the curve."}
                {onRetry && <button onClick={onRetry}>Retry</button>}
              </div>
            )}
          </div>
        </div>
      </div>
      {areaBreakdown}
    </section>
  );
}
