"use client";

import { useMemo } from "react";
import { isClosed } from "@/lib/domain";
import { hasModule } from "@/lib/module-access";
import {
  canReadProjectResources,
  projectResourceRoster,
} from "@/lib/project-resources";
import { useApp } from "../contexts/AppContext";
import { AppShell } from "./AppShell";
import { useLinkedProject } from "./useLinkedProject";
import Link from "./WorkspaceLink";

export function ProjectResources() {
  const { currentUser, users, memberships, companies, tasks } = useApp();
  const { project, unavailable, opening } = useLinkedProject();
  const projectId = project?.id;
  const people = useMemo(
    () =>
      projectId ? projectResourceRoster(projectId, memberships, users) : [],
    [projectId, memberships, users],
  );
  const canTasks = hasModule(currentUser, "tasks");
  const work = useMemo(() => {
    const counts = new Map<string, number>();
    if (canTasks)
      for (const task of tasks) {
        if (
          task.projectId === projectId &&
          task.assignedTo &&
          !isClosed(task)
        ) {
          counts.set(task.assignedTo, (counts.get(task.assignedTo) ?? 0) + 1);
        }
      }
    return counts;
  }, [tasks, projectId, canTasks]);
  const organisations = new Map(companies.map((c) => [c.id, c.name]));
  return (
    <AppShell title="Resources" wide>
      {unavailable || !canReadProjectResources(currentUser) ? (
        <p role="alert">This project is unavailable to your account.</p>
      ) : opening ? (
        <p role="status">Opening your project…</p>
      ) : !project ? (
        <p>Select a project to view its resources.</p>
      ) : (
        <section
          className="mx-auto max-w-4xl rounded-lg border bg-card px-4 sm:px-7"
          aria-label="Project resources"
        >
          <header className="flex flex-wrap items-center justify-between gap-2 border-b py-4">
            <div className="min-w-0">
              <h2 className="break-words text-xl font-semibold">
                {project.name}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {people.length}{" "}
                {people.length === 1 ? "project member" : "project members"}
              </p>
            </div>
            <Link
              href={
                "/overview?" + new URLSearchParams({ projectId: project.id })
              }
              className="inline-flex min-h-11 items-center text-sm font-medium underline"
            >
              Dashboard
            </Link>
          </header>
          {people.length ? (
            <table className="w-full table-fixed text-left text-sm">
              <caption className="sr-only">
                Members assigned to {project.name}
              </caption>
              <thead className="border-b text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="w-1/2 py-3">
                    Person
                  </th>
                  <th scope="col" className="py-3">
                    Role
                  </th>
                  {canTasks && (
                    <th scope="col" className="py-3 text-right">
                      Open tasks
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y">
                {people.map((person) => (
                  <tr key={person.id}>
                    <th
                      scope="row"
                      className="break-words py-3 pr-2 font-semibold"
                    >
                      {person.name}
                      {organisations.get(person.companyId) && (
                        <span className="block text-xs font-normal text-muted-foreground">
                          {organisations.get(person.companyId)}
                        </span>
                      )}
                    </th>
                    <td className="break-words py-3 capitalize">
                      {person.role}
                    </td>
                    {canTasks && (
                      <td className="py-3 text-right tabular-nums">
                        {work.get(person.id) ?? 0}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="py-5 text-sm text-muted-foreground">
              No members are assigned to this project.
            </p>
          )}
        </section>
      )}
    </AppShell>
  );
}
