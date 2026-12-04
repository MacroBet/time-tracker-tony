"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Ellipsis,
  FolderKanban,
  LayoutDashboard,
  Settings,
  ShieldAlert,
  UserRoundCog,
  UsersRound,
  Wallet,
} from "lucide-react";
import { commissioning, hasModule, taskKind } from "@/lib/commissioning";
import {
  indicatorDate,
  managerDashboardIndicators,
  projectControlStatus,
  projectScheduleDelays,
} from "@/lib/dashboard-indicators";
import {
  canRequestDashboardView,
  type DashboardViewRequest,
} from "@/lib/dashboard-view-context";
import { dashboardViewHref } from "@/lib/dashboard-views";
import { projectDate, type Project } from "@/lib/domain";
import { DASHBOARD_BRIEFING_ID } from "@/lib/assistant-entry";
import { canUseCopilot } from "@/lib/module-access";
import { canReadProjectDetails } from "@/lib/project-details";
import type { DashboardPanelId } from "@/lib/project-view-settings";
import { canReadTagRegister, tagRegisterHref } from "@/lib/tag-register";
import { useApp, useWorkspaceRefreshStatus } from "../contexts/AppContext";
import { projectResourceRoster } from "@/lib/project-resources";
import { dashboardPriorities } from "@/lib/dashboard-priorities";
import {
  DashboardProgressRiskSummary,
  ProgressSparkline,
} from "./DashboardProgressRiskSummary";
import { DashboardPanelLink } from "./DashboardMetricStrip";
import {
  DashboardTagCounts,
  DashboardTagDelivery,
} from "./DashboardTagDelivery";
import { InfoPopover } from "./InfoPopover";
import { useOverviewMetrics } from "./OverviewMetrics";
import { useProjectDetailsRecord } from "./useProjectDetailsRecord";
import { Popover, PopoverTrigger, PopoverContent } from "./ui/popover";
import styles from "./DashboardExecutive.module.css";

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

function ProjectLinks({
  project,
  panels,
  definitions,
  retry,
  viewsOpen,
  onViewsChange,
}: Props & {
  definitions: { label: string; description: string }[];
  retry?: () => void;
  viewsOpen: boolean;
  onViewsChange: (open: boolean) => void;
}) {
  const { currentUser, overview } = useApp();
  const [open, setOpen] = useState(false);
  function showWorkspaceControl(briefing: boolean) {
    setOpen(false);
    onViewsChange(true);
    requestAnimationFrame(() => {
      if (briefing) document.getElementById(DASHBOARD_BRIEFING_ID)?.click();
      else
        document
          .querySelector<HTMLElement>('[aria-label="Dashboard view"]')
          ?.focus();
    });
  }
  const state = commissioning(project);
  const scope = "?" + new URLSearchParams({ projectId: project.id });
  const tags = canReadTagRegister(currentUser);
  const schedule = hasModule(currentUser, "commissioning");
  const needsSetup =
    currentUser.role === "admin" &&
    !(overview?.managedActivities ?? state.schedule.length) &&
    !state.sourceProgrammeSummary;
  const links: { label: string; href: string }[] = [];
  if (tags) links.push({ label: "Tags", href: tagRegisterHref(project.id) });
  if (schedule)
    links.push(
      { label: "Assets", href: "/assets" + scope },
      { label: "Schedule", href: "/schedule" + scope },
    );
  if (canReadProjectDetails(currentUser))
    links.push({ label: "Project details", href: "/project-details" + scope });
  function addView(label: string, view: DashboardViewRequest) {
    if (canRequestDashboardView(currentUser, view))
      links.push({ label, href: dashboardViewHref(project.id, view) });
  }
  addView("Two-week lookahead", { kind: "lookahead", weeks: 2 });
  addView("Open decisions", { kind: "governance", register: "decision" });
  if (panels.includes("details")) addView("Issues", { kind: "issues" });
  if (panels.includes("attention") && hasModule(currentUser, "tasks")) {
    links.push({
      label: "Task list",
      href:
        "/supervisor?" +
        new URLSearchParams({
          projectId: project.id,
          view: "tasks",
          queue: "all",
        }),
    });
  }
  if (needsSetup)
    links.push({ label: "Continue setup", href: "/setup" + scope });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={styles.more}
          aria-label="Project shortcuts"
        >
          <span>
            Details <ChevronDown size={15} aria-hidden />
          </span>
          <Ellipsis className={styles.shortcutIcon} size={19} aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className={styles.shortcuts}>
        <nav aria-label="Project shortcuts">
          <div className={styles.compactControls}>
            <button
              type="button"
              onClick={() => {
                if (!viewsOpen) return showWorkspaceControl(false);
                onViewsChange(false);
                setOpen(false);
              }}
            >
              {viewsOpen ? "Hide dashboard views" : "Show dashboard views"}
            </button>
            {canUseCopilot(currentUser) && (
              <button type="button" onClick={() => showWorkspaceControl(true)}>
                Brief me on this project
              </button>
            )}
          </div>
          {links.map(({ label, href }) => (
            <DashboardPanelLink key={label} href={href}>
              {label} <ArrowUpRight size={13} aria-hidden />
            </DashboardPanelLink>
          ))}
          <OverviewDepthLink projectId={project.id} />
        </nav>
        <details className={styles.definitions}>
          <summary>Indicator definitions</summary>
          {definitions.map(({ label, description }) => (
            <p key={label}>
              <strong>{label}.</strong> {description}
            </p>
          ))}
          {retry && (
            <button type="button" className={styles.detailLink} onClick={retry}>
              Refresh figures
            </button>
          )}
        </details>
      </PopoverContent>
    </Popover>
  );
}

