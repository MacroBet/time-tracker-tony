"use client";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useLinkedProject } from "./useLinkedProject";
import { useApp } from "../contexts/AppContext";
import { AppShell } from "./AppShell";
import { commissioning, hasModule } from "@/lib/commissioning";
import {
  emptyChecksheetState,
  type ChecksheetCommand,
} from "@/lib/checksheets";
import { EquipmentRaciAdmin } from "./EquipmentRaci";
import { TagRequirementsEditor } from "./TagRequirementsEditor";
import { ChecksheetWorkspace } from "./ChecksheetWorkspace";
import { WorksToGoWorkspace } from "./WorksToGoWorkspace";

export function ProjectQualityWorkspace() {
  const app = useApp(),
    [busy, setBusy] = useState(false);
  const linked = useLinkedProject(),
    params = useSearchParams();
  const project = linked.project;
  if (
    linked.unavailable ||
    linked.opening ||
    !hasModule(app.currentUser, "commissioning")
  )
    return (
      <AppShell title="Checksheets and remaining work">
        <p role={linked.opening ? "status" : "alert"}>
          {linked.opening
            ? "Opening the linked project…"
            : "This project or commissioning workspace is not available to your account."}
        </p>
      </AppShell>
    );
  if (!project)
    return (
      <AppShell title="Checksheets and remaining work">
        <p>No project assigned.</p>
      </AppShell>
    );
  const state = commissioning(project),
    tasks = app.tasks.filter((task) => task.projectId === project.id);
  const members = new Set(
    app.memberships
      .filter((m) => m.projectId === project.id)
      .map((m) => m.userId),
  );
  async function command(command: ChecksheetCommand) {
    setBusy(true);
    try {
      await app.mutate(`/api/projects/${project!.id}/checksheets`, {
        method: "PATCH",
        body: JSON.stringify({
          version: state.version,
          reason: `Checksheet workspace: ${command.kind}`,
          command,
        }),
      });
    } finally {
      setBusy(false);
    }
  }
  const props = {
    projectId: project.id,
    state: state.checksheets,
    assets: state.assets,
    enabledLevels: state.config.levels,
    currentUser: app.currentUser,
    tasks,
    attachments: app.attachments,
    onCommand: command,
    busy: busy || !app.isOnline,
  };
  const projectUsers = app.users.filter((user) => members.has(user.id));
  const editRequirements =
    params.get("view") === "requirements" && app.currentUser.role === "admin";
  const editRaci =
    params.get("view") === "raci" && app.currentUser.role === "admin";
  const raciHref = `/checksheets?projectId=${encodeURIComponent(project.id)}&view=raci`;
  return (
    <AppShell
      title={
        editRaci
          ? "Equipment RACI"
          : editRequirements
            ? "Tag requirements"
            : "Checksheets and remaining work"
      }
      subtitle={
        editRaci
          ? `${project.name} · Equipment standards, tag checklists and approval responsibilities.`
          : editRequirements
            ? `${project.name} · Assign responsibilities and publish requirements for each tag level.`
            : `${project.name} · Requirements, recorded answers and configured signatories.`
      }
      wide
    >
      {!app.isOnline && (
        <p
          role="status"
          className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
        >
          You’re offline. Reconnect before saving answers, signatures or
          remaining work.
        </p>
      )}
      {editRaci ? (
        <EquipmentRaciAdmin
          projectId={project.id}
          enabledLevels={state.config.levels}
          key={project.id}
          state={state.checksheets ?? emptyChecksheetState()}
          users={projectUsers}
          assets={state.assets}
          busy={props.busy}
          onCommand={command}
        />
      ) : editRequirements ? (
        <>
          <Link
            className="inline-flex min-h-11 items-center text-sm text-blue-700 underline"
            href={`/checksheets?projectId=${encodeURIComponent(project.id)}`}
          >
            Equipment checksheets
          </Link>
          <Link
            className="ml-4 inline-flex min-h-11 items-center text-sm text-blue-700 underline"
            href={raciHref}
          >
            Equipment RACI
          </Link>
          <TagRequirementsEditor
            key={project.id}
            projectId={project.id}
            state={state.checksheets ?? emptyChecksheetState()}
            users={projectUsers}
            assets={state.assets}
            enabledLevels={state.config.levels}
            schedule={state.schedule}
            busy={props.busy}
            onCommand={command}
          />
        </>
      ) : (
        <>
          {app.currentUser.role === "admin" && (
            <Link
              className="inline-flex min-h-11 items-center text-sm font-semibold text-blue-700 underline"
              href={`/checksheets?projectId=${encodeURIComponent(project.id)}&view=requirements`}
            >
              Manage tag requirements
            </Link>
          )}
          {app.currentUser.role === "admin" && (
            <Link
              className="ml-4 inline-flex min-h-11 items-center text-sm font-semibold text-blue-700 underline"
              href={raciHref}
            >
              Equipment RACI
            </Link>
          )}
          <ChecksheetWorkspace
            key={`checksheets-${project.id}-${params.toString()}`}
            {...props}
            initialTemplateId={params.get("templateId") ?? undefined}
            initialSheetId={params.get("sheet") ?? undefined}
            initialStepId={params.get("step") ?? undefined}
            initialRole={params.get("role") ?? undefined}
            initialLevel={params.get("level") ?? undefined}
            users={projectUsers}
          />
          <div className="border-t border-slate-200 pt-6">
            <WorksToGoWorkspace
              key={`remaining-work-${project.id}-${params.get("work") ?? ""}`}
              linkedWorkId={params.get("work") ?? undefined}
              {...props}
            />
          </div>
        </>
      )}
    </AppShell>
  );
}
