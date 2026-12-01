import { dashboardDelivery } from "./dashboard-delivery";
import {
  issueViewHref,
  projectIssues,
  summarizeIssues,
} from "./dashboard-issues";
import { dashboardViewHref } from "./dashboard-views";
import type { Project, Task } from "./domain";
import type { OverviewMetrics } from "./overview-metrics";

const number = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 1 });
const display = (value: number) => number.format(value);
const day = new Intl.DateTimeFormat("en-GB", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** Reuse the Dashboard populations and link to their owning records. The answer remains readable in saved chats. */
export function savedProjectBriefing(
  project: Project,
  tasks: Task[],
  { summary, progress }: OverviewMetrics,
  canReports: boolean,
) {
  const { actualToday, plannedToday } = progress;
  const delivery = dashboardDelivery(project, tasks);
  const { counts, average, datedOpen } = summarizeIssues(
    projectIssues(tasks, [], project.id, summary.asOf),
  );
  const required = delivery.records.length;
  let approved = 0,
    legacyCompleted = 0,
    raciSigned = 0,
    passed = 0,
    missing = 0;
  for (const tag of delivery.records) {
    if (tag.state === "approved") approved++;
    if (tag.approvalBasis === "legacy") legacyCompleted++;
    if (tag.approvalBasis === "raci") raciSigned++;
    if (tag.passed) passed++;
    if (tag.state === "unrecorded") missing++;
  }
  const example = delivery.records.find(
    (row) => row.passed && row.state !== "approved",
  );
  const curve = dashboardViewHref(project.id, {
    kind: "progress",
    comparison: "overall",
  });
  const late = new URLSearchParams({
    projectId: project.id,
    panel: "report",
    view: "schedule",
    attention: "late",
  });
  const schedule = [
    summary.total
      ? `**Programme.** ${display(summary.completed)} of ${display(summary.total)} ${summary.total === 1 ? "activity" : "activities"} complete. ${display(summary.late)} open and overdue.`
      : "**Programme.** No Schedule activities are recorded.",
  ];
  if (!progress.total || progress.sourceUnavailable) {
    schedule.push("A progress comparison is unavailable.");
  } else {
    schedule.push(
      `Recorded completion ${actualToday === null ? "unavailable" : display(actualToday) + "%"}. Planned ${plannedToday === null ? "unavailable" : display(plannedToday) + "%"}.`,
    );
    if (
      progress.actualCoveragePartial ||
      progress.plannedRecorded < progress.total
    ) {
      if (progress.completedWithoutActualDate)
        schedule.push(
          `${display(progress.completedWithoutActualDate)} ${progress.completedWithoutActualDate === 1 ? "completed activity lacks" : "completed activities lack"} an actual finish date.`,
        );
      if (progress.plannedRecorded < progress.total)
        schedule.push(
          `Planned dates cover ${display(progress.plannedRecorded)} of ${display(progress.total)}.`,
        );
    } else if (actualToday !== null && plannedToday !== null) {
      const gap = Math.round((actualToday - plannedToday) * 10) / 10;
      schedule.push(
        !gap
          ? "Recorded completion is on plan."
          : `${display(Math.abs(gap))} percentage points ${gap < 0 ? "behind" : "ahead of"} plan.`,
      );
    }
  }
  schedule.push(
    canReports && summary.late
      ? `[Review overdue activities](/overview?${late})`
      : `[View programme curve](${curve})`,
  );
  const tags = [
    required
      ? `**Tag release.** ${display(approved)} of ${display(required)} required ${required === 1 ? "tag" : "tags"} recorded as approved. Tests passed for ${display(passed)}.`
      : "**Tag release.** No required asset tags are recorded.",
  ];
  if (legacyCompleted)
    tags.push(
      `The approval count includes ${display(legacyCompleted)} completed legacy ${legacyCompleted === 1 ? "task" : "tasks"} without a recorded approval review.`,
    );
  if (raciSigned)
    tags.push(`RACI sign-off is recorded for ${display(raciSigned)}.`);
  if (missing)
    tags.push(
      `${display(missing)} ${missing === 1 ? "has" : "have"} no task or checksheet.`,
    );
  if (delivery.withoutLevels.length)
    tags.push(
      `${display(delivery.withoutLevels.length)} ${delivery.withoutLevels.length === 1 ? "asset has" : "assets have"} no required level recorded.`,
    );
  if (example) {
    const scope = new URLSearchParams({ projectId: project.id });
    const href =
      example.sheetIds.length === 1
        ? "/checksheets?" +
          new URLSearchParams({
            projectId: project.id,
            sheet: example.sheetIds[0],
          })
        : example.task
          ? `/tasks/${encodeURIComponent(example.task.id)}?${scope}`
          : "/commissioning?" +
            new URLSearchParams({
              projectId: project.id,
              asset: example.asset.id,
            });
    tags.push(
      `[Inspect ${example.level} tag without recorded approval (tests passed)](${href})`,
    );
  } else {
    tags.push(
      `[View equipment register](/commissioning?${new URLSearchParams({ projectId: project.id })})`,
    );
  }
  const issues = [
    `**Issues.** ${display(counts.open)} open and ${display(counts.closed)} closed.`,
  ];
  if (counts.notApplicable)
    issues.push(`${display(counts.notApplicable)} marked not applicable.`);
  if (average !== null)
    issues.push(
      `Average age is ${display(average)} ${average === 1 ? "day" : "days"} across ${display(datedOpen)} dated open ${datedOpen === 1 ? "issue" : "issues"}.`,
    );
  issues.push(
    `[Review open issues](${issueViewHref(project.id, { status: "open" })})`,
  );
  return [
    `Saved project records · All areas and levels · ${day.format(new Date(summary.asOf + "T00:00:00Z"))} · Revision ${summary.version}`,
    schedule.join(" "),
    tags.join(" "),
    issues.join(" "),
  ].join("\n\n");
}
