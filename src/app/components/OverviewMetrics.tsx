"use client";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { hasModule } from "@/lib/commissioning";
import { projectDate } from "@/lib/domain";
import { defaultWorkspaceProject } from "@/lib/recent-project";
import {
  currentOverviewMetrics,
  overviewViewer,
  type OverviewMetrics,
  type OverviewPreload,
} from "@/lib/overview-metrics";
import { apiRequest } from "@/lib/api-client";
import { useApp } from "../contexts/AppContext";

type Preload = {
  requestedId?: string;
  viewer: string;
  metrics: OverviewPreload;
};
const InitialMetrics = createContext<Preload | null>(null);

export function OverviewMetricsProvider({
  initial,
  children,
}: {
  initial: Preload;
  children: ReactNode;
}) {
  return (
    <InitialMetrics.Provider value={initial}>
      {children}
    </InitialMetrics.Provider>
  );
}

export function useOverviewMetrics(
  projectId: string,
  version: number,
  retry = 0,
) {
  const { currentUser, memberships, projects, mode, refreshData } = useApp();
  const initial = useContext(InitialMetrics);
  const viewer = overviewViewer(currentUser);
  const allowed =
    currentUser.role !== "worker" &&
    hasModule(currentUser, "dashboard") &&
    memberships.some(
      (m) => m.userId === currentUser.id && m.projectId === projectId,
    );
  const day = projectDate();
  const key = JSON.stringify([viewer, projectId, allowed, version, day, retry]);
  const initialId =
    initial?.requestedId ?? defaultWorkspaceProject(projects, mode)?.id;
  const preload =
    !retry && viewer === initial?.viewer && projectId === initialId
      ? initial.metrics
      : null;
  const [response, setResponse] = useState<{
    key: string;
    data?: OverviewMetrics;
    error?: string;
  }>();

  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    async function read() {
      const loaded = await preload;
      if (controller.signal.aborted) return;
      if (
        loaded?.projectId === projectId &&
        currentOverviewMetrics(loaded.data, version, day)
      ) {
        setResponse({ key, data: loaded.data });
        return;
      }
      const live = await apiRequest<OverviewMetrics>(
        `/api/projects/${encodeURIComponent(projectId)}/dashboard-metrics`,
        { signal: controller.signal },
      );
      if (controller.signal.aborted) return;
      if (!currentOverviewMetrics(live, version, day)) {
        // A concurrent save may have landed between the bootstrap and the Schedule read.
        await refreshData();
        throw new Error("Schedule changed. Refresh the Dashboard.");
      }
      setResponse({ key, data: live });
    }
    void read().catch((error: unknown) => {
      if (!controller.signal.aborted)
        setResponse({
          key,
          error:
            error instanceof Error
              ? error.message
              : "Could not load Schedule activities.",
        });
    });
    return () => controller.abort();
  }, [allowed, day, key, preload, projectId, refreshData, version]);
  return allowed && response?.key === key ? response : undefined;
}
