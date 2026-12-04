"use client";
import { FieldMark } from "./FieldMark";
import { AssistantEntry } from "./AssistantEntry";
import { ContextualAssistant } from "./ContextualAssistant";
import { hasModule, type Module } from "@/lib/module-access";
import { canReadProjectDetails } from "@/lib/project-details";
import Link from "./WorkspaceLink";
import { usePathname, useSearchParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  LogOut,
  Settings,
  RefreshCw,
  LayoutDashboard,
  ListTodo,
  Users,
  Clock3,
  History,
  MessageSquare,
  Building2,
  Boxes,
  Tags,
  BookOpen,
  Bug,
  ShieldCheck,
  FileBarChart,
  GanttChart,
  MoreHorizontal,
  PanelLeftClose,
  Shield,
  ChartNoAxesCombined,
  type LucideIcon,
} from "lucide-react";
import { useId, useState, useSyncExternalStore, useTransition } from "react";
import { toast } from "sonner";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";
import { InfoPopover } from "./InfoPopover";
import { FieldSelect } from "./ui/field-select";
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "./ui/sheet";

type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  module?: Module;
};
const mobileTitles: Record<string, string> = {
  "Task management": "Tasks",
  "Team management": "People",
  "Management reports": "Reports",
  "Administrator control": "Admin",
  "Checksheets and remaining work": "Checksheets",
  "Project assistant": "Assistant",
  "Time & attendance": "Attendance",
  "Time tracking": "Time",
  "Activity details": "Activity",
  "Workspace feedback": "Feedback",
  "Task unavailable": "Unavailable",
};

// Page shells remount on navigation. Keep the desktop preference for this tab
// until the workspace is reloaded.
let desktopNavigationExpanded = false;
const navigationListeners = new Set<() => void>();
function subscribeToDesktopNavigation(listener: () => void) {
  navigationListeners.add(listener);
  return () => navigationListeners.delete(listener);
}
function toggleDesktopNavigation() {
  desktopNavigationExpanded = !desktopNavigationExpanded;
  navigationListeners.forEach((listener) => listener());
}

