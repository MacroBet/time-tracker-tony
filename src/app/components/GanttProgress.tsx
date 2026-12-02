import Link from "next/link";
import type { OperationalStatus } from "@/lib/project-reports";
import type { ScheduleDocumentProgress } from "@/lib/schedule-document-progress";

const linkStyle =
  "flex min-h-11 min-w-11 items-center justify-center rounded hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-700";

function documentHref(
  projectId: string,
  tag: NonNullable<ScheduleDocumentProgress["tag"]>,
) {
  return `/overview?${new URLSearchParams({
    tab: "reports",
    view: "documents",
    projectId,
    level: tag.level,
    asset: tag.assetId,
  })}`;
}

function documentCounts(documents: ScheduleDocumentProgress) {
  return `${documents.approved} approved · ${documents.inReview} in review · ${documents.required} required`;
}

export function GanttProgress({
  percent,
  status,
  href,
  description,
  notApplicable = false,
  documents,
  projectId,
}: {
  percent: number | null;
  status: OperationalStatus;
  href: string;
  description?: string;
  notApplicable?: boolean;
  documents?: ScheduleDocumentProgress;
  projectId: string;
}) {
  if (documents?.percent != null) {
    const label = `Document progress ${documents.percent}% · ${documentCounts(documents)}`;
    return (
      <Link
        href={documents.tag ? documentHref(projectId, documents.tag) : href}
        title={label}
        aria-label={label}
        className={linkStyle}
      >
        <span className="grid gap-0.5 text-center leading-none">
          <strong className="text-sm tabular-nums text-emerald-900">
            {documents.percent}%
          </strong>
          <span className="text-[11px] text-slate-600">Docs</span>
        </span>
      </Link>
    );
  }
  const colour =
    status.colour === "red"
      ? "text-red-700"
      : status.colour === "orange"
        ? "text-amber-700"
        : status.colour === "green"
          ? "text-emerald-700"
          : "text-slate-700";
  const label = `${notApplicable ? "Step progress not applicable" : percent === null ? "Step progress unknown" : `${percent}% of required applicable steps passed`}. ${status.label}${description ? `. ${description}` : ""}`;
  return (
    <Link href={href} title={label} aria-label={label} className={linkStyle}>
      <span
        className={`relative inline-grid size-10 place-items-center text-[10px] font-semibold tabular-nums ${colour}`}
      >
        <svg
          viewBox="0 0 40 40"
          className="absolute inset-0 size-10 -rotate-90"
          aria-hidden="true"
        >
          <circle
            cx="20"
            cy="20"
            r="17"
            fill="none"
            stroke="#e2e8f0"
            strokeWidth="3"
          />
          {percent !== null && (
            <circle
              cx="20"
              cy="20"
              r="17"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              pathLength="100"
              strokeDasharray={`${Math.max(0, Math.min(100, percent))} 100`}
              strokeLinecap="round"
            />
          )}
        </svg>
        <span>
          {notApplicable ? "N/A" : percent === null ? "—" : `${percent}%`}
        </span>
      </span>
    </Link>
  );
}

export function ScheduleDocumentDetails({
  documents,
  projectId,
}: {
  documents: ScheduleDocumentProgress;
  projectId: string;
}) {
  return (
    <section
      className="border-y border-slate-200 py-3"
      aria-label="Document progress"
    >
      <h3 className="text-sm font-semibold">Document progress</h3>
      <p className="mt-1 text-sm text-slate-700">
        <strong className="tabular-nums text-emerald-900">
          {documents.percent == null
            ? "No required documents"
            : `${documents.percent}%`}
        </strong>{" "}
        · {documentCounts(documents)}
        {documents.tagCount > 1 ? ` · ${documents.tagCount} linked tags` : ""}
      </p>
      {documents.tag && (
        <Link
          href={documentHref(projectId, documents.tag)}
          className="inline-flex min-h-11 items-center text-sm font-medium text-blue-800 underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-blue-700"
        >
          View {documents.tag.level} documents
        </Link>
      )}
    </section>
  );
}
