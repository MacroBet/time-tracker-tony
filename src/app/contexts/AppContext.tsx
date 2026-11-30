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
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { type Bootstrap, type Company } from "@/lib/domain";
import { apiRequest } from "@/lib/api-client";
import { readRecentProject, recentProjectKey } from "@/lib/recent-project";
const subscribeRecent = (callback: () => void) => {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
};
interface AppContextType extends Bootstrap {
  selectedProjectId: string;
  selectProject: (id: string) => void;
  currentCompany: Company | null;
  isOnline: boolean;
  lastSyncTime: Date | null;
  refreshData: () => Promise<void>;
  logout: () => Promise<void>;
  mutate: <T>(url: string, options: RequestInit) => Promise<T>;
}
const AppContext = createContext<AppContextType | undefined>(undefined);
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
}: {
  children: ReactNode;
  initialData: Bootstrap;
}) {
  const [data, setData] = useState(initialData);
  const [selected, setSelected] = useState<string | null>(null);
  const userId = data.currentUser.id,
    mode = data.mode;
  const recent = useSyncExternalStore(
    subscribeRecent,
    () => readRecentProject(userId, mode),
    () => null,
  );
  const preferred = selected ?? recent;
  const projectId =
    data.projects.find((p) => p.id === preferred)?.id ??
    (mode === "demo"
      ? data.projects.find((p) => p.id === "p-demo-rich")?.id
      : undefined) ??
    data.projects[0]?.id ??
    "";
  const selectProject = useCallback(
    (id: string) => {
      setSelected(id);
      try {
        window.localStorage.setItem(recentProjectKey(userId, mode), id);
      } catch {
        /* The selected project remains available in this tab. */
      }
    },
    [userId, mode],
  );
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const router = useRouter();
  const syncOrder = useRef({ started: 0, applied: 0 });
  const refreshData = useCallback(async () => {
    const order = ++syncOrder.current.started;
    const next = await apiRequest<Bootstrap>("/api/bootstrap");
    if (order < syncOrder.current.applied) return;
    syncOrder.current.applied = order;
    setData(next);
    setLastSyncTime(new Date());
  }, []);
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
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
      router.replace("/");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Sign-out failed.");
    }
  }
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
        lastSyncTime,
        refreshData,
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
