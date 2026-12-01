"use client";

import Link from "./WorkspaceLink";
import { ArrowUpRight } from "lucide-react";
import type { ComponentProps } from "react";
import styles from "./DashboardOperations.module.css";

export type MetricTone = "neutral" | "complete" | "open" | "overdue" | "other";

/** Dashboard views share one client canvas and already have the selected project's data. */
export function DashboardPanelLink({
  href,
  ...props
}: Omit<ComponentProps<typeof Link>, "href" | "onNavigate" | "prefetch"> & {
  href: string;
}) {
  return (
    <Link
      {...props}
      href={href}
      prefetch={false}
      onNavigate={(event) => {
        const current = new URL(window.location.href);
        const next = new URL(href, current);
        const projectId = current.searchParams.get("projectId");
        if (
          current.origin !== next.origin ||
          current.pathname !== next.pathname ||
          (projectId && next.searchParams.get("projectId") !== projectId)
        )
          return;
        event.preventDefault();
        if (next.href === current.href) return;
        window.history.pushState(null, "", href);
        if (
          current.searchParams.get("panel") !== next.searchParams.get("panel")
        ) {
          document
            .getElementById("main-content")
            ?.focus({ preventScroll: true });
          window.scrollTo({ top: 0, behavior: "instant" });
        }
      }}
    />
  );
}

export function MetricValue({
  label,
  value,
  tone = "neutral",
  linked = false,
}: {
  label: string;
  value: number | null;
  tone?: MetricTone;
  linked?: boolean;
}) {
  return (
    <>
      <span
        className={styles.metricNumber}
        data-tone={value ? tone : "neutral"}
      >
        {value === null ? "—" : value.toLocaleString("en-GB")}
      </span>
      <span className={styles.metricLabel}>
        {label}
        {linked && <ArrowUpRight aria-hidden="true" size={12} />}
      </span>
    </>
  );
}

export function StatusComposition({
  label,
  segments,
}: {
  label: string;
  segments: { label: string; tone: MetricTone; value: number }[];
}) {
  const total = segments.reduce((sum, { value }) => sum + value, 0);
  if (!total) return null;
  const description = segments
    .map(({ label, value }) => `${label} ${value.toLocaleString("en-GB")}`)
    .join(", ");
  return (
    <div
      className={styles.composition}
      aria-label={label + ". " + description}
      role="img"
      title={description}
    >
      {segments
        .filter(({ value }) => value > 0)
        .map(({ label, tone, value }) => (
          <span
            key={label}
            data-tone={tone}
            style={{ flex: `${value} 1 0%` }}
          />
        ))}
    </div>
  );
}
