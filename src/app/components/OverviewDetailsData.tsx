"use client";
import { useEffect, useState, type ReactNode } from "react";
import { useApp } from "../contexts/AppContext";

/** Full register consumers mount only after the selected project's detail records arrive. */
export function OverviewDetailsData({ children }: { children: ReactNode }) {
  const { overview, readOverviewDetails } = useApp();
  const compact = !!overview && !overview.detailed;
  const [attempt, retry] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!compact) return;
    let active = true;
    void readOverviewDetails().catch((e: unknown) => {
      if (active)
        setError(
          e instanceof Error ? e.message : "Could not load project details.",
        );
    });
    return () => {
      active = false;
    };
  }, [compact, readOverviewDetails, attempt]);
  if (!compact) return children;
  return error ? (
    <p role="alert">
      {error}{" "}
      <button
        type="button"
        className="underline"
        onClick={() => {
          setError("");
          retry((n) => n + 1);
        }}
      >
        Retry
      </button>
    </p>
  ) : (
    <p role="status">Loading project details…</p>
  );
}
