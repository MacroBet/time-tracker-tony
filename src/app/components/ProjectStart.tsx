"use client";
import Link from "./WorkspaceLink";
import { ArrowRight, FolderPlus } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";

export function ProjectStart() {
  const { currentUser, projects, selectedProjectId, selectProject } = useApp();
  const project = projects.find((row) => row.id === selectedProjectId);
  return (
    <section className="mx-auto w-full max-w-3xl space-y-6 rounded-xl border bg-white p-5 sm:p-8">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">
          Where would you like to start?
        </h2>
        <p className="mt-2 text-slate-600">
          {currentUser.role === "admin"
            ? "Explore a worked example or create your own project."
            : "Explore a worked example while your project administrator sets up access."}
        </p>
      </div>
      {project && (
        <Button asChild>
          <Link
            href={`/overview?projectId=${encodeURIComponent(project.id)}`}
            onClick={() => selectProject(project.id)}
          >
            Continue {project.name} <ArrowRight />
          </Link>
        </Button>
      )}
      <div className="divide-y border-y">
        <Link
          href="/demo"
          className="flex items-center justify-between gap-3 py-5 hover:text-blue-800"
        >
          <div>
            <span className="block font-semibold">Explore the demo</span>
            <span className="text-sm text-slate-600">
              Northbank · sample schedule, equipment and tag evidence
            </span>
          </div>
          <ArrowRight className="size-5 shrink-0" />
        </Link>
        {currentUser.role === "admin" && (
          <Link
            href="/setup"
            className="flex items-center justify-between gap-3 py-5 hover:text-blue-800"
          >
            <div>
              <span className="block font-semibold">Create a project</span>
              <span className="text-sm text-slate-600">
                Start empty and add your first schedule activity.
              </span>
            </div>
            <FolderPlus className="size-5 shrink-0" />
          </Link>
        )}
      </div>
    </section>
  );
}
