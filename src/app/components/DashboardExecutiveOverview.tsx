"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, ArrowUpRight, Ellipsis } from "lucide-react";
import { commissioning, dueDateFor, hasModule } from "@/lib/commissioning";
import { issueRecordsHref } from "@/lib/dashboard-issues";
import { canRequestDashboardView } from "@/lib/dashboard-view-context";
import { dashboardViewHref } from "@/lib/dashboard-views";
import { isClosed, projectDate, type Project, type Task } from "@/lib/domain";
import { projectFinancialTotals } from "@/lib/project-financials";
import {
  canReadProjectDetails,
  type ProjectDetailsRecord,
} from "@/lib/project-details";
import type { DashboardPanelId } from "@/lib/project-view-settings";
import { useApp } from "../contexts/AppContext";
import { useProjectIssues } from "./DashboardIssueSummary";
import { DashboardPanelLink } from "./DashboardMetricStrip";
import {
  DashboardProgrammeBriefing,
  DashboardProgrammeIdentity,
} from "./DashboardProgrammeBriefing";
import { DashboardTagDelivery } from "./DashboardTagDelivery";
import { useOverviewMetrics } from "./OverviewMetrics";
import { ScheduleActivitySummary } from "./ScheduleActivityReport";
import { useProjectDetailsRecord } from "./useProjectDetailsRecord";
import Link from "./WorkspaceLink";
import { Popover, PopoverTrigger, PopoverContent } from "./ui/popover";
import styles from "./DashboardExecutive.module.css";
import operations from "./DashboardOperations.module.css";

type Props = { project: Project; panels: DashboardPanelId[] };

export function OverviewDepthLink({
  projectId,
  detailed,
}: {
  projectId: string;
  detailed?: boolean;
}) {
  const search = useSearchParams();
  const params = new URLSearchParams(search.toString());
  params.set("projectId", projectId);
  if (detailed) params.delete("analysis");
  else params.set("analysis", "full");
  return (
    <DashboardPanelLink
      className={styles.detailLink}
      href={`/overview?${params}`}
    >
      {detailed ? "Back to summary" : "Detailed analysis"}{" "}
      <ArrowRight size={15} aria-hidden />
    </DashboardPanelLink>
  );
}

