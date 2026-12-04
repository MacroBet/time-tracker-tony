"use client";
import {
  useEffect,
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { type Bootstrap, type Company } from "@/lib/domain";
import { apiRequest, ApiRequestError } from "@/lib/api-client";
import {
  readWorkspaceUpdate,
  workspaceAccessChange,
} from "@/lib/workspace-refresh";
import {
  defaultWorkspaceProject,
  readRecentProject,
  recentProjectKey,
  recentProjectCookie,
} from "@/lib/recent-project";
function workspaceProjectSelection(userId: string, mode: Bootstrap["mode"]) {
  let selected: string | null = null;
  const listeners = new Set<() => void>();
  return {
    read: () => selected ?? readRecentProject(userId, mode),
    subscribe(listener: () => void) {
      listeners.add(listener);
      window.addEventListener("storage", listener);
      return () => {
        listeners.delete(listener);
        window.removeEventListener("storage", listener);
      };
    },
    select(id: string) {
      if (selected === id) return;
      selected = id;
      try {
        window.localStorage.setItem(recentProjectKey(userId, mode), id);
      } catch {
        /* The selected project remains available in this tab. */
      }
      document.cookie = `${recentProjectCookie(userId, mode)}=${encodeURIComponent(id)}; Path=/overview; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
      listeners.forEach((listener) => listener());
    },
  };
}
interface AppContextType extends Bootstrap {
  selectedProjectId: string;
  selectProject: (id: string) => void;
  currentCompany: Company | null;
  isOnline: boolean;
  syncTime: ReturnType<typeof workspaceSyncTime>;
  refreshData: () => Promise<void>;
  readOverviewDetails: () => Promise<void>;
  logout: () => Promise<void>;
  mutate: <T>(url: string, options: RequestInit) => Promise<T>;
}
const AppContext = createContext<AppContextType | undefined>(undefined);
type WorkspaceRefreshStatus = "ready" | "updating" | "unavailable";
// Only views that display sync time or connection status subscribe to validation.
function workspaceSyncTime() {
  let latest: Date | null = null;
  let latestRequest = 0;
  let status: WorkspaceRefreshStatus = "ready";
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  return {
    read: () => latest,
    status: () => status,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    started(order: number) {
      latestRequest = order;
      if (status === "updating") return;
      status = "updating";
      notify();
    },
    updated(order: number) {
      latest = new Date();
      if (order === latestRequest) status = "ready";
      notify();
    },
    failed(order: number) {
      if (order !== latestRequest) return;
      status = "unavailable";
      notify();
    },
  };
}
const subscribeOnline = (callback: () => void) => {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
};
export function AppProvider({
  children,
  initialData,
  initialValidator,
}: {
  children: ReactNode;
  initialData: Bootstrap;
  initialValidator: string;
}) {
  const [data, setData] = useState(initialData);
  const [selection] = useState(() =>
    workspaceProjectSelection(initialData.currentUser.id, initialData.mode),
  );
  const requested = useSearchParams().get("projectId");
  const linkedId = data.projects.find(
    (project) => project.id === requested,
  )?.id;
  const defaultId = defaultWorkspaceProject(data.projects, data.mode)?.id ?? "";
  const servedId = data.overview ? (data.overview.projectId ?? "") : undefined;
  // Persisting an already-rendered deep link must not interrupt hydration.
  const projectId = useSyncExternalStore(
    selection.subscribe,
    () => {
      if (servedId !== undefined) return servedId;
      if (linkedId) return linkedId;
      const recent = selection.read();
      return (
        data.projects.find((project) => project.id === recent)?.id ?? defaultId
      );
    },
    () => servedId ?? linkedId ?? defaultId,
  );
  const selectProject = selection.select;
  // Apply authorised deep links during server render, then retain that choice for other routes.
  useEffect(() => {
    const current = servedId ?? linkedId;
    if (current) selectProject(current);
  }, [linkedId, servedId, selectProject]);
  const [syncTime] = useState(workspaceSyncTime);
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const router = useRouter();
  const syncOrder = useRef({ started: 0, applied: 0 });
  const validator = useRef<string | null>(initialValidator);
  const displayed = useRef(initialData);
  const leaving = useRef(false);
  useEffect(() => {
    leaving.current = false;
    return () => {
      leaving.current = true;
    };
  }, []);
  const detailed = useRef(initialData.overview?.detailed ?? false);
  const detailRequest = useRef<Promise<void> | null>(null);
  const [recheckingAccess, setRecheckingAccess] = useState(false);
  const refreshData = useCallback(async () => {
    const order = ++syncOrder.current.started;
    syncTime.started(order);
    try {
      const projection = displayed.current.overview;
      const params = new URLSearchParams({ scope: "overview" });
      const active =
        projection?.projectId ??
        (projection
          ? new URLSearchParams(location.search).get("projectId")
          : null);
      if (active) params.set("projectId", active);
      if (detailed.current) params.set("detail", "1");
      const endpoint = projection
        ? "/api/bootstrap?" + params
        : "/api/bootstrap";
      let next = await readWorkspaceUpdate(validator.current, endpoint);
      if (leaving.current || order < syncOrder.current.applied) return;
      // Another refresh may have applied changed data while this conditional read was in flight.
      if (!next.data && validator.current !== next.validator)
        next = await readWorkspaceUpdate(null, endpoint);
      if (leaving.current || order < syncOrder.current.applied) return;
      syncOrder.current.applied = order;
      const change =
        next.data && workspaceAccessChange(displayed.current, next.data);
      if (change) {
        leaving.current = true;
        setRecheckingAccess(true);
        if (change === "account") window.location.replace("/");
        else window.location.reload();
        return;
      }
      validator.current = next.validator;
      if (next.data) {
        displayed.current = next.data;
        setData(next.data);
      }
      syncTime.updated(order);
    } catch (error) {
      if (!leaving.current) syncTime.failed(order);
      if (
        !leaving.current &&
        order >= syncOrder.current.applied &&
        error instanceof ApiRequestError &&
        (error.status === 401 ||
          (error.status === 403 && displayed.current.overview))
      ) {
        leaving.current = true;
        setRecheckingAccess(true);
        window.location.replace("/");
      }
      throw error;
    }
  }, [syncTime]);
  const readOverviewDetails = useCallback(() => {
    if (!displayed.current.overview || displayed.current.overview.detailed)
      return Promise.resolve();
    detailed.current = true;
    return (detailRequest.current ??= refreshData().finally(() => {
      detailRequest.current = null;
    }));
  }, [refreshData]);
  useEffect(() => {
    let refreshing = false;
    const refresh = () => {
      if (
        refreshing ||
        !navigator.onLine ||
        document.visibilityState !== "visible"
      )
        return;
      refreshing = true;
      void refreshData()
        .catch(() => {})
        .finally(() => {
          refreshing = false;
        });
    };
    const timer = window.setInterval(refresh, 20000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [refreshData]);
  async function mutate<T>(url: string, options: RequestInit) {
    if (!navigator.onLine)
      throw new Error("You are offline. Reconnect before saving.");
    const result = await apiRequest<T>(url, options);
    try {
      await refreshData();
    } catch {
      toast.warning(
        "Saved, but the view could not refresh. Reload when connected.",
      );
    }
    return result;
  }
  async function logout() {
    leaving.current = true;
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      router.replace("/");
      router.refresh();
    } catch (error) {
      leaving.current = false;
      toast.error(error instanceof Error ? error.message : "Sign-out failed.");
    }
  }
  if (recheckingAccess)
    return (
      <p role="status" className="p-4 text-sm">
        Updating workspace access…
      </p>
    );
  return (
    <AppContext.Provider
      value={{
        ...data,
        selectedProjectId: projectId,
        selectProject,
        currentCompany:
          data.companies.find((c) => c.id === data.currentUser.companyId) ??
          null,
        isOnline,
        syncTime,
        refreshData,
        readOverviewDetails,
        logout,
        mutate,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used within AppProvider.");
  return context;
}

export function useLastSyncTime() {
  const { syncTime } = useApp();
  return useSyncExternalStore(syncTime.subscribe, syncTime.read, () => null);
}

export function useWorkspaceRefreshStatus(): WorkspaceRefreshStatus {
  const { syncTime } = useApp();
  return useSyncExternalStore(
    syncTime.subscribe,
    syncTime.status,
    () => "ready",
  );
}
