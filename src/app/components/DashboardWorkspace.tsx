"use client";

import reviewStyles from "./DashboardOperations.module.css";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { LayoutDashboard, FileCheck2, MessageSquareText } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { commissioning, hasModule } from "@/lib/commissioning";
import type { Project } from "@/lib/domain";
import {
  deliveryFilterKeys,
  type DeliveryFilters,
} from "@/lib/dashboard-delivery";
import { canManage, canUseCopilot } from "@/lib/module-access";
import {
  DASHBOARD_BRIEFING_ID,
  dashboardBriefingFragment,
} from "@/lib/assistant-entry";
import type { ProjectReportQuery } from "@/lib/project-reports";
import {
  canRequestDashboardView,
  dashboardViewCommandEvent,
  dashboardViewCommandResultEvent,
  dashboardViewCommandSchema,
  resolveDashboardViewCommand,
  type DashboardViewCommand,
  type DashboardViewRequest,
} from "@/lib/dashboard-view-context";
import {
  dashboardViewHref,
  dashboardViewFromParams,
  dashboardReportQuery,
  dashboardReportLabels,
} from "@/lib/dashboard-views";
import { useApp } from "../contexts/AppContext";
import { OverviewDetailsData } from "./OverviewDetailsData";
import { PersonalViewSettings } from "./ProjectViewSettings";
import { DashboardTagGraphics } from "./DashboardGraphics";
import { DashboardTagDelivery } from "./DashboardTagDelivery";
import type { ReportRequest, ReportView } from "./CommissioningReport";
import { Button } from "./ui/button";
import { FieldSelect } from "./ui/field-select";
import WorkspaceLink from "./WorkspaceLink";

function LoadingView() {
  return (
    <p role="status" className="py-4 text-sm text-slate-600">
      Opening dashboard view…
    </p>
  );
}
const DashboardIssues = dynamic(
  () => import("./DashboardIssues").then((m) => m.DashboardIssues),
  { loading: LoadingView },
);
const DashboardProjectRecord = dynamic(
  () =>
    import("./DashboardProjectRecord").then((m) => m.DashboardProjectRecord),
  { loading: LoadingView },
);
const SiteWorkReport = dynamic(
  () => import("./SiteWorkReport").then((m) => m.SiteWorkReport),
  { loading: LoadingView },
);
const ProgrammeBreakdown = dynamic(
  () => import("./ProgrammeBreakdown").then((m) => m.ProgrammeBreakdown),
  { loading: LoadingView },
);
const ScheduleImpact = dynamic(
  () => import("./ScheduleImpact").then((m) => m.ScheduleImpact),
  { loading: LoadingView },
);
const ProjectProgressCurve = dynamic(
  () => import("./ProjectProgressCurve").then((m) => m.ProjectProgressCurve),
  { loading: LoadingView },
);
const CommissioningReport = dynamic(
  () => import("./CommissioningReport").then((m) => m.CommissioningReport),
  { loading: LoadingView },
);
const TagChecklistMatrix = dynamic(
  () => import("./TagChecklistMatrix").then((m) => m.TagChecklistMatrix),
  { loading: LoadingView },
);
const ProjectReportView = dynamic(
  () => import("./ProjectReportView").then((m) => m.ProjectReportView),
  { loading: LoadingView },
);
const DocumentTrackingReport = dynamic(
  () =>
    import("./DocumentTrackingReport").then((m) => m.DocumentTrackingReport),
  { loading: LoadingView },
);
const ReportReadinessPanel = dynamic(
  () => import("./ReportReadinessPanel").then((m) => m.ReportReadinessPanel),
  { loading: LoadingView },
);
const legacy = new Set<string>([
  "tasks",
  "tags",
  "schedule",
  "handover",
  "conformance",
  "equipment",
  "trend",
]);
const viewKey = (view: DashboardViewRequest) =>
  view.kind === "progress"
    ? `progress:${view.comparison}`
    : view.kind === "report"
      ? `report:${view.report}`
      : view.kind;
const sameView = (a: DashboardViewRequest, b: DashboardViewRequest) =>
  JSON.stringify(a) === JSON.stringify(b);
const defaultView = { kind: "overview" } as const;