function PriorityActions({
  projectId,
  allowIssues,
  allowActions,
  profile,
  profileError,
}: {
  projectId: string;
  allowIssues: boolean;
  allowActions: boolean;
  profile: ProjectDetailsRecord | null;
  profileError?: string;
}) {
  const { tasks } = useApp();
  const { allowed, issues } = useProjectIssues(projectId);
  const today = projectDate();
  const query = new URLSearchParams({ projectId, view: "tasks", queue: "all" });
  const registerHref = (kind: "decision" | "risk", entryId?: string) =>
    dashboardViewHref(projectId, { kind: "governance", register: kind }) +
    (entryId ? "&" + new URLSearchParams({ entry: entryId }) : "");
  const openEntries =
    profile?.details.governance?.filter((entry) => entry.status === "open") ??
    [];
  const taskActions = allowActions
    ? tasks.flatMap((task) => {
        const reason =
          task.projectId === projectId &&
          !isClosed(task) &&
          actionReason(task, today);
        return reason
          ? [
              {
                id: task.id,
                title: task.title,
                reason,
                due: dueDateFor(task),
                priority: task.priority,
                href: `/tasks/${encodeURIComponent(task.id)}?projectId=${encodeURIComponent(projectId)}`,
              },
            ]
          : [];
      })
    : [];
  const actions = [
    ...taskActions,
    ...openEntries.map((entry) => ({
      id: entry.id,
      title: entry.title,
      reason: entry.kind === "decision" ? "Decision" : "Risk",
      due: entry.due,
      priority: undefined,
      href: registerHref(entry.kind, entry.id),
    })),
  ].sort(
    (a, b) =>
      (a.due ?? "9999").localeCompare(b.due ?? "9999") ||
      (a.priority ?? "Z").localeCompare(b.priority ?? "Z") ||
      a.title.localeCompare(b.title),
  );
  const openIssues = issues.filter((issue) => issue.status === "open").length;
  return (
    <section className={styles.priorities} aria-label="Priority actions">
      <header>
        <h2>{allowActions ? "Priority actions" : "Project registers"}</h2>
        {allowIssues && allowed && (
          <DashboardPanelLink
            href={issueRecordsHref(projectId, { status: "open" })}
          >
            {openIssues} open issue{openIssues === 1 ? "" : "s"}{" "}
            <ArrowUpRight size={13} aria-hidden />
          </DashboardPanelLink>
        )}
      </header>
      {actions.length ? (
        <ul>
          {actions.slice(0, 2).map((item) => (
            <li key={item.id}>
              <DashboardPanelLink href={item.href}>
                <span>{item.title}</span>
                <span className={styles.actionReason}>
                  {item.reason} <ArrowUpRight size={13} aria-hidden />
                </span>
              </DashboardPanelLink>
            </li>
          ))}
        </ul>
      ) : (
        profile && <p>No open actions in the selected registers.</p>
      )}
      <div className={styles.registerLinks}>
        {profile ? (
          (["risk", "decision"] as const).map((kind) => {
            const count = openEntries.filter(
              (entry) => entry.kind === kind,
            ).length;
            return (
              <DashboardPanelLink key={kind} href={registerHref(kind)}>
                <strong>{count}</strong> open {kind}
                {count === 1 ? "" : "s"} <ArrowUpRight size={12} aria-hidden />
              </DashboardPanelLink>
            );
          })
        ) : (
          <span role="status">
            {profileError
              ? "Project registers unavailable"
              : "Loading project registers…"}
          </span>
        )}
        {taskActions.length > 0 && (
          <Link href={`/supervisor?${query}`}>
            Task list <ArrowRight size={13} aria-hidden />
          </Link>
        )}
      </div>
    </section>
  );
}

function actionReason(task: Task, today: string) {
  if (task.status === "blocked") return "Blocked";
  if (task.status === "review") return "In review";
  const due = dueDateFor(task);
  return due && due < today ? "Overdue" : undefined;
}

function BudgetUsed({
  project,
  profile,
  error,
}: {
  project: Project;
  profile: ProjectDetailsRecord | null;
  error?: string;
}) {
  const percent = profile
    ? projectFinancialTotals(profile.details).budgetUsed
    : null;
  const caption = error
    ? "Unavailable"
    : !profile
      ? "Loading…"
      : percent === null
        ? "Figures needed"
        : profile.details.financialAsOf;
  return (
    <DashboardPanelLink
      className={styles.budget}
      href={dashboardViewHref(project.id, { kind: "financials" })}
    >
      <span>
        Budget used <ArrowUpRight size={12} aria-hidden />
      </span>
      <strong>
        {percent === null
          ? "—"
          : percent.toLocaleString("en-GB", { maximumFractionDigits: 1 }) + "%"}
      </strong>
      {caption && <small>{caption}</small>}
    </DashboardPanelLink>
  );
}

export function DashboardExecutiveOverview(props: Props) {
  return (
    <Suspense fallback={<ExecutiveContent {...props} />}>
      <ExecutiveRead {...props} />
    </Suspense>
  );
}

function ExecutiveRead(props: Props) {
  const [attempt, retry] = useState(0);
  const snapshot = useOverviewMetrics(
    props.project.id,
    commissioning(props.project).version,
    attempt,
  );
  return (
    <ExecutiveContent
      {...props}
      snapshot={snapshot}
      onRetry={() => retry((n) => n + 1)}
    />
  );
}

