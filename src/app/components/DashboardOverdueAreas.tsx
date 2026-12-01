"use client";

import Link from "./WorkspaceLink";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { useState } from "react";
import { DashboardPanelLink } from "./DashboardMetricStrip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import styles from "./CommissioningBrief.module.css";

type Area = { id: string | null; label: string; count: number; href?: string };
const number = new Intl.NumberFormat("en-GB");

/** The bars compare counts on one zero-based scale. A shared activity can belong to several areas. */
export function DashboardOverdueAreas({
  rows,
  shared = 0,
  workspace = false,
}: {
  rows: Area[];
  shared?: number;
  workspace?: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  if (!rows.length) return null;
  const max = rows.reduce((largest, row) => Math.max(largest, row.count), 0);
  const leaders = max ? rows.filter((row) => row.count === max).length : 0;
  const LinkComponent = workspace ? DashboardPanelLink : Link;
  const groupedNote = shared
    ? `${number.format(shared)} overdue ${shared === 1 ? "activity appears" : "activities appear"} in multiple areas.`
    : undefined;
  function item(row: Area) {
    const content = (
      <>
        <span className={styles.areaName} title={row.label}>
          {row.label}
        </span>
        <span className={styles.areaTrack} aria-hidden="true">
          <i
            data-empty={!row.count || undefined}
            style={{ width: (max ? (row.count / max) * 100 : 0) + "%" }}
          />
        </span>
        <span className={styles.areaValue}>
          <strong>{number.format(row.count)}</strong>
          {row.href && <ArrowUpRight size={13} aria-hidden="true" />}
        </span>
      </>
    );
    return (
      <li key={JSON.stringify(row.id)}>
        {row.href ? (
          <LinkComponent
            className={styles.areaRow}
            href={row.href}
            aria-label={`${row.label}, ${row.count} open overdue ${row.count === 1 ? "activity" : "activities"}. View records`}
            onClick={() => setExpanded(false)}
          >
            {content}
          </LinkComponent>
        ) : (
          <span className={styles.areaRow}>{content}</span>
        )}
      </li>
    );
  }
  return (
    <section className={styles.areaPanel} aria-label="Overdue by area">
      <div className={styles.areaHead}>
        <h3>Overdue by area</h3>
        {rows.length > 1 && (
          <button
            type="button"
            className={
              rows.length > 3 ? styles.areaExpand : styles.mobileAreaExpand
            }
            onClick={() => setExpanded(true)}
          >
            {rows.length === 2
              ? "Both areas"
              : `All ${number.format(rows.length)} areas`}{" "}
            <ChevronRight size={13} aria-hidden="true" />
          </button>
        )}
      </div>
      <ul className={styles.areaList} data-tied={leaders > 1 || undefined}>
        {rows.slice(0, 3).map(item)}
      </ul>
      {leaders > 2 && (
        <p
          className={styles.areaNote}
          data-mobile-only={leaders === 3 || undefined}
        >
          {number.format(leaders)} areas share the highest count.
        </p>
      )}
      {groupedNote && <p className={styles.areaNote}>{groupedNote}</p>}
      {expanded && (
        <Dialog open onOpenChange={setExpanded}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Overdue by area</DialogTitle>
              <DialogDescription>
                Open activities past their finish date. {groupedNote}
              </DialogDescription>
            </DialogHeader>
            <ul className={styles.areaDialogList}>{rows.map(item)}</ul>
          </DialogContent>
        </Dialog>
      )}
    </section>
  );
}