/** One mounted Dashboard canvas receives version-scoped display requests and acknowledges its own render. */
export function DashboardWorkspace({
  project,
  children,
  onOpen,
}: {
  project: Project;
  children: ReactNode;
  onOpen: (request: ReportRequest) => void;
}) {
  const { currentUser, tasks } = useApp();
  const params = useSearchParams();
  const state = commissioning(project),
    version = state.version;
  const briefingFragment = dashboardBriefingFragment(
    currentUser.id,
    project.id,
    version,
  );
  const canDashboard =
      canManage(currentUser) && hasModule(currentUser, "dashboard"),
    canReports = canManage(currentUser) && hasModule(currentUser, "reports");
  const search = params.toString();
  const parsed = useMemo(
    () => dashboardViewFromParams(new URLSearchParams(search), canDashboard),
    [search, canDashboard],
  );
  const view: DashboardViewRequest = parsed.success ? parsed.data : defaultView;
  const [pending, setPending] = useState<DashboardViewCommand | null>(null);
  const acknowledged = useRef("");
  const canvas = useRef<HTMLDivElement>(null);
  const navigate = (target: DashboardViewRequest) =>
    window.history.replaceState(
      null,
      "",
      dashboardViewHref(project.id, target),
    );
  useEffect(() => {
    const receive = (event: Event) => {
      const input = dashboardViewCommandSchema.safeParse(
        (event as CustomEvent).detail,
      );
      if (!input.success || input.data.projectId !== project.id) return;
      try {
        const requested = resolveDashboardViewCommand(input.data, {
          projectId: project.id,
          projectVersion: version,
        });
        const allowed = canRequestDashboardView(currentUser, requested);
        if (!allowed)
          throw Error("This Dashboard view is not available to your account.");
        setPending(input.data);
        window.history.replaceState(
          null,
          "",
          dashboardViewHref(project.id, requested),
        );
      } catch (error) {
        window.dispatchEvent(
          new CustomEvent(dashboardViewCommandResultEvent, {
            detail: {
              requestId: input.data.requestId,
              projectId: project.id,
              projectVersion: input.data.projectVersion,
              ok: false,
              error:
                error instanceof Error
                  ? error.message
                  : "The Dashboard view could not change.",
            },
          }),
        );
      }
    };
    window.addEventListener(dashboardViewCommandEvent, receive);
    return () => window.removeEventListener(dashboardViewCommandEvent, receive);
  }, [project.id, version, currentUser]);
  useEffect(() => {
    if (
      !pending ||
      pending.requestId === acknowledged.current ||
      !parsed.success ||
      !sameView(view, pending.view)
    )
      return;
    acknowledged.current = pending.requestId;
    const ok =
      pending.projectId === project.id &&
      pending.projectVersion === version &&
      canRequestDashboardView(currentUser, view);
    window.dispatchEvent(
      new CustomEvent(dashboardViewCommandResultEvent, {
        detail: {
          requestId: pending.requestId,
          projectId: project.id,
          projectVersion: pending.projectVersion,
          ok,
          ...(!ok
            ? {
                error:
                  "The project or view access changed. Reopen the Dashboard.",
              }
            : {}),
        },
      }),
    );
    if (ok)
      canvas.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [pending, view, parsed.success, project.id, version, currentUser]);
  let content: ReactNode;
  if (!parsed.success || !canRequestDashboardView(currentUser, view))
    content = (
      <p role="alert" className="text-sm text-red-700">
        This view or its filters are not available. Choose another Dashboard
        view.
      </p>
    );
  else if (view.kind === "overview") content = children;
  else if (view.kind === "financials" || view.kind === "governance")
    content = (
      <DashboardProjectRecord
        key={`${project.id}:${view.kind === "governance" ? view.register : "financials"}`}
        projectId={project.id}
        version={version}
        section={view.kind}
      />
    );
  else if (view.kind === "site-work")
    content = (
      <SiteWorkReport
        key={`${project.id}:${view.company ?? ""}`}
        projectId={project.id}
        initialCompany={view.company}
        version={version}
      />
    );
  else if (view.kind === "impact")
    content = <ScheduleImpact key={project.id} project={project} />;
  else if (view.kind === "packages" || view.kind === "milestones")
    content = (
      <ProgrammeBreakdown
        key={`${project.id}:${view.kind}`}
        projectId={project.id}
        version={version}
        section={view.kind}
      />
    );
  else if (view.kind === "issues")
    content = <DashboardIssues key={project.id} projectId={project.id} />;
  else if (view.kind === "progress")
    content = (
      <ProjectProgressCurve
        key={`${project.id}:${view.comparison}`}
        projectId={project.id}
        version={version}
        initialComparison={view.comparison}
        hideComparisonPicker
        onComparisonChange={(comparison) =>
          navigate({ kind: "progress", comparison })
        }
      />
    );
  else if (view.kind === "readiness")
    content = <ReportReadinessPanel projectId={project.id} version={version} />;
  else if (view.kind === "report" && view.report === "documents")
    content = (
      <DocumentTrackingReport
        key={`${project.id}:${params.get("asset") ?? ""}:${params.get("level") ?? ""}:${params.get("group") ?? ""}`}
        project={project}
        assetId={params.get("asset") ?? undefined}
        initialLevel={params.get("level") ?? undefined}
        group={params.get("group") === "1"}
      />
    );
  else if (view.kind === "report" && view.report === "tags") {
    const level = state.config.levels.find(
      (level) => level === params.get("level"),
    );
    const matrixUrl = new URLSearchParams({
      projectId: project.id,
      panel: "report",
      view: "tags",
    });
    if (level) matrixUrl.set("level", level);
    const filters: DeliveryFilters = {};
    for (const key of deliveryFilterKeys) {
      const value = params.get(key);
      if (value === null) continue;
      filters[key] = value;
      matrixUrl.set(key, value);
    }
    const matrixHref = `/overview?${matrixUrl}`;
    content =
      params.get("tagLayout") === "summary" ? (
        <div className="space-y-3">
          <Button asChild variant="outline">
            <WorkspaceLink href={matrixHref}>
              Back to tag checklist
            </WorkspaceLink>
          </Button>
          <CommissioningReport
            key={matrixHref}
            project={project}
            request={{
              view: "tags",
              title: "Tag summary",
              filters: { level, deliveryScope: filters },
            }}
          />
        </div>
      ) : (
        <TagChecklistMatrix
          key={project.id}
          project={project}
          level={level}
          filters={filters}
          reportHref={`${matrixHref}&tagLayout=summary`}
        />
      );
  } else if (view.kind === "vendor-progress") {
    const vendor = state.assets.find(
      (asset) =>
        asset.vendor?.trim().toLowerCase() === view.vendor.trim().toLowerCase(),
    )?.vendor;
    content = vendor ? (
      <div key={vendor} className="space-y-4">
        <DashboardTagDelivery project={project} vendor={vendor} />
        <details>
          <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">
            Approval schedule and supplier groups
          </summary>
          <DashboardTagGraphics
            project={project}
            tasks={tasks.filter((task) => task.projectId === project.id)}
            onOpen={onOpen}
            initialFilters={{ vendor }}
            initialGroupBy="vendor"
          />
        </details>
      </div>
    ) : (
      <p role="status" className="text-sm leading-6 text-slate-600">
        No equipment supplier named “{view.vendor}” is recorded in this project.
        Review the import or select a recorded supplier in the tag progress
        filters. This is missing supplier mapping, rather than zero progress.
      </p>
    );
  } else if (view.kind === "report" && legacy.has(view.report))
    content = (
      <CommissioningReport
        key={`${project.id}:${view.report}`}
        project={project}
        request={{
          view: view.report as ReportView,
          title: dashboardReportLabels[view.report],
        }}
      />
    );
  else {
    let query: ProjectReportQuery | undefined;
    try {
      query = dashboardReportQuery(
        new URLSearchParams(params.toString()),
        view,
      );
    } catch {
      /* Invalid filters are presented below, without changing them silently. */
    }
    content = query ? (
      <ProjectReportView
        key={`${project.id}:${query.report}`}
        projectId={project.id}
        initialQuery={query}
        externalQuery={query}
        hideReportPicker
        onQueryChange={(nextQuery) => {
          const target: DashboardViewRequest =
            view.kind === "lookahead"
              ? { kind: "lookahead", weeks: nextQuery.weeks ?? 2 }
              : view;
          const next = new URL(
            dashboardViewHref(project.id, target),
            window.location.origin,
          );
          for (const [key, value] of Object.entries(nextQuery))
            if (value !== undefined) next.searchParams.set(key, String(value));
          window.history.replaceState(null, "", next.pathname + next.search);
        }}
      />
    ) : (
      <p role="alert" className="text-sm text-red-700">
        Invalid report filters. Choose a view again to reset them.
      </p>
    );
  }
  const choices: {
    value: string;
    label: string;
    view: DashboardViewRequest;
  }[] = [
    ...(canDashboard
      ? [
          {
            value: "overview",
            label: "Overview",
            view: { kind: "overview" } as DashboardViewRequest,
          },
          {
            value: "progress:overall",
            label: "Project curves",
            view: {
              kind: "progress",
              comparison: "overall",
            } as DashboardViewRequest,
          },
          {
            value: "progress:current",
            label: "Original vs current",
            view: {
              kind: "progress",
              comparison: "current",
            } as DashboardViewRequest,
          },
          {
            value: "progress:critical",
            label: "Critical path · saved P6",
            view: {
              kind: "progress",
              comparison: "critical",
            } as DashboardViewRequest,
          },
        ]
      : []),
    ...(canReports
      ? [
          {
            value: "lookahead",
            label: "Schedule lookahead",
            view: { kind: "lookahead", weeks: 2 } as DashboardViewRequest,
          },
          ...Object.entries(dashboardReportLabels).map(([report, label]) => ({
            value: `report:${report}`,
            label,
            view: { kind: "report", report } as DashboardViewRequest,
          })),
        ]
      : []),
    ...(
      [
        {
          value: "financials",
          label: "Profit and loss to date",
          view: { kind: "financials" },
        },
        {
          value: "governance",
          label: "Risks and decisions",
          view: { kind: "governance", register: "all" },
        },
        {
          value: "site-work",
          label: "Today and tomorrow",
          view: { kind: "site-work" },
        },
        {
          value: "packages",
          label: "Work packages",
          view: { kind: "packages" },
        },
        {
          value: "milestones",
          label: "Milestone alerts",
          view: { kind: "milestones" },
        },
        {
          value: "impact",
          label: "Schedule impact",
          view: { kind: "impact", days: 2 },
        },
      ] satisfies { value: string; label: string; view: DashboardViewRequest }[]
    ).filter((choice) => canRequestDashboardView(currentUser, choice.view)),
    ...(canRequestDashboardView(currentUser, { kind: "issues" })
      ? [
          {
            value: "issues",
            label: "Issues overview",
            view: { kind: "issues" } as const,
          },
        ]
      : []),
    ...(view.kind === "vendor-progress"
      ? [{ value: "vendor-progress", label: `Vendor: ${view.vendor}`, view }]
      : []),
    {
      value: "readiness",
      label: "Import & report data",
      view: { kind: "readiness" },
    },
  ];
  return (
    <div className="min-w-0 space-y-3">
      <div className={reviewStyles.workspaceToolbar}>
        <div className={reviewStyles.workspaceActions}>
          <FieldSelect
            aria-label="Dashboard view"
            className="w-auto min-w-36 max-w-full gap-3 font-semibold sm:min-w-44"
            leadingIcon={
              <LayoutDashboard
                aria-hidden="true"
                className="size-4 shrink-0 text-primary"
              />
            }
            placeholder="Choose a view"
            value={parsed.success ? viewKey(view) : ""}
            onValueChange={(value) => {
              const choice = choices.find((item) => item.value === value);
              if (choice) navigate(choice.view);
            }}
            options={[
              {
                label: "Programme",
                values: [
                  "overview",
                  "progress:overall",
                  "progress:current",
                  "progress:critical",
                  "report:schedule",
                  "lookahead",
                  "packages",
                  "milestones",
                  "site-work",
                  "impact",
                ],
              },
              {
                label: "Equipment and sign-off",
                values: [
                  "report:tags",
                  "report:tagging",
                  "report:documents",
                  "report:equipment",
                  "report:trend",
                  "report:handover",
                  "report:vendors",
                  "vendor-progress",
                ],
              },
              {
                label: "Work and issues",
                values: [
                  "report:tasks",
                  "issues",
                  "report:conformance",
                  "report:works-to-go",
                ],
              },
              {
                label: "Project data",
                values: ["financials", "governance", "readiness"],
              },
            ].flatMap((group) =>
              choices
                .filter((choice) => group.values.includes(choice.value))
                .map((choice) => ({
                  value: choice.value,
                  label: choice.label,
                  group: group.label,
                })),
            )}
          />
          {view.kind === "overview" &&
            canDashboard &&
            canUseCopilot(currentUser) && (
              <div className="relative">
                <Button
                  asChild
                  variant="outline"
                  className="min-h-11 border-teal-300 bg-teal-50 text-teal-950 hover:bg-teal-100"
                >
                  <a
                    id={DASHBOARD_BRIEFING_ID}
                    href={briefingFragment}
                    aria-haspopup="dialog"
                    aria-label="Brief me on this project"
                  >
                    <MessageSquareText aria-hidden className="size-4" />
                    Brief me
                  </a>
                </Button>
                <p
                  id={decodeURIComponent(briefingFragment.slice(1))}
                  role="status"
                  className="absolute left-0 top-full z-10 mt-1 hidden w-max rounded-md border bg-white px-3 py-2 text-sm text-slate-800 shadow-sm target:block"
                >
                  Opening project assistant…
                </p>
              </div>
            )}
          {view.kind !== "readiness" &&
            (view.kind !== "overview" || params.get("analysis") === "full") && (
              <Button
                className="hidden sm:inline-flex"
                variant="ghost"
                onClick={() => navigate({ kind: "readiness" })}
              >
                <FileCheck2 aria-hidden className="size-4" /> Review import
              </Button>
            )}
        </div>
        {canDashboard &&
          view.kind === "overview" &&
          params.get("analysis") === "full" && (
            <PersonalViewSettings project={project} />
          )}
      </div>
      <div
        key={pending?.requestId ?? "manual"}
        ref={canvas}
        className="min-w-0 scroll-mt-24"
        aria-label="Dashboard canvas"
        aria-live="polite"
      >
        {view.kind === "vendor-progress" ||
        view.kind === "impact" ||
        (view.kind === "report" && legacy.has(view.report)) ? (
          <OverviewDetailsData>{content}</OverviewDetailsData>
        ) : (
          content
        )}
      </div>
    </div>
  );
}
