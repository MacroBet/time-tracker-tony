"use client";

import { useEffect, useState } from "react";
import { apiRequest } from "@/lib/api-client";
import type { ProjectDetailsRecord } from "@/lib/project-details";
import { useApp } from "../contexts/AppContext";

export function useProjectDetailsRecord(
  projectId: string,
  enabled: boolean,
  version: number,
) {
  const { currentUser, memberships, projects } = useApp();
  const detailsVersion = projects.find(
    (project) => project.id === projectId,
  )?.detailsVersion;
  const allowed =
    enabled &&
    memberships.some(
      (m) => m.userId === currentUser.id && m.projectId === projectId,
    );
  const [attempt, setAttempt] = useState(0);
  const access = JSON.stringify([
    projectId,
    currentUser.id,
    currentUser.role,
    currentUser.modules,
    allowed,
  ]);
  const [response, setResponse] = useState<{
    access: string;
    profile?: ProjectDetailsRecord;
    error?: string;
  } | null>(null);
  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    void apiRequest<ProjectDetailsRecord>(
      `/api/projects/${encodeURIComponent(projectId)}/details`,
      { signal: controller.signal },
    )
      .then((profile) => {
        if (controller.signal.aborted) return;
        if (profile.id !== projectId)
          throw new Error(
            "The project selection changed. Open Project Details again.",
          );
        setResponse((previous) =>
          previous?.access === access &&
          previous.profile &&
          previous.profile.version > profile.version
            ? previous
            : { access, profile },
        );
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted)
          setResponse({
            access,
            error:
              error instanceof Error
                ? error.message
                : "Could not load Project Details.",
          });
      });
    return () => controller.abort();
  }, [projectId, access, allowed, version, detailsVersion, attempt]);
  const current = allowed && response?.access === access ? response : null;
  return {
    profile: current?.profile ?? null,
    error: current?.error,
    reload: () => setAttempt((n) => n + 1),
    onSaved: (profile: ProjectDetailsRecord) => {
      if (allowed && profile.id === projectId) setResponse({ access, profile });
    },
  };
}
