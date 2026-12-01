"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, ClipboardList } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import styles from "./CommissioningBrief.module.css";

const formatDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
type Evidence = {
  id: string;
  asset: string;
  requirement: string;
  role: string;
  href: string;
};

export function DashboardSampleBriefing({
  scope,
  asOf,
  completed,
  planned,
  total,
  overdue,
  completedHref,
  overdueHref,
  evidence,
}: {
  scope: string;
  asOf: string;
  completed: number;
  planned: number;
  total: number;
  overdue: number;
  completedHref: string;
  overdueHref: string;
  evidence: Evidence[];
}) {
  const [open, setOpen] = useState(false);
  const firstAction = useRef<HTMLAnchorElement>(null);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button type="button" className={styles.sampleTrigger}>
          <ClipboardList size={15} aria-hidden="true" />
          Sample briefing
          <ChevronDown size={13} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={7}
        collisionPadding={10}
        aria-label="Sample briefing"
        className={styles.sampleBriefing}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          firstAction.current?.focus({ preventScroll: true });
        }}
      >
        <div className={styles.sampleTitle}>
          <h2>{scope}</h2>
          <time dateTime={asOf}>
            {formatDate.format(new Date(asOf + "T00:00:00Z"))}
          </time>
        </div>
        <dl className={styles.sampleCounts}>
          <div>
            <dt>Activities completed</dt>
            <dd>
              <Link
                ref={firstAction}
                prefetch={false}
                aria-label={`View ${completed} completed activities in ${scope}`}
                onClick={() => setOpen(false)}
                href={completedHref}
              >
                {completed} of {total}
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </dd>
          </div>
          <div>
            <dt>Scheduled to finish by this date</dt>
            <dd>
              {planned} of {total}
            </dd>
          </div>
          <div>
            <dt>Open overdue</dt>
            <dd>
              <Link
                prefetch={false}
                aria-label={`View ${overdue} overdue activities in ${scope}`}
                onClick={() => setOpen(false)}
                href={overdueHref}
              >
                {overdue}
                <ArrowUpRight size={14} aria-hidden="true" />
              </Link>
            </dd>
          </div>
        </dl>
        <h3>Evidence to review</h3>
        {evidence.length ? (
          <ul className={styles.sampleEvidence}>
            {evidence.map((row) => (
              <li key={row.id}>
                <Link
                  prefetch={false}
                  onClick={() => setOpen(false)}
                  href={row.href}
                >
                  <span>
                    {row.asset} · {row.requirement}
                    <small>Responsible role · {row.role}</small>
                  </span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.noEvidence}>
            No outstanding evidence is recorded in this area.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
