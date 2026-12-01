"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { commissioning } from "@/lib/commissioning";
import type { Project } from "@/lib/domain";
import { Button } from "./ui/button";

export function ProjectGettingStarted({
  project,
  taskCount,
  canPlan,
  canWork,
  compact = false,
}: {
  project: Project;
  taskCount: number;
  canPlan: boolean;
  canWork: boolean;
  compact?: boolean;
}) {
  const state = commissioning(project);
  const steps = [
    {
      title: "Assets",
      description:
        "The equipment in your project, with its location and commissioning stages.",
      href: "/commissioning",
      action: state.assets.length ? "Open assets" : "Add equipment",
      count: state.assets.length,
      unit: "equipment records",
      allowed: canPlan,
    },
    {
      title: "Schedule",
      description:
        "The dates, durations and dependencies that sequence the work.",
      href: "/schedule",
      action:
        (state.sourceProgrammeSummary?.activities ?? state.schedule.length)
          ? "Open schedule"
          : "Plan activities",
      count: state.sourceProgrammeSummary?.activities ?? state.schedule.length,
      unit: "planned activities",
      allowed: canPlan,
    },
    {
      title: "Tasks",
      description:
        "The work and test records assigned to your team, including tag reviews.",
      href: "/supervisor",
      action: taskCount ? "Open tasks" : "Create work records",
      count: taskCount,
      unit: "work records",
      allowed: canWork,
    },
  ];
  const Heading = compact ? "h3" : "h2";
  const nextStep = steps.find((step) => step.allowed && !step.count);
  return (
    <section
      className="rounded-xl border bg-white p-5 sm:p-6"
      aria-labelledby="project-start-title"
    >
      <Heading
        id="project-start-title"
        className={`${compact ? "text-base" : "text-xl"} font-semibold`}
      >
        {compact ? "Complete project setup" : "Build your project workspace"}
      </Heading>
      {!compact && (
        <p className="mt-2 max-w-prose text-sm text-slate-600">
          Start with the equipment, plan the schedule, then assign work to your
          team. Your progress will appear here as records are added.
        </p>
      )}
      <ul className="mt-4 divide-y">
        {steps.map((step) => (
          <li
            key={step.title}
            className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6"
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {step.title}
                {step.count > 0 && (
                  <span className="ml-2 text-xs font-normal text-slate-600">
                    {step.count} {step.unit}
                  </span>
                )}
              </p>
              <p className="mt-1 max-w-prose text-sm text-slate-600">
                {step.description}
              </p>
            </div>
            {step.allowed ? (
              <Button
                variant={step === nextStep ? "default" : "outline"}
                asChild
                className="min-h-11 self-start sm:self-auto"
              >
                <Link href={step.href}>
                  {step.action}
                  <ArrowUpRight className="size-4" />
                </Link>
              </Button>
            ) : (
              <span className="text-xs text-slate-600 sm:shrink-0">
                Managed by your project administrator
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