function ExecutiveContent({
  project,
  panels,
  snapshot,
  onRetry,
}: Props & {
  snapshot?: ReturnType<typeof useOverviewMetrics>;
  onRetry?: () => void;
}) {
  const { currentUser, overview } = useApp();
  const state = commissioning(project);
  const needsSetup =
    currentUser.role === "admin" &&
    !(overview?.managedActivities ?? state.schedule.length) &&
    !state.sourceProgrammeSummary;
  const showTags = panels.includes("tags");
  const showActions =
    panels.includes("attention") && hasModule(currentUser, "tasks");
  const showIssues =
    panels.includes("details") &&
    canRequestDashboardView(currentUser, { kind: "issues" });
  const hasPriorities = showIssues || showActions;
  const canLookAhead = canRequestDashboardView(currentUser, {
    kind: "lookahead",
    weeks: 2,
  });
  const canSeeBudget = canRequestDashboardView(currentUser, {
    kind: "financials",
  });
  const { profile, error: profileError } = useProjectDetailsRecord(
    project.id,
    canReadProjectDetails(currentUser),
    commissioning(project).version,
  );
  const [selected, setSelected] = useState("tags");
  const sections = [
    ...(showTags ? [{ id: "tags", label: "Tags" }] : []),
    { id: "programme", label: "Programme" },
    ...(hasPriorities ? [{ id: "actions", label: "Actions" }] : []),
  ];
  const active = sections.some(({ id }) => id === selected)
    ? selected
    : sections[0].id;
  const asOf = snapshot?.data?.progress.asOf ?? projectDate();
  const shortcuts = (
    <>
      {canLookAhead && (
        <DashboardPanelLink
          href={dashboardViewHref(project.id, { kind: "lookahead", weeks: 2 })}
        >
          Two-week lookahead <ArrowUpRight size={14} aria-hidden />
        </DashboardPanelLink>
      )}
      <OverviewDepthLink projectId={project.id} />
    </>
  );
  return (
    <section
      className={styles.sheet}
      data-section={active}
      aria-label="Project overview"
    >
      <div className={styles.identity}>
        <DashboardProgrammeIdentity
          project={project}
          asOf={asOf}
          moreActions={shortcuts}
        />
      </div>
      <div
        className={styles.indicators}
        data-budget={canSeeBudget || undefined}
      >
        <div className={operations.summaryPair}>
          <ScheduleActivitySummary
            project={project}
            compact
            summary={snapshot?.data?.summary}
            summaryError={snapshot?.error}
          />
        </div>
        {canSeeBudget && (!profile || profile.canReadFinancials) && (
          <BudgetUsed
            project={project}
            profile={profile}
            error={profileError}
          />
        )}
      </div>
      <div className={styles.headings}>
        <div
          className={styles.switch}
          role="group"
          aria-label="Summary section"
        >
          {sections.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={active === id}
              aria-controls={`executive-${id}`}
              onClick={() => setSelected(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              className={styles.more}
              aria-label="Project links"
            >
              <Ellipsis size={20} aria-hidden />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-56">
            <div className={styles.mobileLinks}>
              <span>As of {asOf}</span>
              <Link
                href={`/project-details?${new URLSearchParams({ projectId: project.id })}`}
              >
                Project details
              </Link>
              {hasModule(currentUser, "commissioning") && (
                <Link
                  href={`/schedule?${new URLSearchParams({ projectId: project.id })}`}
                >
                  View Schedule
                </Link>
              )}
              {needsSetup && (
                <Link
                  href={`/setup?${new URLSearchParams({ projectId: project.id })}`}
                >
                  Continue setup
                </Link>
              )}
              {shortcuts}
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <div
        className={styles.board}
        data-active={active}
        data-tags={showTags || undefined}
      >
        {showTags && (
          <div className={styles.tags} id="executive-tags">
            <DashboardTagDelivery project={project} compact />
          </div>
        )}
        <div className={styles.programme} id="executive-programme">
          <DashboardProgrammeBriefing
            project={project}
            result={snapshot?.data?.progress}
            summary={snapshot?.data?.summary}
            error={snapshot?.error}
            onRetry={onRetry}
            showAreas={false}
          />
        </div>
        {hasPriorities && (
          <div className={styles.actions} id="executive-actions">
            <PriorityActions
              projectId={project.id}
              allowIssues={showIssues}
              allowActions={showActions}
              profile={profile}
              profileError={profileError}
            />
          </div>
        )}
      </div>
    </section>
  );
}
