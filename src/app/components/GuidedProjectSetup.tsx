"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, FileUp, ListPlus, Sparkles } from "lucide-react";
import { commissioning } from "@/lib/commissioning";
import { dashboardViewHref } from "@/lib/dashboard-views";
import {
  ASSISTANT_OPEN_EVENT,
  type AssistantEntryRequest,
} from "@/lib/assistant-entry";
import type { Project } from "@/lib/domain";
import { useApp } from "../contexts/AppContext";
import { AppShell } from "./AppShell";
import { Button } from "./ui/button";
import { CreateProjectForm } from "./ProjectSetup";
import { SetupActivityForm } from "./SetupActivityForm";
import { useLinkedProject } from "./useLinkedProject";

export function GuidedProjectSetup({ aiReady }: { aiReady: boolean }) {
  const linked = useLinkedProject();
  const project =
    linked.requested && !linked.opening && !linked.unavailable
      ? linked.project
      : undefined;
  const state = commissioning(project);
  const hasSchedule = Boolean(
    state.schedule.length ||
    state.sourceProgrammeSummary?.activities ||
    state.workingSchedule?.addedActivities.length,
  );
  const step = project ? (hasSchedule ? 3 : 2) : 1;
  return (
    <AppShell
      title="Project setup"
      back="/overview"
      projectScoped={Boolean(project)}
    >
      <div className="mx-auto max-w-3xl space-y-6 pb-8">
        {linked.unavailable ? (
          <p role="alert">
            This project is unavailable to your account.{" "}
            <Link className="text-blue-700 underline" href="/overview">
              Return to Dashboard
            </Link>
          </p>
        ) : linked.opening ? (
          <p role="status">Opening your project…</p>
        ) : (
          <>
            <ol
              className="grid grid-cols-3 border-b text-sm"
              aria-label="Setup progress"
            >
              {["Project", "Schedule", "Report"].map((label, index) => (
                <li
                  key={label}
                  aria-current={step === index + 1 ? "step" : undefined}
                  className={`flex min-h-11 items-center gap-2 border-b-2 px-2 ${step === index + 1 ? "border-blue-700 font-semibold text-blue-800" : "border-transparent text-slate-600"}`}
                >
                  {step > index + 1 ? (
                    <Check className="size-4" aria-label="Completed" />
                  ) : (
                    <span aria-hidden="true">{index + 1}.</span>
                  )}
                  {label}
                </li>
              ))}
            </ol>
            {project ? (
              <ProjectNextStep
                key={project.id}
                project={project}
                aiReady={aiReady}
                hasSchedule={hasSchedule}
              />
            ) : (
              <section className="space-y-5 rounded-xl border bg-white p-5 sm:p-8">
                <div>
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-950">
                    Create a project
                  </h2>
                  <p className="mt-2 max-w-prose text-sm leading-6 text-slate-600">
                    Start with your site details. You can add activities by hand
                    or bring a Primavera P6 schedule.
                  </p>
                </div>
                <CreateProjectForm guided />
              </section>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}

function ProjectNextStep({
  project,
  aiReady,
  hasSchedule,
}: {
  project: Project;
  aiReady: boolean;
  hasSchedule: boolean;
}) {
  const [mode, setMode] = useState<"choose" | "manual" | "ai">("choose");
  const { isOnline } = useApp();
  const query = new URLSearchParams({ projectId: project.id });
  const reportHref = dashboardViewHref(project.id, {
    kind: "report",
    report: "schedule",
  });
  return (
    <>
      <section className="space-y-6 rounded-xl border bg-white p-5 sm:p-8">
        <div>
          <h2 className="break-words text-2xl font-semibold tracking-tight text-slate-950">
            {project.name}
          </h2>
          <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
            <Check className="size-4 text-emerald-700" /> Project created ·{" "}
            {project.location}
          </p>
          <Link
            className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-primary underline underline-offset-4"
            href={`/project-details?projectId=${encodeURIComponent(project.id)}`}
          >
            Project details <ArrowRight className="size-4" />
          </Link>
        </div>
        {hasSchedule ? (
          <div className="space-y-4 border-t pt-5">
            <h3 className="text-lg font-semibold">
              Your schedule is ready to review
            </h3>
            <p className="text-sm leading-6 text-slate-600">
              Open the report to see the scheduled activities and the records
              behind the total.
            </p>
            <Button asChild>
              <Link href={reportHref}>
                View schedule report <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        ) : mode === "choose" ? (
          <div className="space-y-4 border-t pt-5">
            <h3 className="text-lg font-semibold">
              How would you like to add your first activity?
            </h3>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => setMode("manual")}>
                <ListPlus /> Add an activity
              </Button>
              <Button asChild variant="outline">
                <Link href={`/schedule?${query}&setup=import`}>
                  <FileUp /> Import P6 (.xer)
                </Link>
              </Button>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              {aiReady ? (
                <Button
                  variant="outline"
                  disabled={!isOnline}
                  onClick={() => setMode("ai")}
                >
                  <Sparkles /> Draft with AI
                </Button>
              ) : (
                <p className="text-sm text-slate-600">
                  AI suggestions are unavailable. Use the guided form to add an
                  activity.
                </p>
              )}
              <Link
                href={`/overview?${query}`}
                className="inline-flex min-h-11 items-center text-sm text-blue-700 underline underline-offset-4"
              >
                Do this later
              </Link>
            </div>
          </div>
        ) : (
          <SetupActivityForm
            project={project}
            initialAI={mode === "ai"}
            aiReady={aiReady}
            onClose={() => setMode("choose")}
          />
        )}
      </section>
      <Button
        variant="outline"
        onClick={() =>
          window.dispatchEvent(
            new CustomEvent<AssistantEntryRequest>(ASSISTANT_OPEN_EVENT, {
              detail: {
                projectId: project.id,
                sourceView: false,
                input: "text",
              },
            }),
          )
        }
      >
        <Sparkles /> Ask about project setup
      </Button>
      <details className="border-t px-1">
        <summary className="min-h-12 cursor-pointer content-center rounded text-sm font-semibold">
          Set up equipment, tags and people
        </summary>
        <ul className="divide-y text-sm">
          {[
            ["Add equipment and choose its tags", `/commissioning?${query}`],
            [
              "Configure required tag steps",
              `/checksheets?${query}&view=requirements`,
            ],
            ["Give the team access", `/supervisor?view=team&${query}`],
          ].map(([label, href]) => (
            <li key={href}>
              <Link
                className="flex min-h-12 items-center justify-between gap-3 text-blue-700 hover:underline"
                href={href}
              >
                {label}
                <ArrowRight className="size-4" />
              </Link>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