export function AppShell({
  title,
  subtitle,
  back,
  children,
  wide = false,
  projectScoped = true,
}: {
  title: string;
  subtitle?: string;
  back?: string;
  children: React.ReactNode;
  wide?: boolean;
  projectScoped?: boolean;
}) {
  const {
    currentUser,
    currentCompany,
    mode,
    isOnline,
    refreshData,
    logout,
    projects,
    selectedProjectId,
    selectProject,
  } = useApp();
  const [refreshing, setRefreshing] = useState(false);
  const [openingProject, startProjectNavigation] = useTransition();
  const [nextProject, setNextProject] = useState("");
  const [moreOpen, setMoreOpen] = useState(false);
  const expandedNavigation = useSyncExternalStore(
    subscribeToDesktopNavigation,
    () => desktopNavigationExpanded,
    () => false,
  );
  const sidebarNavigationId = useId();
  const desktopNavItemLayout = expandedNavigation
    ? "gap-3 px-3"
    : "justify-center";
  const toggleNavigationLabel = expandedNavigation
    ? "Collapse navigation"
    : "Expand navigation";
  const pathname = usePathname();
  const router = useRouter();
  const params = useSearchParams();
  const worker = currentUser.role === "worker";
  const view = params.get("view") || "tasks";
  const scopedPath = (path: string) =>
    selectedProjectId
      ? path + "?" + new URLSearchParams({ projectId: selectedProjectId })
      : path;
  const primary: NavigationItem[] = worker
    ? [
        {
          label: "Home",
          href: "/dashboard",
          icon: LayoutDashboard,
          module: "time",
        },
        {
          label: "My tasks",
          href: "/my-tasks",
          icon: ListTodo,
          module: "tasks",
        },
        { label: "Time", href: "/time", icon: Clock3, module: "time" },
        {
          label: "Assets",
          href: scopedPath("/assets"),
          icon: Boxes,
          module: "commissioning",
        },
      ]
    : [
        {
          label: "Dashboard",
          href: selectedProjectId
            ? `/overview?projectId=${encodeURIComponent(selectedProjectId)}`
            : "/overview",
          icon: LayoutDashboard,
          module: "dashboard",
        },
        {
          label: "Schedule",
          href: hasModule(currentUser, "commissioning")
            ? "/schedule"
            : "/schedule?view=overdue",
          icon: GanttChart,
          module: hasModule(currentUser, "commissioning")
            ? "commissioning"
            : "dashboard",
        },
        {
          label: "Assets",
          href: scopedPath("/assets"),
          icon: Boxes,
          module: "commissioning",
        },
        {
          label: "Tasks",
          href: "/supervisor",
          icon: ListTodo,
          module: "tasks",
        },
      ];
  const organization: NavigationItem[] = worker
    ? [
        {
          label: "Shift history",
          href: "/shift-history",
          icon: History,
          module: "time",
        },
      ]
    : [
        {
          label: "Tags",
          href: scopedPath("/tags"),
          icon: Tags,
          module: "reports",
        },
        {
          label: "People",
          href: "/supervisor?view=team",
          icon: Users,
          module: "team",
        },
        {
          label: "Time & attendance",
          href: "/supervisor?view=timesheets",
          icon: Clock3,
          module: "time",
        },
        {
          label: "Project library",
          href: "/library",
          icon: BookOpen,
          module: "commissioning",
        },
        ...(!hasModule(currentUser, "dashboard")
          ? [
              {
                label: "Dashboard reports",
                href: "/overview?tab=reports",
                icon: FileBarChart,
                module: "reports" as Module,
              },
            ]
          : []),
      ];
  const utilities: NavigationItem[] = [
    {
      label: "Checksheets & works to go",
      href: "/checksheets",
      icon: ShieldCheck,
      module: "commissioning",
    },
    ...(!worker
      ? [
          {
            label: "Project feedback",
            href: "/supervisor?view=feedback",
            icon: MessageSquare,
            module: "feedback" as Module,
          },
        ]
      : []),
    { label: "Settings", href: "/settings", icon: Settings },
    ...(currentUser.role === "admin"
      ? [
          { label: "Admin control", href: "/admin", icon: Shield },
          {
            label: "AI usage",
            href: "/admin/ai-usage",
            icon: ChartNoAxesCombined,
          },
        ]
      : []),
  ];
  const permitted = (items: NavigationItem[]) =>
    items.filter((item) => !item.module || hasModule(currentUser, item.module));
  const primaryNav = permitted(primary);
  const organizationNav = permitted(organization);
  const utilityNav = permitted(utilities);
  const secondaryNav = [...organizationNav, ...utilityNav];
  const active = (href: string) => {
    const [path, query] = href.split("?");
    return (
      (pathname === path ||
        (path === "/schedule" && pathname === "/overdue")) &&
      (path !== "/supervisor" ||
        view === new URLSearchParams(query).get("view") ||
        (!query && view === "tasks"))
    );
  };
  const secondaryActive = secondaryNav.some((item) => active(item.href));
  const initials = currentUser.name
    .split(" ")
    .map((n) => n[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  async function refresh() {
    setRefreshing(true);
    try {
      await refreshData();
      toast.success("Workspace refreshed");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Refresh failed");
    } finally {
      setRefreshing(false);
    }
  }
  return (
    <div className="app-workspace min-h-screen">
      <a
        href="#main-content"
        className="fixed left-4 top-3 z-[100] inline-flex min-h-11 -translate-y-24 items-center rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white focus:translate-y-0"
      >
        Skip to main content
      </a>
      <aside
        className={`workspace-sidebar fixed inset-y-0 left-0 z-30 hidden flex-col text-slate-300 lg:flex ${expandedNavigation ? "w-56" : "w-[72px]"}`}
      >
        <div
          className={`flex h-[70px] shrink-0 items-center border-b border-white/10 ${expandedNavigation ? "justify-between gap-2 px-3" : "justify-center"}`}
        >
          {expandedNavigation && (
            <Link
              href={primaryNav[0]?.href ?? "/settings"}
              className="flex min-h-11 min-w-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-blue-300"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/5">
                <FieldMark className="size-7 text-white" />
              </span>
              <span className="truncate font-semibold tracking-tight text-white">
                FieldTrack
              </span>
            </Link>
          )}
          <button
            type="button"
            aria-label={toggleNavigationLabel}
            title={toggleNavigationLabel}
            aria-expanded={expandedNavigation}
            aria-controls={sidebarNavigationId}
            onClick={toggleDesktopNavigation}
            className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-200 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-300"
          >
            {expandedNavigation ? (
              <PanelLeftClose className="size-5" aria-hidden="true" />
            ) : (
              <FieldMark className="size-8 text-white" />
            )}
          </button>
        </div>
        <div
          id={sidebarNavigationId}
          className={`workspace-rail-scroll min-h-0 flex-1 overflow-y-auto py-3 ${expandedNavigation ? "px-3" : "px-2"}`}
        >
          <nav
            aria-label="Project navigation"
            className={
              expandedNavigation ? "space-y-1" : "workspace-shortcuts space-y-1"
            }
          >
            {primaryNav.map((n) => (
              <Link
                key={n.href}
                href={n.href}
                pendingLabel={n.label}
                aria-current={active(n.href) ? "page" : undefined}
                title={expandedNavigation ? undefined : n.label}
                className={`flex min-h-11 items-center rounded-lg text-sm transition-colors focus-visible:outline-2 focus-visible:outline-blue-300 ${desktopNavItemLayout} ${active(n.href) ? "sidebar-link-active text-white" : "hover:bg-white/5 hover:text-white"}`}
              >
                <n.icon className="size-[18px] shrink-0" aria-hidden="true" />
                <span
                  className={
                    expandedNavigation ? undefined : "workspace-shortcut-label"
                  }
                >
                  {n.label}
                </span>
              </Link>
            ))}
          </nav>
          {organizationNav.length > 0 && (
            <div className="mt-3 border-t border-white/10 pt-2.5">
              {expandedNavigation && (
                <h2 className="mb-2 px-3 text-xs font-medium text-slate-400">
                  {worker ? "Your records" : "Organization"}
                </h2>
              )}
              <nav aria-label="Organization navigation" className="space-y-0.5">
                {organizationNav.map((item) => (
                  <Link
                    prefetch={false}
                    key={item.href}
                    href={item.href}
                    pendingLabel={item.label}
                    aria-current={active(item.href) ? "page" : undefined}
                    title={expandedNavigation ? undefined : item.label}
                    className={`flex min-h-11 items-center rounded-lg text-[13px] focus-visible:outline-2 focus-visible:outline-blue-300 ${desktopNavItemLayout} ${active(item.href) ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}
                  >
                    <item.icon
                      className="size-[18px] shrink-0"
                      aria-hidden="true"
                    />
                    <span
                      className={expandedNavigation ? undefined : "sr-only"}
                    >
                      {item.label}
                    </span>
                  </Link>
                ))}
              </nav>
            </div>
          )}
          <nav
            aria-label="Workspace tools"
            className="mt-3 space-y-0.5 border-t border-white/10 pt-2.5"
          >
            {utilityNav.map((item) => (
              <Link
                prefetch={false}
                key={item.href}
                href={item.href}
                pendingLabel={item.label}
                aria-current={active(item.href) ? "page" : undefined}
                title={expandedNavigation ? undefined : item.label}
                className={`flex min-h-11 items-center rounded-lg text-xs focus-visible:outline-2 focus-visible:outline-blue-300 ${desktopNavItemLayout} ${active(item.href) ? "bg-white/10 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}
              >
                <item.icon
                  className="size-[18px] shrink-0"
                  aria-hidden="true"
                />
                <span className={expandedNavigation ? undefined : "sr-only"}>
                  {item.label}
                </span>
              </Link>
            ))}
            {hasModule(currentUser, "feedback") && projects.length > 0 && (
              <button
                type="button"
                title={expandedNavigation ? undefined : "Report an issue"}
                onClick={() =>
                  window.dispatchEvent(new Event("fieldtrack:open-feedback"))
                }
                className={`flex min-h-11 w-full items-center rounded-lg text-xs text-slate-300 hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-300 ${desktopNavItemLayout}`}
              >
                <Bug className="size-[18px] shrink-0" aria-hidden="true" />
                <span className={expandedNavigation ? undefined : "sr-only"}>
                  Report an issue
                </span>
              </button>
            )}
          </nav>
        </div>
        <div
          className={`shrink-0 border-t border-white/10 pt-3 ${expandedNavigation ? "px-4" : "px-2"}`}
        >
          <p
            className={`flex items-center gap-2 text-xs text-slate-400 ${expandedNavigation ? "" : "justify-center"}`}
            title={
              expandedNavigation
                ? undefined
                : currentCompany?.name || "Project workspace"
            }
          >
            <Building2 className="size-4 shrink-0" aria-hidden="true" />
            <span className={expandedNavigation ? "truncate" : "sr-only"}>
              {currentCompany?.name || "Project workspace"}
            </span>
          </p>
        </div>
        <div
          className={`flex shrink-0 items-center ${expandedNavigation ? "gap-3 p-4" : "flex-col gap-1 px-2 pt-2 pb-1"}`}
        >
          <span
            title={expandedNavigation ? undefined : currentUser.name}
            aria-hidden="true"
            className="size-9 shrink-0 rounded-full bg-[#314c6d] text-white grid place-items-center text-xs font-semibold"
          >
            {initials}
          </span>
          <span className={expandedNavigation ? "min-w-0 flex-1" : "sr-only"}>
            <span className="block text-sm text-white truncate">
              {currentUser.name}
            </span>
            <span className="block text-xs capitalize text-slate-300 mt-1">
              {currentUser.role}
            </span>
          </span>
          <button
            type="button"
            aria-label="Sign out"
            title={expandedNavigation ? undefined : "Sign out"}
            onClick={logout}
            className="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-300"
          >
            <LogOut className="size-[18px]" aria-hidden="true" />
          </button>
        </div>
      </aside>
      <div
        className={`workspace-mainframe pb-28 lg:pb-12 ${expandedNavigation ? "lg:pl-56" : "lg:pl-[72px]"}`}
      >
        <header className="workspace-masthead sticky top-0 z-20 border-b bg-white">
          <div className="mx-auto grid max-w-[1440px] grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-7 lg:flex lg:gap-4">
            <div className="flex min-w-0 items-center gap-2 max-[359px]:col-span-2 lg:shrink-0">
              {back && (
                <Button variant="ghost" size="icon" className="size-11" asChild>
                  <Link href={back} aria-label="Go back">
                    <ArrowLeft className="size-5" />
                  </Link>
                </Button>
              )}
              <div className="flex min-w-0 items-center gap-1">
                <h1
                  aria-label={title}
                  className="workspace-page-title text-lg leading-tight sm:text-2xl font-semibold tracking-tight text-[#111c30]"
                >
                  <span className="sm:hidden">
                    {mobileTitles[title] ?? title}
                  </span>
                  <span className="hidden sm:inline">{title}</span>
                </h1>
                {subtitle && (
                  <span
                    className={
                      back && projectScoped && projects.length > 0
                        ? "hidden sm:contents"
                        : "contents"
                    }
                  >
                    <InfoPopover label={`About ${title}`}>
                      <p>{subtitle}</p>
                    </InfoPopover>
                  </span>
                )}
              </div>
            </div>
            {projectScoped && projects.length > 0 && (
              <div className="workspace-project-picker order-3 col-span-2 flex min-w-0 items-center gap-2 text-sm text-slate-600 lg:order-none lg:ml-3 lg:flex-1 lg:max-w-md">
                <span className="workspace-project-label shrink-0">
                  Project
                </span>
                {back && subtitle && (
                  <span className="contents sm:hidden">
                    <InfoPopover label={`About ${title}`}>
                      <p>{subtitle}</p>
                    </InfoPopover>
                  </span>
                )}
                <FieldSelect
                  aria-label="Active project"
                  className="font-medium"
                  leadingIcon={
                    <Building2
                      size={16}
                      aria-hidden="true"
                      className="shrink-0 text-muted-foreground"
                    />
                  }
                  placeholder="Select project"
                  value={selectedProjectId}
                  options={[
                    ...projects.map((project) => ({
                      value: project.id,
                      label: project.name,
                    })),
                    ...(canReadProjectDetails(currentUser) && selectedProjectId
                      ? [
                          {
                            value: "action:details",
                            label: "Project details",
                            group: "Project actions",
                          },
                        ]
                      : []),
                    {
                      value: "action:demo",
                      label: "Explore the demo",
                      group: "Project actions",
                    },
                    ...(currentUser.role === "admin"
                      ? [
                          {
                            value: "action:setup",
                            label: "Create a project",
                            group: "Project actions",
                          },
                          {
                            value: "action:resume",
                            label: "Continue project setup",
                            group: "Project actions",
                          },
                        ]
                      : []),
                  ]}
                  onValueChange={(value) => {
                    if (!projects.some((project) => project.id === value)) {
                      if (
                        value === "action:details" &&
                        canReadProjectDetails(currentUser)
                      )
                        router.push(
                          `/project-details?projectId=${encodeURIComponent(selectedProjectId)}`,
                        );
                      if (value === "action:demo") router.push("/demo");
                      if (
                        value === "action:setup" &&
                        currentUser.role === "admin"
                      )
                        router.push("/setup");
                      if (
                        value === "action:resume" &&
                        currentUser.role === "admin"
                      )
                        router.push(
                          `/setup?projectId=${encodeURIComponent(selectedProjectId)}`,
                        );
                      return;
                    }
                    if (pathname === "/overview") {
                      if (value === selectedProjectId) return;
                      setNextProject(
                        projects.find((project) => project.id === value)
                          ?.name ?? "",
                      );
                      selectProject(value);
                      startProjectNavigation(() =>
                        router.replace(
                          "/overview?" +
                            new URLSearchParams({ projectId: value }),
                          { scroll: false },
                        ),
                      );
                      return;
                    }
                    if (
                      params.has("projectId") &&
                      params.get("projectId") !== value
                    )
                      window.history.replaceState(
                        null,
                        "",
                        pathname +
                          "?" +
                          new URLSearchParams({ projectId: value }),
                      );
                    selectProject(value);
                  }}
                />
              </div>
            )}
            <div className="flex shrink-0 items-center gap-1 max-[359px]:col-span-2 max-[359px]:row-start-2 max-[359px]:justify-self-end sm:gap-2 lg:ml-auto">
              {projectScoped && <AssistantEntry />}
              <span className="hidden sm:flex gap-1.5 items-center text-[11px] text-slate-500 mr-2">
                <span
                  className={`size-1.5 rounded-full ${isOnline ? "bg-emerald-500" : "bg-red-500"}`}
                />
                {isOnline ? "Online" : "Offline"}
              </span>
              <Button
                aria-label="Refresh workspace"
                onClick={refresh}
                disabled={refreshing || !isOnline}
                variant="ghost"
                size="icon"
                className="size-11"
              >
                <RefreshCw
                  className={`size-4 text-slate-500 ${refreshing ? "animate-spin" : ""}`}
                />
              </Button>
              <Link
                href="/settings"
                prefetch={false}
                aria-label="Profile and settings"
                className="workspace-profile size-11 shrink-0 grid place-items-center rounded-full border text-xs font-semibold focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                {initials}
              </Link>
            </div>
          </div>
        </header>
        {mode === "demo" && (
          <div className="workspace-demo-notice text-xs text-center p-1.5 border-b">
            Demo workspace · sample data · resets with the server
          </div>
        )}
        {!isOnline && (
          <div
            role="alert"
            className="bg-red-50 text-red-800 text-sm text-center p-3"
          >
            You are offline. Reconnect before saving updates.
          </div>
        )}
        {openingProject && nextProject && (
          <p
            role="status"
            className="border-b bg-slate-50 px-4 py-2 text-sm text-slate-700 sm:px-7"
          >
            Opening {nextProject}…
          </p>
        )}
        <main
          id="main-content"
          aria-busy={openingProject || undefined}
          tabIndex={-1}
          className={`${wide ? "max-w-[1440px]" : "max-w-3xl"} mx-auto p-4 sm:p-7 space-y-5`}
        >
          {children}
        </main>
        <ContextualAssistant
          key={`${selectedProjectId}:${pathname}:${currentUser.id}:${currentUser.role}:${JSON.stringify(currentUser.modules ?? null)}:${projects
            .map((project) => project.id)
            .sort()
            .join("|")}`}
        />
      </div>
      <nav
        aria-label="Mobile navigation"
        className="workspace-mobile-nav fixed inset-x-0 bottom-0 z-30 lg:hidden grid border-t border-[#e2e9f4] bg-white pt-1 pb-[max(.5rem,env(safe-area-inset-bottom))]"
        style={{
          gridTemplateColumns: `repeat(${primaryNav.length + 1}, minmax(0, 1fr))`,
        }}
      >
        {primaryNav.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            pendingLabel={n.label}
            aria-current={active(n.href) ? "page" : undefined}
            className={`flex min-h-14 min-w-0 flex-col justify-center items-center gap-1 px-1 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-blue-600 ${active(n.href) ? "text-blue-700 bg-blue-50" : "text-slate-600"}`}
          >
            <n.icon className="size-5" />
            <span className="max-w-full truncate">{n.label}</span>
          </Link>
        ))}
        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger asChild>
            <button
              className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-1 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-blue-600 ${secondaryActive ? "text-blue-700 bg-blue-50" : "text-slate-600"}`}
              data-current={secondaryActive || undefined}
              aria-label={
                secondaryActive
                  ? "More navigation, current section"
                  : "More navigation"
              }
            >
              <MoreHorizontal className="size-5" />
              <span>More</span>
            </button>
          </SheetTrigger>
          <SheetContent
            side="bottom"
            className="max-h-[85dvh] overflow-y-auto rounded-t-xl bg-white pb-[max(1rem,env(safe-area-inset-bottom))] [&>button]:size-11 [&>button]:flex [&>button]:items-center [&>button]:justify-center"
          >
            <SheetHeader className="pr-16 pb-0">
              <SheetTitle>More</SheetTitle>
              <SheetDescription>
                {currentUser.name} · {currentCompany?.name || "Workspace"}
              </SheetDescription>
            </SheetHeader>
            <nav aria-label="More navigation" className="px-4">
              {organizationNav.length > 0 && (
                <div className="pb-3">
                  <h3 className="px-3 py-2 text-xs font-medium text-slate-600">
                    {worker ? "Your records" : "Organization"}
                  </h3>
                  {organizationNav.map((item) => (
                    <Link
                      prefetch={false}
                      key={item.href}
                      href={item.href}
                      pendingLabel={item.label}
                      onClick={
                        pathname === "/overview" &&
                        !item.href.startsWith("/overview")
                          ? undefined
                          : () => setMoreOpen(false)
                      }
                      aria-current={active(item.href) ? "page" : undefined}
                      className={`flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm focus-visible:outline-2 focus-visible:outline-blue-600 ${active(item.href) ? "bg-blue-50 text-blue-700" : "text-slate-800 hover:bg-slate-50"}`}
                    >
                      <item.icon className="size-5" />
                      {item.label}
                    </Link>
                  ))}
                </div>
              )}
              <div className="border-t pt-2">
                {utilityNav.map((item) => (
                  <Link
                    prefetch={false}
                    key={item.href}
                    href={item.href}
                    pendingLabel={item.label}
                    onClick={
                      pathname === "/overview"
                        ? undefined
                        : () => setMoreOpen(false)
                    }
                    aria-current={active(item.href) ? "page" : undefined}
                    className={`flex min-h-12 items-center gap-3 rounded-lg px-3 text-sm focus-visible:outline-2 focus-visible:outline-blue-600 ${active(item.href) ? "bg-blue-50 text-blue-700" : "text-slate-800 hover:bg-slate-50"}`}
                  >
                    <item.icon className="size-5" />
                    {item.label}
                  </Link>
                ))}
                {hasModule(currentUser, "feedback") && projects.length > 0 && (
                  <button
                    onClick={() => {
                      setMoreOpen(false);
                      window.setTimeout(
                        () =>
                          window.dispatchEvent(
                            new Event("fieldtrack:open-feedback"),
                          ),
                        220,
                      );
                    }}
                    className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-sm text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600"
                  >
                    <Bug className="size-5" />
                    Report an issue
                  </button>
                )}
                <button
                  onClick={() => {
                    setMoreOpen(false);
                    void logout();
                  }}
                  className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-sm text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <LogOut className="size-5" />
                  Sign out
                </button>
              </div>
            </nav>
          </SheetContent>
        </Sheet>
      </nav>
    </div>
  );
}
