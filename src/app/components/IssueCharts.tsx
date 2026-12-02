"use client";

import {
  ArrowDownRight,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Table2,
} from "lucide-react";
import {
  createContext,
  useContext,
  useId,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import type {
  buildIssueCharts,
  IssueCounts,
  IssueDimension,
  IssueFilters,
  IssueStatus,
} from "@/lib/dashboard-issues";
import styles from "./IssueCharts.module.css";

type Model = ReturnType<typeof buildIssueCharts>;
type Group = Model["type"][number];
type Navigation = {
  onSelect: (filters: IssueFilters) => void;
  hrefFor?: (filters: IssueFilters) => string | undefined;
};
type IssueChartsProps = Navigation & {
  data: Model;
  title?: string;
  context?: string;
  emptyMessage?: string;
};
const actions = createContext<Navigation>({ onSelect: () => {} });
const number = new Intl.NumberFormat("en-GB");
const visibleNumber = (n: number) => number.format(n);
const unit = (n: number) =>
  `${visibleNumber(n)} ${n === 1 ? "issue" : "issues"}`;
const names: Record<IssueStatus, string> = {
  open: "Open",
  closed: "Closed",
  notApplicable: "Not applicable",
};
const series = ["closed", "open", "notApplicable"] as const;
const legends = ["open", "closed", "notApplicable"] as const;
const empty: IssueCounts = { open: 0, closed: 0, notApplicable: 0 };
const months = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;
const missing = "Not recorded";
const ratio = (value: number, total: number) => {
  if (!total) return "—";
  const percent = (100 * value) / total;
  if (percent > 0 && percent < 1) return "<1%";
  if (percent < 100 && percent > 99) return ">99%";
  return Math.round(percent) + "%";
};
const monthIndex = (value: string) => {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(value);
  return match ? Number(match[1]) * 12 + Number(match[2]) - 1 : undefined;
};
export function issueMonthLabel(value: string) {
  const index = monthIndex(value);
  return index === undefined
    ? value || missing
    : months[index % 12] + " " + Math.floor(index / 12);
}

function followPrimary(event: MouseEvent, follow: () => void) {
  if (
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    event.altKey ||
    event.defaultPrevented
  )
    return;
  event.preventDefault();
  follow();
}

function Action({
  filters,
  label,
  title,
  children,
  className,
  style,
  tone,
  tabIndex,
}: {
  filters: IssueFilters;
  label: string;
  title?: string;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
  tone?: IssueStatus;
  tabIndex?: number;
}) {
  const { hrefFor, onSelect } = useContext(actions);
  const props = {
    "aria-label": label,
    title: title ?? label,
    className,
    style,
    tabIndex,
    "data-status": tone,
  };
  if (hrefFor) {
    const href = hrefFor(filters);
    if (!href)
      return (
        <span {...props} title={label}>
          {children}
        </span>
      );
    return (
      <a
        {...props}
        href={href}
        onClick={(event) => followPrimary(event, () => onSelect(filters))}
      >
        {children}
      </a>
    );
  }
  return (
    <button {...props} type="button" onClick={() => onSelect(filters)}>
      {children}
    </button>
  );
}

function Kpis({ data }: { data: Model }) {
  const { average, total, counts, datedOpen } = data;
  return (
    <div className={styles.kpis}>
      {[
        {
          name: "Total issues",
          value: visibleNumber(total),
          label: `Total issues, ${visibleNumber(total)}`,
          filters: {},
          note: "All recorded statuses",
        },
        {
          name: "Open",
          value: visibleNumber(counts.open),
          label: `Open, ${visibleNumber(counts.open)}`,
          filters: { status: "open" },
          tone: "open" as const,
          note: total ? ratio(counts.open, total) + " of issues" : "0 recorded",
        },
        {
          name: "Closed",
          value: visibleNumber(counts.closed),
          label: `Closed, ${visibleNumber(counts.closed)}`,
          filters: { status: "closed" },
          tone: "closed" as const,
          note: total
            ? ratio(counts.closed, total) + " of issues"
            : "0 recorded",
        },
        {
          name: "Avg days open",
          value: average === null ? "—" : visibleNumber(average),
          label: `Avg days open, ${average === null ? "Not recorded" : visibleNumber(average) + (average === 1 ? " day" : " days")}`,
          filters: { status: "open", datedOpen: "yes" },
          note: datedOpen
            ? `${visibleNumber(datedOpen)} of ${visibleNumber(counts.open)} open with dates`
            : "No dated open issues",
        },
      ].map((kpi) => (
        <Action
          key={kpi.name}
          className={styles.kpi}
          tone={kpi.tone}
          filters={kpi.filters}
          label={kpi.label}
        >
          <span className={styles.kpiTitle}>
            {kpi.name}
            <ArrowUpRight aria-hidden="true" size={13} />
          </span>
          <strong>{kpi.value}</strong>
          <span className={styles.kpiNote}>{kpi.note}</span>
        </Action>
      ))}
    </div>
  );
}

function StatusChart({ data }: { data: Model }) {
  const { onSelect, hrefFor } = useContext(actions);
  const active = legends.filter(
    (key) => key !== "notApplicable" || data.counts[key] > 0,
  );
  const preceding: Record<IssueStatus, number> = {
    closed: 0,
    open: data.counts.closed,
    notApplicable: data.counts.closed + data.counts.open,
  };
  return (
    <section className={styles.statusChart} aria-label="Issues by status">
      <h3>Issues by status</h3>
      <div className={styles.statusBody}>
        <div className={styles.donut}>
          <svg viewBox="0 0 120 120" aria-hidden="true" focusable="false">
            {series
              .filter((key) => data.counts[key] > 0)
              .map((key) => {
                const portion = (100 * data.counts[key]) / data.total;
                const offset = (100 * preceding[key]) / data.total;
                const arc = (
                  <circle
                    cx="60"
                    cy="60"
                    r="48"
                    fill="none"
                    strokeWidth="17"
                    pathLength="100"
                    transform="rotate(-90 60 60)"
                    className={styles.arc}
                    data-status={key}
                    strokeDasharray={`${portion} ${100 - portion}`}
                    strokeDashoffset={-offset}
                  >
                    <title>{`${names[key]} · ${unit(data.counts[key])} · ${ratio(data.counts[key], data.total)}`}</title>
                  </circle>
                );
                const filters = { status: key };
                const href = hrefFor?.(filters);
                return href ? (
                  <a
                    key={key}
                    href={href}
                    tabIndex={-1}
                    onClick={(event) =>
                      followPrimary(event, () => onSelect(filters))
                    }
                  >
                    {arc}
                  </a>
                ) : (
                  <g key={key} onClick={() => onSelect(filters)}>
                    {arc}
                  </g>
                );
              })}
          </svg>
          <span aria-hidden="true" className={styles.donutLabel}>
            <b>{ratio(data.counts.closed, data.total)}</b>
            <small>closed</small>
          </span>
        </div>
        <div className={styles.statusList}>
          {active.map((key) => (
            <Action
              key={key}
              filters={{ status: key }}
              label={`${names[key]}, ${unit(data.counts[key])}`}
              className={styles.statusRow}
              tone={key}
            >
              <span className={styles.dot} />
              <span>{names[key]}</span>
              <b>{visibleNumber(data.counts[key])}</b>
              <small>{ratio(data.counts[key], data.total)}</small>
            </Action>
          ))}
        </div>
      </div>
    </section>
  );
}

function Values({
  rows,
  dimension,
  hasNA,
}: {
  rows: Group[];
  dimension: IssueDimension;
  hasNA: boolean;
}) {
  const keys = legends.filter((key) => key !== "notApplicable" || hasNA);
  const heading = {
    company: "Company",
    owner: "Owner",
    cause: "Root cause",
    type: "Type",
    month: "Month",
  }[dimension];
  return (
    <div className={styles.tableWrap}>
      <table className={styles.values}>
        <thead>
          <tr>
            <th scope="col">{heading}</th>
            {keys.map((key) => (
              <th key={key} scope="col">
                {names[key]}
              </th>
            ))}
            <th scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const label =
              dimension === "month"
                ? issueMonthLabel(row.value)
                : row.value || missing;
            return (
              <tr key={row.value}>
                <th scope="row">{label}</th>
                {keys.map((key) => (
                  <td key={key}>
                    {
                      <Action
                        filters={{ [dimension]: row.value, status: key }}
                        label={`${label}, ${names[key]}, ${unit(row.counts[key])}`}
                        tone={key}
                      >
                        {visibleNumber(row.counts[key])}
                      </Action>
                    }
                  </td>
                ))}
                <td>
                  <Action
                    filters={{ [dimension]: row.value }}
                    label={`${label}, Total, ${unit(row.total)}`}
                  >
                    {visibleNumber(row.total)}
                  </Action>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Segments({
  row,
  dimension,
  maximum,
  vertical = false,
}: {
  row: Group;
  dimension: IssueDimension;
  maximum: number;
  vertical?: boolean;
}) {
  const label =
    dimension === "month" ? issueMonthLabel(row.value) : row.value || missing;
  return (
    <>
      {series
        .filter((key) => row.counts[key] > 0)
        .map((key) => (
          <Action
            key={key}
            className={styles.segment}
            tone={key}
            tabIndex={-1}
            style={{ flexGrow: row.counts[key] }}
            filters={{ [dimension]: row.value, status: key }}
            label={`${label}, ${names[key]}, ${unit(row.counts[key])}`}
          >
            {row.counts[key] / maximum >= (vertical ? 0.18 : 0.14) && (
              <span aria-hidden="true">{visibleNumber(row.counts[key])}</span>
            )}
          </Action>
        ))}
    </>
  );
}

function GroupChart({
  title,
  groups,
  dimension,
  hasNA,
  table,
  tools,
}: {
  title: string;
  groups: Group[];
  dimension: IssueDimension;
  hasNA: boolean;
  table: boolean;
  tools?: ReactNode;
}) {
  const [limit, setLimit] = useState(5);
  const max = groups[0]?.total || 1;
  const rows = groups.slice(0, limit);
  return (
    <section
      className={styles.groupChart}
      data-chart={dimension}
      aria-label={title}
    >
      <div className={styles.chartHeader}>
        <h3>{title}</h3>
        {tools}
      </div>
      {table ? (
        <Values rows={rows} dimension={dimension} hasNA={hasNA} />
      ) : (
        <ul className={styles.rankList}>
          {rows.map((row) => {
            const label = row.value || missing;
            return (
              <li key={row.value}>
                <Action
                  filters={{ [dimension]: row.value }}
                  label={`${label}, Total, ${unit(row.total)}`}
                  className={styles.rankName}
                >
                  <span>{label}</span>
                  <b>{visibleNumber(row.total)}</b>
                </Action>
                <div className={styles.track}>
                  <div
                    className={styles.horizontalStack}
                    style={{ width: (100 * row.total) / max + "%" }}
                  >
                    <Segments row={row} maximum={max} dimension={dimension} />
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {groups.length > 5 && (
        <div className={styles.more}>
          {limit < groups.length && (
            <button type="button" onClick={() => setLimit((n) => n + 5)}>
              Show more ({visibleNumber(groups.length - rows.length)}){" "}
              <ChevronDown size={13} aria-hidden="true" />
            </button>
          )}
          {limit > 5 && (
            <button type="button" onClick={() => setLimit(5)}>
              Show fewer
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function ceiling(count: number) {
  const scale = 10 ** Math.floor(Math.log10(Math.max(1, count))),
    ratio = count / scale;
  return (ratio <= 1 ? 1 : ratio <= 2 ? 2 : ratio <= 5 ? 5 : 10) * scale;
}
function MonthlyChart({
  groups,
  hasNA,
  table,
}: {
  groups: Group[];
  hasNA: boolean;
  table: boolean;
}) {
  const [page, setPage] = useState(0);
  const dated = groups.filter((row) => monthIndex(row.value) !== undefined);
  const undated = groups.filter((row) => monthIndex(row.value) === undefined);
  const first = dated.length ? monthIndex(dated[0].value)! : 0;
  const last = dated.length ? monthIndex(dated[dated.length - 1].value)! : 0;
  const pages = dated.length ? Math.ceil((last - first + 1) / 12) : 0;
  const current = Math.min(page, Math.max(0, pages - 1)),
    end = last - current * 12,
    start = Math.max(first, end - 11);
  const mapping = new Map(dated.map((row) => [row.value, row]));
  const rows: Group[] = dated.length
    ? Array.from({ length: end - start + 1 }, (_, i) => {
        const ordinal = start + i,
          value =
            String(Math.floor(ordinal / 12)).padStart(4, "0") +
            "-" +
            String((ordinal % 12) + 1).padStart(2, "0");
        return mapping.get(value) ?? { value, total: 0, counts: empty };
      })
    : [];
  // A fixed scale across pages makes two periods directly comparable.
  const maximum = ceiling(
    dated.reduce((max, row) => Math.max(max, row.total), 0),
  );
  const caption =
    rows.length === 1
      ? issueMonthLabel(rows[0].value)
      : rows.length
        ? issueMonthLabel(rows[0].value) +
          " – " +
          issueMonthLabel(rows[rows.length - 1].value)
        : "";
  return (
    <section className={styles.monthChart} aria-label="Issues by created month">
      <div className={styles.chartHeader}>
        <h3>Issues by created month</h3>
        {pages > 1 && (
          <div className={styles.monthNav}>
            <button
              type="button"
              aria-label="Previous months"
              disabled={current >= pages - 1}
              onClick={() => setPage(current + 1)}
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Next months"
              disabled={!current}
              onClick={() => setPage(current - 1)}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        )}
      </div>
      <div className={styles.monthCaption}>
        <span>Current status of issues created in each month</span>
        <strong aria-live="polite">{caption}</strong>
      </div>
      {table ? (
        <Values rows={[...rows, ...undated]} dimension="month" hasNA={hasNA} />
      ) : rows.length ? (
        <div className={styles.monthPlot}>
          <div className={styles.axis} aria-hidden="true">
            <span>{visibleNumber(maximum)}</span>
            {maximum % 2 === 0 && <span>{visibleNumber(maximum / 2)}</span>}
            <span>0</span>
          </div>
          <div
            className={styles.monthScroll}
            role="region"
            aria-label="Monthly issue columns"
            tabIndex={0}
          >
            <div
              className={styles.columns}
              style={{
                gridTemplateColumns: `repeat(${rows.length}, minmax(2.65rem, 1fr))`,
              }}
            >
              <span className={styles.gridline} aria-hidden="true" />
              <span className={styles.gridline} aria-hidden="true" />
              {rows.map((row) => (
                <div key={row.value} className={styles.column}>
                  <div className={styles.verticalTrack}>
                    {row.total > 0 && (
                      <div
                        className={styles.verticalStack}
                        style={{ height: (100 * row.total) / maximum + "%" }}
                      >
                        <Action
                          className={styles.columnTotal}
                          filters={{ month: row.value }}
                          label={`${issueMonthLabel(row.value)}, Total, ${unit(row.total)}`}
                        >
                          {visibleNumber(row.total)}
                        </Action>
                        <Segments
                          row={row}
                          dimension="month"
                          maximum={maximum}
                          vertical
                        />
                      </div>
                    )}
                    {row.total === 0 && (
                      <Action
                        className={styles.zero}
                        filters={{ month: row.value }}
                        label={issueMonthLabel(row.value) + ", Total, 0 issues"}
                      >
                        0
                      </Action>
                    )}
                  </div>
                  <span
                    className={styles.monthLabel}
                    title={issueMonthLabel(row.value)}
                  >
                    {months[monthIndex(row.value)! % 12]}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <p className={styles.noDates}>No creation months recorded.</p>
      )}
      {!table &&
        undated.map((row) => (
          <Action
            key={row.value}
            filters={{ month: row.value }}
            label={`${issueMonthLabel(row.value)}, Total, ${unit(row.total)}`}
            className={styles.undated}
          >
            Creation month {row.value || "not recorded"} · {unit(row.total)}{" "}
            <ArrowUpRight size={13} aria-hidden="true" />
          </Action>
        ))}
    </section>
  );
}

export function IssueCharts({
  data,
  title = "Issue analysis",
  context,
  emptyMessage = "No issues are recorded for this project.",
  onSelect,
  hrefFor,
}: IssueChartsProps) {
  const [table, setTable] = useState(false),
    [byOwner, setByOwner] = useState(false);
  const id = useId(),
    hasNA = data.counts.notApplicable > 0;
  return (
    <actions.Provider value={{ onSelect, hrefFor }}>
      <section className={styles.board} aria-labelledby={id}>
        <div className={styles.heading}>
          <div>
            <h2 id={id}>{title}</h2>
            {context && <p>{context}</p>}
          </div>
          <div className={styles.headingTools}>
            {data.total > 0 && (
              <button
                type="button"
                className={styles.valuesControl}
                onClick={() => setTable(!table)}
                aria-pressed={table}
                title={table ? "Show charts" : "Show exact chart values"}
              >
                <Table2 size={15} aria-hidden="true" /> Values
              </button>
            )}
            <Action
              filters={{}}
              label="View issue records"
              className={styles.registerLink}
            >
              Issue records <ArrowDownRight size={15} aria-hidden="true" />
            </Action>
          </div>
        </div>
        <Kpis data={data} />
        {data.total > 0 ? (
          <div className={styles.plots}>
            <StatusChart data={data} />
            <GroupChart
              title="Issues by type"
              groups={data.type}
              dimension="type"
              hasNA={hasNA}
              table={table}
            />
            <GroupChart
              key={byOwner ? "owner" : "company"}
              title={
                byOwner
                  ? "Issues by assigned owner"
                  : "Issues by assigned company"
              }
              groups={byOwner ? data.owner : data.company}
              dimension={byOwner ? "owner" : "company"}
              hasNA={hasNA}
              table={table}
              tools={
                data.owner.some((row) => row.value) ? (
                  <button
                    type="button"
                    className={styles.ownerControl}
                    aria-label={
                      byOwner
                        ? "Group assignments by company"
                        : "Group assignments by owner"
                    }
                    onClick={() => setByOwner(!byOwner)}
                  >
                    {byOwner ? "By company" : "By owner"}
                  </button>
                ) : undefined
              }
            />
            <GroupChart
              title="Issues by root cause"
              groups={data.cause}
              dimension="cause"
              hasNA={hasNA}
              table={table}
            />
            <MonthlyChart groups={data.month} hasNA={hasNA} table={table} />
          </div>
        ) : (
          <p role="status" className={styles.empty}>
            {emptyMessage}
          </p>
        )}
      </section>
    </actions.Provider>
  );
}