function IndicatorCircle({
  indicator,
}: {
  indicator: ReturnType<typeof managerDashboardIndicators>[number];
}) {
  const { value, percent } = indicator;
  const display = indicator.shortValue ?? value;
  return (
    <span
      className={styles.circle}
      data-characters={
        display.length > 6 ? "many" : display.length > 4 ? "wide" : undefined
      }
    >
      <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <circle
          className={styles.track}
          cx="32"
          cy="32"
          r="28"
          fill="none"
          strokeWidth="4"
        />
        {value !== "—" && (
          <circle
            cx="32"
            cy="32"
            r="28"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            pathLength="100"
            strokeDasharray={
              percent === undefined
                ? undefined
                : `${Math.min(100, Math.max(0, percent))} 100`
            }
            transform="rotate(-90 32 32)"
          />
        )}
      </svg>
      <strong>{display}</strong>
    </span>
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

type SummarySection = "tags" | "counts" | "curve" | "risks";

function ExecutiveContent({
  project,
  panels,
  snapshot,
  onRetry,
}: Props & {
  snapshot?: ReturnType<typeof useOverviewMetrics>;
  onRetry?: () => void;
}) {
  const { currentUser, isOnline, memberships, users, tasks, refreshData } =
    useApp();
  const refresh = useWorkspaceRefreshStatus();
  const canProfile = canReadProjectDetails(currentUser);
  const { profile, error, reload } = useProjectDetailsRecord(
    project.id,
    canProfile,
    commissioning(project).version,
  );
  const canTeam =
    currentUser.role !== "worker" && hasModule(currentUser, "team");
  const canSchedule = hasModule(currentUser, "commissioning");
  const canTags = canReadTagRegister(currentUser);
  const canTasks = hasModule(currentUser, "tasks");
  const canCosts =
    canRequestDashboardView(currentUser, { kind: "financials" }) &&
    (!profile || profile.canReadFinancials);
  const canRisks =
    canProfile &&
    canRequestDashboardView(currentUser, {
      kind: "governance",
      register: "risk",
    });
  const members = useMemo(
    () =>
      canTeam
        ? projectResourceRoster(project.id, memberships, users).length
        : null,
    [project.id, memberships, users, canTeam],
  );
  const issues = useMemo(
    () =>
      canTasks
        ? tasks.filter(
            (task) =>
              task.projectId === project.id && taskKind(task) === "issue",
          )
        : undefined,
    [canTasks, tasks, project.id],
  );
  const priorities = useMemo(
    () => dashboardPriorities(project.id, canProfile ? profile : null, issues),
    [project.id, canProfile, profile, issues],
  );
  const priorityCount =
    (!canProfile || profile?.id === project.id) && (canTasks || profile)
      ? priorities.rows.length
      : undefined;
  const read = snapshot?.data;
  const failed = Boolean(
    snapshot?.error || read?.progress.sourceUnavailable || error,
  );
  const status = projectControlStatus(
    isOnline,
    refresh,
    Boolean(read && (!canProfile || profile)),
    failed,
  );
  const indicators = managerDashboardIndicators({
    progress: read?.progress,
    metricsError: snapshot?.error,
    profile,
    profileError: error,
    canReadCosts: canCosts,
    members,
  });
  const delay = projectScheduleDelays(
    read?.summary,
    Boolean(snapshot?.error || read?.progress.sourceUnavailable),
  );
  const scope = "?" + new URLSearchParams({ projectId: project.id });
  const overviewHref = "/overview" + scope;
  const resourcesHref = canTeam ? "/resources" + scope : undefined;
  const financeHref = canCosts
    ? dashboardViewHref(project.id, { kind: "financials" })
    : undefined;
  const riskHref = canRisks
    ? dashboardViewHref(project.id, { kind: "governance", register: "risk" })
    : undefined;
  const scheduleHref = canSchedule ? "/schedule" + scope : undefined;
  const scheduleReport = { kind: "report", report: "schedule" } as const;
  const delayHref = canRequestDashboardView(currentUser, scheduleReport)
    ? dashboardViewHref(project.id, scheduleReport) +
      "&projection=working&attention=late"
    : undefined;
  const hrefs = {
    completion: dashboardViewHref(project.id, {
      kind: "progress",
      comparison: "overall",
    }),
    cost: financeHref,
    resources: resourcesHref,
    risk: riskHref,
  };
  const nav = [
    { label: "Dashboard", Icon: LayoutDashboard, href: overviewHref },
    { label: "Programme", Icon: CalendarDays, href: scheduleHref },
    { label: "Resources", Icon: UsersRound, href: resourcesHref },
    { label: "Financials", Icon: Wallet, href: financeHref },
    { label: "Risks", Icon: ShieldAlert, href: riskHref },
    {
      label: "Projects",
      Icon: FolderKanban,
      href: "/projects" + scope + "&view=assigned",
    },
    {
      label: "Users",
      Icon: UserRoundCog,
      href: canTeam ? "/supervisor" + scope + "&view=team" : undefined,
    },
    {
      label: "Admin",
      Icon: Settings,
      href: currentUser.role === "admin" ? "/admin" + scope : undefined,
    },
  ];
  const showTags = panels.includes("tags");
  const showCounts = showTags && canTags;
  const [section, setSection] = useState<SummarySection>(
    showTags ? "tags" : "curve",
  );
  const [viewsOpen, setViewsOpen] = useState(false);
  const activeSection =
    (!showTags && section === "tags") || (!showCounts && section === "counts")
      ? "curve"
      : section;
  const sections: {
    key: SummarySection;
    label: string;
    mobileOnly?: boolean;
  }[] = [
    ...(showTags ? [{ key: "tags" as const, label: "Tag progress" }] : []),
    { key: "curve", label: "Curve", mobileOnly: true },
    { key: "risks", label: "Top 5", mobileOnly: true },
    ...(showCounts ? [{ key: "counts" as const, label: "Counts" }] : []),
  ];
  const asOf = read?.progress.asOf ?? projectDate();
  const definitions = [
    ...indicators,
    { label: "Schedule delays", description: delay.description },
  ];
  const retry =
    failed || refresh === "unavailable"
      ? () => {
          onRetry?.();
          reload();
          if (refresh === "unavailable")
            void refreshData().catch(() => undefined);
        }
      : undefined;
  const delayLabel = `Schedule delays, ${delay.value} ${delay.caption}.`;
  const delayText = (
    <>
      <b>{delay.shortValue ?? delay.value}</b>{" "}
      {delay.value === "—" ? "delays" : "overdue"}{" "}
      {delayHref && <ArrowUpRight size={12} aria-hidden />}
    </>
  );
  return (
    <section
      className={styles.sheet}
      aria-label="Project overview"
      data-project-control=""
      data-views={viewsOpen ? "open" : "closed"}
    >
      <header className={styles.identity}>
        <div className={styles.heading}>
          <div className={styles.titleRow}>
            <h1>Project Control</h1>
            <span
              className={styles.status}
              data-state={status}
              role="status"
              aria-label={`Project data ${status.toLowerCase()}`}
            >
              <i aria-hidden />
              {status === "Ready" ? (
                <>
                  <span className={styles.systemState}>System ready</span>
                  <span className={styles.phoneState}>Ready</span>
                </>
              ) : (
                status
              )}
            </span>
          </div>
          <p>
            <strong>{project.name}</strong>
            {project.location && <span>{project.location}</span>}
            <time dateTime={asOf}>{indicatorDate(asOf)}</time>
          </p>
        </div>
        <div className={styles.headerActions}>
          {delayHref ? (
            <DashboardPanelLink
              className={styles.delay}
              href={delayHref}
              aria-label={delayLabel}
              title={delay.description}
            >
              {delayText}
            </DashboardPanelLink>
          ) : (
            <span
              className={styles.delay}
              aria-label={delayLabel}
              title={delay.description}
            >
              {delayText}
            </span>
          )}
          {canTags && (
            <DashboardPanelLink
              className={styles.assetsLink}
              href={tagRegisterHref(project.id)}
            >
              Tags <ArrowUpRight size={13} aria-hidden />
            </DashboardPanelLink>
          )}
          {canSchedule && (
            <DashboardPanelLink
              className={styles.assetsLink}
              href={"/assets" + scope}
            >
              Assets <ArrowUpRight size={13} aria-hidden />
            </DashboardPanelLink>
          )}
          <div className={styles.desktopHelp}>
            <InfoPopover label="How the four indicators are calculated">
              {definitions.map(({ label, description }) => (
                <p key={label}>
                  <strong>{label}.</strong> {description}
                </p>
              ))}
              {retry && (
                <button
                  type="button"
                  className={styles.detailLink}
                  onClick={retry}
                >
                  Refresh figures
                </button>
              )}
            </InfoPopover>
          </div>
          <ProjectLinks
            project={project}
            panels={panels}
            definitions={definitions}
            retry={retry}
            viewsOpen={viewsOpen}
            onViewsChange={setViewsOpen}
          />
        </div>
      </header>
      <div
        role="group"
        aria-label="Project indicators"
        className={styles.indicators}
      >
        {indicators.map((indicator) => {
          const href = hrefs[indicator.key];
          const contents = (
            <>
              <IndicatorCircle indicator={indicator} />
              <span className={styles.metricText}>
                <span>
                  {indicator.label}{" "}
                  {href && <ArrowUpRight size={13} aria-hidden />}
                </span>
                <small>
                  {indicator.shortCaption ? (
                    <>
                      <span className={styles.fullCaption}>
                        {indicator.caption}
                      </span>
                      <span className={styles.shortCaption}>
                        {indicator.shortCaption}
                      </span>
                    </>
                  ) : (
                    indicator.caption
                  )}
                </small>
              </span>
            </>
          );
          return href ? (
            <DashboardPanelLink
              key={indicator.key}
              className={styles.metric}
              data-tone={indicator.tone}
              href={href}
              aria-label={`${indicator.label}, ${indicator.value}. ${indicator.caption}.`}
              title={indicator.description}
            >
              {contents}
            </DashboardPanelLink>
          ) : (
            <div
              key={indicator.key}
              className={styles.metric}
              data-tone={indicator.tone}
              title={indicator.description}
            >
              {contents}
            </div>
          );
        })}
      </div>
      <nav className={styles.destinations} aria-label="Project workspaces">
        {nav.map(({ label, Icon, href }) =>
          href ? (
            <DashboardPanelLink
              key={label}
              href={href}
              aria-current={label === "Dashboard" ? "page" : undefined}
            >
              <Icon size={17} aria-hidden />
              {label}
            </DashboardPanelLink>
          ) : (
            <button
              key={label}
              type="button"
              disabled
              title={`${label} is unavailable with your permissions.`}
            >
              <Icon size={17} aria-hidden />
              {label}
            </button>
          ),
        )}
      </nav>
      <div
        className={styles.tagsArea}
        data-section={activeSection}
        data-tags={showTags || undefined}
      >
        <div
          className={styles.sectionSwitch}
          role="group"
          aria-label="Dashboard summary"
        >
          {sections.map(({ key, label, mobileOnly }) => (
            <button
              key={key}
              type="button"
              data-mobile-only={mobileOnly || undefined}
              aria-pressed={activeSection === key}
              aria-controls={
                key === "tags" || key === "counts"
                  ? "summary-" + key
                  : "summary-evidence"
              }
              onClick={() => setSection(key)}
            >
              {key === "tags" ? (
                <>
                  <span className={styles.fullSectionName}>Tag progress</span>
                  <span className={styles.shortSectionName}>Tags</span>
                </>
              ) : (
                label
              )}
              {key === "curve" &&
                read?.progress &&
                !snapshot?.error &&
                !read.progress.sourceUnavailable && (
                  <ProgressSparkline
                    progress={read.progress}
                    className={styles.miniCurve}
                  />
                )}
              {key === "risks" && priorityCount !== undefined && (
                <span className={styles.priorityCount}>{priorityCount}</span>
              )}
            </button>
          ))}
          {canTags && (
            <DashboardPanelLink
              className={styles.registerShortcut}
              href={tagRegisterHref(project.id)}
            >
              Register <ArrowUpRight size={12} aria-hidden />
            </DashboardPanelLink>
          )}
        </div>
        {showTags && (
          <div className={styles.progress} id="summary-tags">
            <DashboardTagDelivery project={project} compact />
          </div>
        )}
        {showCounts && (
          <div className={styles.counts} id="summary-counts">
            <DashboardTagCounts project={project} />
          </div>
        )}
        <div className={styles.evidence} id="summary-evidence">
          <DashboardProgressRiskSummary
            project={project}
            priorities={priorities}
            progress={read?.progress}
            profile={profile}
            metricsError={snapshot?.error}
            profileError={error}
            issues={issues}
            canReadIssues={canTasks}
            canReadProfile={canProfile}
            mobileSection={activeSection === "risks" ? "risks" : "progress"}
          />
        </div>
      </div>
    </section>
  );
}
