"use client";

import { ArrowUpRight } from "lucide-react";
import type { dashboardPriorities } from "@/lib/dashboard-priorities";
import { issueRecordsHref } from "@/lib/dashboard-issues";
import { dashboardViewHref } from "@/lib/dashboard-views";
import { projectDate, type Project, type Task } from "@/lib/domain";
import type { ProjectDetailsRecord } from "@/lib/project-details";
import type { ProjectProgress } from "@/lib/project-progress";
import { InfoPopover } from "./InfoPopover";
import Link from "./WorkspaceLink";
import styles from "./DashboardProgressRiskSummary.module.css";

type Props = {
  project: Project;
  progress?: ProjectProgress;
  profile: ProjectDetailsRecord | null;
  issues?: readonly Task[];
  priorities: ReturnType<typeof dashboardPriorities>;
  metricsError?: string;
  profileError?: string;
  canReadProfile?: boolean;
  canReadIssues?: boolean;
  mobileSection?: "progress" | "risks";
};
const shortDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
const dateLabel = (value: string) =>
  shortDate.format(new Date(value + "T00:00:00Z"));
const axisDate = (value: string, acrossYears: boolean) =>
  acrossYears ? dateLabel(value) + " " + value.slice(0, 4) : dateLabel(value);
const percentage = (value: number | null) =>
  value === null ? "Unavailable" : `${value}%`;

export function ProgressSparkline({
  progress,
  className,
  grid = false,
}: {
  progress?: ProjectProgress;
  className?: string;
  grid?: boolean;
}) {
  if (
    !progress?.total ||
    progress.sourceUnavailable ||
    (progress.plannedToday === null && progress.actualToday === null)
  )
    return null;
  const points = progress.points.filter((point) => point.date <= progress.asOf);
  if (!points.length) return null;
  const start = Date.parse(points[0].date),
    end = Date.parse(progress.asOf);
  const x = (date: string) =>
    end > start ? 2 + 296 * ((Date.parse(date) - start) / (end - start)) : 298;
  const y = (value: number) => 62 - value * 0.6;
  return (
    <svg
      className={className}
      viewBox="0 0 300 65"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {grid && (
        <path className={styles.grid} d="M2 2H298 M2 32H298 M2 62H298" />
      )}
      {(["planned", "actual"] as const).map((field) => {
        let previous = false;
        let endpoint: { x: number; y: number } | undefined;
        const segments: string[] = [];
        for (const point of points) {
          const value = point[field];
          if (value === null) {
            previous = false;
            continue;
          }
          endpoint = { x: x(point.date), y: y(value) };
          segments.push(
            `${previous ? "L" : "M"}${endpoint.x.toFixed(2)},${endpoint.y.toFixed(2)}`,
          );
          previous = true;
        }
        return (
          endpoint && (
            <g
              key={field}
              className={field === "planned" ? styles.planned : styles.actual}
            >
              <path
                vectorEffect="non-scaling-stroke"
                d={segments.join(" ")}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeDasharray={field === "planned" ? "5 3" : undefined}
              />
              <circle
                cx={endpoint.x}
                cy={endpoint.y}
                r="2"
                fill="currentColor"
              />
            </g>
          )
        );
      })}
    </svg>
  );
}

function Plot({ progress }: { progress: ProjectProgress }) {
  const first = progress.points.find((point) => point.date <= progress.asOf);
  if (!first) return null;
  const acrossYears = first.date.slice(0, 4) !== progress.asOf.slice(0, 4);
  return (
    <>
      <div className={styles.plot}>
        <div className={styles.scale} aria-hidden="true">
          <span>100%</span>
          <span>0%</span>
        </div>
        <ProgressSparkline progress={progress} grid />
      </div>
      <span className={styles.dates}>
        <time dateTime={first.date}>{axisDate(first.date, acrossYears)}</time>
        <time dateTime={progress.asOf}>
          {axisDate(progress.asOf, acrossYears)}
        </time>
      </span>
    </>
  );
}

