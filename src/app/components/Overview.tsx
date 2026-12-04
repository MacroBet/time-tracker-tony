"use client";
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { useApp } from "../contexts/AppContext";
import { AppShell } from "./AppShell";
import type { ReportRequest } from "./CommissioningReport";
import {
  DashboardPanel,
  DashboardLayout,
  useProjectView,
} from "./ProjectViewSettings";
import { useLinkedProject } from "./useLinkedProject";
import { DashboardWorkspace } from "./DashboardWorkspace";
import { OverviewDetailsData } from "./OverviewDetailsData";
import { ProjectStart } from "./ProjectStart";
import { DashboardScheduleOverview } from "./ScheduleActivityReport";
import { DashboardTaskGraphics } from "./DashboardGraphics";
import { DashboardIssueSummary } from "./DashboardIssueSummary";
import { BimOverview } from "./BimProgress";
import { canRequestDashboardView } from "@/lib/dashboard-view-context";
import {
  DashboardExecutiveOverview,
  OverviewDepthLink,
} from "./DashboardExecutiveOverview";

const ExpandedDashboard = dynamic(
  () => import("./ExpandedDashboard").then((m) => m.ExpandedDashboard),
  { loading: () => <p role="status">Loading project details…</p> },
);
const ReportDialog = dynamic(
  () => import("./CommissioningReport").then((m) => m.ReportDialog),
  { loading: () => <p role="status">Opening report…</p> },
);

export function Overview() {
  const data = useApp();
  const linked = useLinkedProject();
  const project = linked.project;
  const preferences = useProjectView(project);
  const detailed = useSearchParams().get("analysis") === "full";
  const [report, setReport] = useState<ReportRequest | null>(null);
  if (!project || linked.unavailable || linked.opening)
    return (
      <AppShell title="Dashboard">
        {linked.opening || linked.unavailable ? (
          <p className="text-sm text-slate-600">
            {linked.unavailable
              ? "This project is not available to your account."
              : "Opening the linked project…"}
          </p>
        ) : (
          <ProjectStart />
        )}
      </AppShell>
    );
  const tasks = data.tasks.filter((t) => t.projectId === project.id);
  const panels = preferences.value.dashboardPanels;
  const showTags = panels.includes("tags");
  return (
    <AppShell title="Dashboard" wide>
      <DashboardWorkspace
        key={`${project.id}:${data.currentUser.id}:${data.currentUser.role}:${JSON.stringify(data.currentUser.modules)}`}
        project={project}
        onOpen={setReport}
      >
        {detailed ? (
          <div className="space-y-5">
            <OverviewDepthLink projectId={project.id} detailed />
            <DashboardLayout panels={panels}>
              <DashboardScheduleOverview
                project={project}
                showTags={showTags}
              />
              {panels.includes("details") &&
                canRequestDashboardView(data.currentUser, {
                  kind: "issues",
                }) && <DashboardIssueSummary projectId={project.id} />}
              {showTags && <BimOverview project={project} />}
              <DashboardPanel id="summary" panels={panels}>
                <DashboardTaskGraphics
                  project={project}
                  tasks={tasks}
                  onOpen={setReport}
                />
              </DashboardPanel>
            </DashboardLayout>
            <MoreProjectDetails>
              <OverviewDetailsData>
                <ExpandedDashboard
                  project={project}
                  tasks={tasks}
                  panels={panels}
                  setReport={setReport}
                />
              </OverviewDetailsData>
            </MoreProjectDetails>
          </div>
        ) : (
          <DashboardExecutiveOverview project={project} panels={panels} />
        )}
      </DashboardWorkspace>
      {report && (
        <OverviewDetailsData>
          <ReportDialog
            key={project.id}
            project={project}
            request={report}
            onClose={() => setReport(null)}
          />
        </OverviewDetailsData>
      )}
    </AppShell>
  );
}

function MoreProjectDetails({ children }: { children: ReactNode }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <details onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary className="flex min-h-12 cursor-pointer items-center rounded-xl border bg-white px-4 py-3 text-sm font-semibold focus-visible:outline-blue-600">
        More project details
      </summary>
      {expanded && <div className="mt-4">{children}</div>}
    </details>
  );
}
