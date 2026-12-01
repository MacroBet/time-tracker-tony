"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  defaultWorkspaceProject,
  readRecentProject,
  recentProjectKey,
} from "@/lib/recent-project";
import { overviewPreferenceScript } from "@/lib/overview-preference-script";
import { useApp } from "../contexts/AppContext";

/** Older sessions have only a browser preference. No project is labelled or rendered until it is known. */
export function ResolveOverviewProject() {
  const { currentUser, mode, projects } = useApp();
  const router = useRouter();
  const script = useRef<HTMLScriptElement>(null);
  useEffect(() => {
    if (script.current?.dataset.navigating) return;
    const recent = readRecentProject(currentUser.id, mode);
    const project =
      projects.find((p) => p.id === recent) ??
      defaultWorkspaceProject(projects, mode);
    if (!project) return;
    const url = new URL(window.location.href);
    url.searchParams.set("recentProject", project.id);
    router.replace(url.pathname + url.search + url.hash, { scroll: false });
  }, [currentUser.id, mode, projects, router]);
  return (
    <main className="p-6">
      <script
        ref={script}
        data-preference-key={recentProjectKey(currentUser.id, mode)}
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: overviewPreferenceScript }}
      />
      <p role="status">Opening your dashboard…</p>
    </main>
  );
}
