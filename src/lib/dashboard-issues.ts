import { taskKind } from "./commissioning";
import { projectDate, type Company, type Task, type User } from "./domain";
import { dayNumber } from "./scheduling";
import { recordedIssueType, taskImportFields } from "./task-import-fields";

export type IssueStatus = "open" | "closed" | "notApplicable";
export const issueStatuses = ["open", "closed", "notApplicable"] as const;
export type IssueCounts = Record<IssueStatus, number>;
export type IssueDimension = "company" | "owner" | "type" | "cause" | "month";
export type IssueFilters = Partial<
  Record<IssueDimension | "year" | "status" | "datedOpen", string>
>;
export type DashboardIssue = {
  task: Task;
  status: IssueStatus;
  company: string;
  owner: string;
  type: string;
  cause: string;
  month: string;
  year: string;
  created: string;
  age: number | null;
};

// PostgreSQL can emit '+00' and fractional seconds. The workbook stores project
// wall time when it supplies no offset. A calendar day never depends on the viewer's time zone.
const recordedTimestamp =
  /^(\d{4}-\d{2}-\d{2})(?:[T ]((?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d+)?)?)(Z|[+-](?:[01]\d|2[0-3])(?::?[0-5]\d)?)?)?$/i;
function createdDay(value?: string) {
  const match = value?.trim().match(recordedTimestamp);
  if (!match || !Number.isFinite(dayNumber(match[1]))) return "";
  const [, day, time, offset] = match;
  if (!offset) return day;
  const zone =
    offset.toUpperCase() === "Z"
      ? "Z"
      : offset.slice(0, 3) + ":" + (offset.slice(3).replace(":", "") || "00");
  const timestamp = Date.parse(day + "T" + time.slice(0, 12) + zone);
  return Number.isFinite(timestamp) ? projectDate(new Date(timestamp)) : "";
}

function companyName(value?: string) {
  const name = value?.trim() ?? "";
  return name.toLowerCase() === "company not mapped" ? "" : name;
}
const emptyCounts = (): IssueCounts => ({
  open: 0,
  closed: 0,
  notApplicable: 0,
});
export const issueCount = (counts: IssueCounts) =>
  counts.open + counts.closed + counts.notApplicable;

export function projectIssues(
  tasks: readonly Task[],
  companies: readonly Company[],
  projectId: string,
  today = projectDate(),
  users: readonly User[] = [],
): DashboardIssue[] {
  const companyNames = new Map(companies.map(({ id, name }) => [id, name]));
  const userNames = new Map(users.map(({ id, name }) => [id, name]));
  const asOf = dayNumber(today);
  return tasks
    .filter(
      (task) => task.projectId === projectId && taskKind(task) === "issue",
    )
    .map((task) => {
      const metadata = taskImportFields(task);
      const assigneeType = task.importData?.assigneeType;
      const assignee =
        task.importData?.assignee?.trim() || metadata["assigned to"] || "";
      // Autodesk user assignments include the company on a second line.
      const [person, ...companyLines] = assignee.split(/\r?\n/);
      const importedCompany =
        assigneeType === "Company"
          ? assignee
          : metadata["assigned company"] ||
            metadata["company name"] ||
            (assigneeType === "User" ? companyLines.join(" ") : "");
      const created =
        createdDay(task.createdAt) ||
        createdDay(metadata["created on"]) ||
        createdDay(metadata["created date"]);
      const age = asOf - dayNumber(created);
      const status: IssueStatus =
        task.status === "completed"
          ? "closed"
          : task.status === "not-applicable"
            ? "notApplicable"
            : "open";
      return {
        task,
        status,
        company:
          companyName(companyNames.get(task.companyId)) ||
          companyName(importedCompany),
        owner: task.assignedTo
          ? (userNames.get(task.assignedTo)?.trim() ?? "")
          : assigneeType === "User"
            ? person.trim()
            : "",
        type: recordedIssueType(metadata),
        cause: metadata["root cause"] || "",
        month: created.slice(0, 7),
        year: created.slice(0, 4),
        created,
        age: status === "open" && age >= 0 ? age : null,
      };
    })
    .sort(
      (a, b) =>
        b.created.localeCompare(a.created) ||
        a.task.id.localeCompare(b.task.id),
    );
}

export function filterIssues(
  issues: readonly DashboardIssue[],
  filters: IssueFilters,
) {
  const active = Object.entries(filters) as [keyof IssueFilters, string][];
  return issues.filter((issue) =>
    active.every(
      ([key, value]) =>
        value === undefined ||
        (key === "datedOpen"
          ? value !== "yes" || issue.age !== null
          : issue[key] === value),
    ),
  );
}

const issueParamNames = {
  company: "issueCompany",
  owner: "issueOwner",
  type: "issueType",
  cause: "issueCause",
  month: "issueMonth",
  year: "issueYear",
  status: "issueStatus",
  datedOpen: "datedOpen",
} as const;
export function issueFilterParams(filters: IssueFilters): URLSearchParams {
  const params = new URLSearchParams();
  for (const key of Object.keys(issueParamNames) as (keyof IssueFilters)[]) {
    const value = filters[key];
    if (value !== undefined) params.set(issueParamNames[key], value);
  }
  return params;
}
export function issueViewHref(projectId: string, filters: IssueFilters = {}) {
  const params = new URLSearchParams({ projectId, panel: "issues" });
  for (const [key, value] of issueFilterParams(filters)) params.set(key, value);
  return "/overview?" + params;
}
export function issueRecordsHref(
  projectId: string,
  filters: IssueFilters = {},
) {
  return issueViewHref(projectId, filters) + "#issue-records";
}
export function issueFiltersFromParams(params: URLSearchParams) {
  const filters: IssueFilters = {};
  for (const [key, param] of Object.entries(issueParamNames) as [
    keyof IssueFilters,
    string,
  ][]) {
    const value = params.get(param);
    if (value !== null && (key !== "datedOpen" || value === "yes"))
      filters[key] = value;
  }
  return filters;
}

export function summarizeIssues(issues: readonly DashboardIssue[]) {
  const counts = emptyCounts();
  let days = 0;
  let datedOpen = 0;
  for (const issue of issues) {
    counts[issue.status]++;
    if (issue.age !== null) {
      days += issue.age;
      datedOpen++;
    }
  }
  return {
    counts,
    datedOpen,
    average: datedOpen ? Math.round(days / datedOpen) : null,
  };
}

export function groupIssues(
  issues: readonly DashboardIssue[],
  dimension: IssueDimension,
) {
  const groups = new Map<string, IssueCounts>();
  for (const issue of issues) {
    const key = issue[dimension];
    const counts = groups.get(key) ?? emptyCounts();
    counts[issue.status]++;
    groups.set(key, counts);
  }
  return Array.from(groups, ([value, counts]) => ({
    value,
    counts,
    total: issueCount(counts),
  })).sort((a, b) =>
    dimension === "month"
      ? Number(!a.value) - Number(!b.value) || a.value.localeCompare(b.value)
      : b.total - a.total || a.value.localeCompare(b.value),
  );
}

/** Every chart segment and its record link use the same filtered issue population. */
export function buildIssueCharts(issues: readonly DashboardIssue[]) {
  const summary = summarizeIssues(issues);
  return {
    ...summary,
    total: issueCount(summary.counts),
    company: groupIssues(issues, "company"),
    owner: groupIssues(issues, "owner"),
    type: groupIssues(issues, "type"),
    cause: groupIssues(issues, "cause"),
    month: groupIssues(issues, "month"),
  };
}
