"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ApiRequestError } from "@/lib/api-client";
import { hasModule } from "@/lib/commissioning";
import {
  canWorkOnTagDocuments,
  type TagDocumentCounts,
  type TagDocumentProgress,
} from "@/lib/tag-document-progress";
import { useApp } from "../contexts/AppContext";
import { Button } from "./ui/button";

export function DocumentProgressSummary({
  counts,
  expanded = false,
  grouped = false,
}: {
  counts: TagDocumentCounts | undefined;
  expanded?: boolean;
  grouped?: boolean;
}) {
  if (!counts || counts.percent === null)
    return (
      <span className="text-sm text-muted-foreground">
        No required documents
      </span>
    );
  return (
    <span className="block min-w-0 tabular-nums">
      <strong className="block text-base font-semibold">
        {counts.percent}%
      </strong>
      <span className="block text-xs leading-5 text-muted-foreground">
        {counts.approved}/{counts.required} approved · {counts.inReview} in
        review
        {expanded && ` · ${counts.submitted} submitted`}
      </span>
      {grouped && (
        <span className="block text-xs leading-5 text-muted-foreground">
          Includes grouped assets
        </span>
      )}
    </span>
  );
}

export function DocumentReviewButton({
  projectId,
  version,
  progress,
}: {
  projectId: string;
  version: number;
  progress: TagDocumentProgress;
}) {
  const router = useRouter();
  const { currentUser, isOnline, mutate, refreshData, tasks } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const canPrepare =
    hasModule(currentUser, "commissioning") &&
    canWorkOnTagDocuments(
      progress.assetId,
      progress.level,
      currentUser,
      tasks.filter((task) => task.projectId === projectId),
    );
  const existing = progress.documents.find((item) => item.sheetId)?.sheetId;
  const href = (sheet: string) =>
    `/checksheets?${new URLSearchParams({ projectId, sheet })}`;
  if (!canPrepare)
    return existing ? (
      <Button variant="outline" className="min-h-11" asChild>
        <Link href={href(existing)}>Open document review</Link>
      </Button>
    ) : null;
  return (
    <div className="min-w-0">
      <Button
        type="button"
        variant="outline"
        className="min-h-11"
        disabled={busy || !isOnline}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const result = await mutate<{ sheetId?: string }>(
              `/api/projects/${encodeURIComponent(projectId)}/checksheets`,
              {
                method: "PATCH",
                body: JSON.stringify({
                  version,
                  reason: `Prepare ${progress.level} document review for ${progress.assetId}`,
                  command: {
                    kind: "prepare-document-checklist",
                    id: crypto.randomUUID(),
                    assetId: progress.assetId,
                    level: progress.level,
                  },
                }),
              },
            );
            const sheetId = result.sheetId ?? existing;
            if (sheetId) router.push(href(sheetId));
          } catch (failure) {
            if (failure instanceof ApiRequestError && failure.status === 409)
              await refreshData().catch(() => undefined);
            setError(
              failure instanceof Error
                ? failure.message
                : "Could not open document review.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Opening review…" : "Open document review"}
      </Button>
      {error && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function AssetDocumentProgress({
  projectId,
  version,
  assetId,
  assetName,
  totals,
  levels,
  descendants,
  showReport,
}: {
  projectId: string;
  version: number;
  assetId: string;
  assetName: string;
  totals: TagDocumentCounts | undefined;
  levels: TagDocumentProgress[];
  descendants: number;
  showReport: boolean;
}) {
  return (
    <section
      className="space-y-3 border-y py-4"
      aria-label={`Document progress for ${assetName}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-semibold">Document progress</h4>
          <p className="mt-1 text-sm text-muted-foreground">
            {descendants > 0
              ? `Includes ${descendants} grouped ${descendants === 1 ? "asset" : "assets"}`
              : "Required documents across applicable tag levels"}
          </p>
        </div>
        {(levels.length !== 1 || descendants > 0) && (
          <DocumentProgressSummary counts={totals} expanded />
        )}
      </div>
      {levels.length > 0 && (
        <ul className="divide-y border-t">
          {levels.map((progress) => (
            <li
              key={progress.level}
              className="grid items-center gap-2 py-2 sm:grid-cols-[4rem_1fr_auto]"
            >
              <span className="text-sm font-semibold">{progress.level}</span>
              <DocumentProgressSummary counts={progress} expanded />
              <DocumentReviewButton
                projectId={projectId}
                version={version}
                progress={progress}
              />
            </li>
          ))}
        </ul>
      )}
      {showReport && (
        <Button className="min-h-11 px-0" variant="link" asChild>
          <Link
            href={`/reports?${new URLSearchParams({
              view: "documents",
              projectId,
              asset: assetId,
              ...(descendants > 0 ? { group: "1" } : {}),
            })}`}
          >
            {descendants > 0
              ? "View group document tracking"
              : "View document tracking for this asset"}
          </Link>
        </Button>
      )}
    </section>
  );
}
