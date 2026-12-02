"use client";

import { useMemo } from "react";
import {
  buildIssueCharts,
  issueRecordsHref,
  projectIssues,
} from "@/lib/dashboard-issues";
import { canRequestDashboardView } from "@/lib/dashboard-view-context";
import { projectDate } from "@/lib/domain";
import { useApp } from "../contexts/AppContext";
import { IssueCharts } from "./IssueCharts";

const calendar = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function useProjectIssues(projectId: string) {
  const { tasks, companies, users, projects, currentUser } = useApp();
  const project = projects.find((entry) => entry.id === projectId);
  const allowed =
    !!project && canRequestDashboardView(currentUser, { kind: "issues" });
  const today = projectDate();
  const issues = useMemo(
    () =>
      allowed ? projectIssues(tasks, companies, projectId, today, users) : [],
    [allowed, tasks, companies, projectId, today, users],
  );
  const context =
    project &&
    project.name +
      " · As of " +
      calendar.format(new Date(today + "T12:00:00Z"));
  return { allowed, issues, context };
}

export function focusIssueRecords() {
  const records = document.getElementById("issue-records");
  if (!records) return;
  records.focus({ preventScroll: true });
  records.scrollIntoView({ block: "start", behavior: "instant" });
}

export function openIssueRecords(href: string) {
  const current = new URL(window.location.href);
  const next = new URL(href, current);
  if (
    next.origin !== current.origin ||
    next.pathname !== current.pathname ||
    (current.searchParams.has("projectId") &&
      current.searchParams.get("projectId") !==
        next.searchParams.get("projectId"))
  ) {
    window.location.assign(href);
    return;
  }
  if (current.href !== next.href) window.history.pushState(null, "", href);
  // A mounted register may already have this exact URL. A newly mounted report
  // also focuses the register after its filtered records have rendered.
  if (document.getElementById("issue-records"))
    requestAnimationFrame(focusIssueRecords);
}

export function DashboardIssueSummary({ projectId }: { projectId: string }) {
  const { allowed, issues, context } = useProjectIssues(projectId);
  const data = useMemo(() => buildIssueCharts(issues), [issues]);
  if (!allowed) return null;
  return (
    <IssueCharts
      data={data}
      context={context}
      hrefFor={(filters) => issueRecordsHref(projectId, filters)}
      onSelect={(filters) =>
        openIssueRecords(issueRecordsHref(projectId, filters))
      }
    />
  );
}