function ProgressSummary({
  project,
  progress,
  metricsError,
}: Pick<Props, "project" | "progress" | "metricsError">) {
  const href = dashboardViewHref(project.id, {
    kind: "progress",
    comparison: "overall",
  });
  const unavailable =
    metricsError || progress?.sourceUnavailable
      ? "Schedule data unavailable."
      : !progress
        ? "Loading project progress…"
        : !progress.total
          ? "No scheduled activities."
          : undefined;
  const descriptionId = "progress-curve-" + encodeURIComponent(project.id);
  return (
    <section className={styles.progress} aria-label="Progress curve summary">
      <Link
        href={href}
        className={styles.curveLink}
        aria-label="Open full project progress analysis"
        aria-describedby={descriptionId}
      >
        <header>
          <h3>Progress curve</h3>
          <ArrowUpRight size={16} aria-hidden="true" />
        </header>
        {unavailable || !progress ? (
          <p id={descriptionId} className={styles.empty}>
            {unavailable}
          </p>
        ) : (
          <>
            <div id={descriptionId} className={styles.legend}>
              <span>
                <i className={styles.planned} aria-hidden="true" />
                Planned <strong>{percentage(progress.plannedToday)}</strong>
                {progress.plannedToday !== null &&
                  progress.plannedRecorded < progress.total && (
                    <small>partial</small>
                  )}
              </span>
              <span>
                <i className={styles.actual} aria-hidden="true" />
                Actual <strong>{percentage(progress.actualToday)}</strong>
                {progress.actualToday !== null &&
                  (progress.actualCoveragePartial ||
                    progress.futureActualDates > 0) && <small>partial</small>}
              </span>
            </div>
            {progress.plannedToday === null && progress.actualToday === null ? (
              <p className={styles.empty}>
                Baseline and actual finishes unavailable.
              </p>
            ) : (
              <Plot progress={progress} />
            )}
          </>
        )}
      </Link>
    </section>
  );
}

export function DashboardProgressRiskSummary({
  project,
  progress,
  profile,
  issues,
  priorities,
  metricsError,
  profileError,
  canReadProfile = true,
  canReadIssues = issues !== undefined,
  mobileSection = "progress",
}: Props) {
  const activeProfile =
    canReadProfile && !profileError && profile?.id === project.id
      ? profile
      : null;
  const asOf = progress?.asOf ?? projectDate();
  const coverage = [
    canReadProfile &&
      !activeProfile &&
      (profileError ? "Risk register unavailable." : "Loading risk register…"),
    canReadIssues && !issues && "Issue records unavailable.",
  ]
    .filter(Boolean)
    .join(" ");
  const empty =
    canReadProfile && canReadIssues
      ? "No open risks or issues."
      : canReadProfile
        ? "No open risks."
        : canReadIssues
          ? "No open issues."
          : "No registers available.";
  return (
    <div className={styles.summary} data-mobile-section={mobileSection}>
      <ProgressSummary
        project={project}
        progress={progress}
        metricsError={metricsError}
      />
      <section className={styles.risks} aria-label="Priority risks and issues">
        <header>
          <h3>Risks &amp; issues</h3>
          {priorities.total > 0 && (
            <span className={styles.counter}>
              {priorities.total > 5
                ? `5 of ${priorities.total}`
                : `${priorities.total} open`}
            </span>
          )}
          <InfoPopover label="How risks and issues are ranked">
            <p>
              Open risks use the project’s probability × impact bands. High,
              medium and low rank alongside issue priorities P1, P3 and P5. The
              earliest recorded deadline breaks ties. Unrated records follow
              rated items.
            </p>
          </InfoPopover>
        </header>
        {coverage && (
          <p className={styles.notice} role="status">
            {coverage}
          </p>
        )}
        {priorities.rows.length > 0 ? (
          <ol className={styles.items}>
            {priorities.rows.map((row) => (
              <li key={row.kind + row.id}>
                <Link
                  href={row.href}
                  title={[
                    row.kind,
                    row.title,
                    row.rating,
                    row.due &&
                      `${row.due < asOf ? "Overdue" : "Due"} ${row.due}`,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                >
                  <span className={styles.kind}>{row.kind}</span>
                  <span className={styles.itemTitle}>{row.title}</span>
                  <span className={styles.rating} data-high={row.severity <= 2}>
                    {row.rating}
                  </span>
                  {row.due && (
                    <time
                      className={styles.due}
                      dateTime={row.due}
                      data-overdue={row.due < asOf}
                    >
                      <span className="sr-only">
                        {row.due < asOf ? "Overdue " : "Due "}
                      </span>
                      {dateLabel(row.due)}
                    </time>
                  )}
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          !coverage && <p className={styles.empty}>{empty}</p>
        )}
        <nav className={styles.links} aria-label="Risk and issue registers">
          {canReadProfile && (
            <Link
              href={dashboardViewHref(project.id, {
                kind: "governance",
                register: "risk",
              })}
            >
              Risk register <ArrowUpRight size={12} aria-hidden="true" />
            </Link>
          )}
          {canReadIssues && (
            <Link href={issueRecordsHref(project.id, { status: "open" })}>
              Issue register <ArrowUpRight size={12} aria-hidden="true" />
            </Link>
          )}
        </nav>
      </section>
    </div>
  );
}
