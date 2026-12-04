"use client";
import Link from "./WorkspaceLink";
import { ArrowRight, FolderPlus } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";

export function AssignedProjects() {
  const { currentUser, projects, memberships } = useApp();
  const memberOf = new Set(
    memberships
      .filter((m) => m.userId === currentUser.id)
      .map((m) => m.projectId),
  );
  const assigned = projects
    .filter((p) => memberOf.has(p.id))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
  return (
    <section className="mx-auto max-w-3xl rounded-lg border bg-card px-4 sm:px-7">
      <header className="flex items-center justify-between gap-3 border-b py-4">
        <h2 className="text-xl font-semibold">Your projects</h2>
        {currentUser.role === "admin" && (
          <Link
            href="/setup"
            className="inline-flex min-h-11 items-center gap-2 text-sm font-medium underline"
          >
            <FolderPlus size={16} aria-hidden="true" />
            Create project
          </Link>
        )}
      </header>
      {assigned.length ? (
        <ul className="divide-y">
          {assigned.map((p) => (
            <li key={p.id}>
              <Link
                href={"/overview?" + new URLSearchParams({ projectId: p.id })}
                className="flex min-h-14 items-center justify-between gap-4 py-3 hover:text-primary"
              >
                <span className="min-w-0 break-words">
                  <span className="block font-semibold">{p.name}</span>
                  {p.location && (
                    <span className="text-sm text-muted-foreground">
                      {p.location}
                    </span>
                  )}
                </span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="py-4 text-sm text-muted-foreground">
          No projects are assigned to your account.
        </p>
      )}
    </section>
  );
}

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
