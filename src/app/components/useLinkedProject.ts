"use client";
import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { useApp } from "../contexts/AppContext";

/** An explicit project link takes precedence over the last project opened on this device. */
export function useLinkedProject() {
  const { projects, selectedProjectId, selectProject } = useApp();
  const requested = useSearchParams().get("projectId");
  const available = projects.some((project) => project.id === requested);
  useEffect(() => {
    if (requested && available && selectedProjectId !== requested)
      selectProject(requested);
  }, [requested, available, selectedProjectId, selectProject]);
  return {
    requested,
    unavailable: Boolean(requested && !available),
    opening: Boolean(requested && available && selectedProjectId !== requested),
    project: projects.find(
      (project) => project.id === (requested || selectedProjectId),
    ),
  };
}
