"use client";
import { FieldSelect } from "./ui/field-select";
import { dueDateFor, commissioning, hasModule } from "@/lib/commissioning";
import { Fragment, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  defaultTaskColumns,
  taskListFields,
  taskManagedDates,
  taskStepSummary,
  taskTableColumns,
  toggleTaskColumn,
  type TaskTableColumn,
} from "@/lib/task-board";
import { TaskQuickDetail, TaskStepIndicator } from "./TaskQuickDetail";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  Download,
  UserRound,
  Columns3,
} from "lucide-react";
import { useApp } from "../contexts/AppContext";
import {
  type Task,
  type Project,
  isClosed,
  isOverdue,
  statusLabels,
  projectDate,
} from "@/lib/domain";
import { tasksCsv } from "@/lib/csv";
import { AssignmentDialog } from "./AssignmentDialog";
import { TaskStatusBadge } from "./TaskBoard";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { useLinkedProject } from "./useLinkedProject";
import { useIsMobile } from "./ui/use-mobile";
import styles from "./TaskRegister.module.css";
import { TaskScheduleCell, useTaskScheduleLinks } from "./TaskScheduleColumn";
import { taskScheduleTarget } from "@/lib/task-schedule-links";

type Queue = "unassigned" | "assigned" | "review" | "closed" | "all";
const queues: { id: Queue; label: string; description: string }[] = [
  {
    id: "all",
    label: "All tasks",
    description: "All activities in your supervised projects.",
  },
  {
    id: "unassigned",
    label: "Unassigned",
    description: "Open activities that need a responsible worker.",
  },
  {
    id: "assigned",
    label: "Assigned",
    description:
      "Active work with a responsible worker. Follow progress or hand it over.",
  },
  {
    id: "review",
    label: "To review",
    description: "Delivered work waiting for your review.",
  },
  {
    id: "closed",
    label: "Closed",
    description: "Completed and not applicable activities.",
  },
];
const inQueue = (t: Task, q: Queue) =>
  q === "all" ||
  (q === "unassigned"
    ? !t.assignedTo && !isClosed(t)
    : q === "assigned"
      ? !!t.assignedTo && !isClosed(t)
      : q === "review"
        ? t.status === "review"
        : isClosed(t));
export function ManagementBoard() {
  const { project, unavailable, opening } = useLinkedProject();
  if (unavailable)
    return <p role="alert">This project is not available to your account.</p>;
  if (opening) return <p role="status">Opening the linked project…</p>;
  if (!project) return <p>No project assigned.</p>;
  return <ProjectTaskList key={project.id} currentProject={project} />;
}

function ProjectTaskList({ currentProject }: { currentProject: Project }) {
  const data = useApp();
  const compact = useIsMobile("lg");
  const { users, companies, currentUser } = data;
  const params = useSearchParams();
  const project = currentProject.id;
  const register = commissioning(currentProject);
  const tasks = useMemo(
    () => data.tasks.filter((t) => t.projectId === project),
    [data.tasks, project],
  );
  const canSchedule =
    currentUser.role !== "worker" &&
    hasModule(currentUser, "commissioning") &&
    hasModule(currentUser, "tasks");
  const availableColumns = taskTableColumns.filter(
    (column) => canSchedule || column.id !== "schedule",
  );
  const schedule = useTaskScheduleLinks(currentProject, tasks, canSchedule);
  const queue = queues.find((q) => q.id === params.get("queue"))?.id ?? "all";
  function setParam(name: string, value: string) {
    const url = new URL(window.location.href);
    url.searchParams.set(name, value);
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  const [query, setQuery] = useState(""),
    [company, setCompany] = useState("all"),
    [person, setPerson] = useState("all"),
    [status, setStatus] = useState("all"),
    [priority, setPriority] = useState("all"),
    [level, setLevel] = useState("all"),
    [equipment, setEquipment] = useState("all"),
    [trade, setTrade] = useState("all"),
    [type, setType] = useState("all"),
    [groupBy, setGroupBy] = useState("none"),
    [dueFrom, setDueFrom] = useState(""),
    [dueTo, setDueTo] = useState(""),
    [overdue, setOverdue] = useState(false),
    [filters, setFilters] = useState(false),
    [page, setPage] = useState(0),
    [selected, setSelected] = useState<string[]>([]),
    [detail, setDetail] = useState<string | null>(null),
    [sort, setSort] = useState("priority");
  const [chosenColumns, setColumns] =
    useState<TaskTableColumn[]>(defaultTaskColumns);
  const columns = chosenColumns.filter(
    (id) => canSchedule || id !== "schedule",
  );
  const detailTrigger = useRef<HTMLElement | null>(null);
  function openDetail(id: string, event: React.MouseEvent<HTMLButtonElement>) {
    detailTrigger.current = event.currentTarget;
    setDetail(id);
  }
  const userNames = useMemo(
    () => new Map(users.map((u) => [u.id, u.name])),
    [users],
  );
  const companyNames = useMemo(
    () => new Map(companies.map((c) => [c.id, c.name])),
    [companies],
  );
  const assetById = useMemo(
    () => new Map(register.assets.map((a) => [a.id, a])),
    [register.assets],
  );
  const fields = useMemo(
    () => new Map(tasks.map((t) => [t.id, taskListFields(t)])),
    [tasks],
  );
  const types = [
    ...new Set([...fields.values()].map((item) => item.type)),
  ].sort();
  const trades = [
    ...new Set([...fields.values()].map((item) => item.trade).filter(Boolean)),
  ].sort();
  const owner = (t: Task) =>
    userNames.get(t.assignedTo ?? "") ||
    (t.assignedTo ? "Assigned worker" : "Unassigned");
  const taskGroup = (t: Task) => {
    if (groupBy === "owner") return owner(t);
    if (groupBy === "trade")
      return fields.get(t.id)?.trade || "Trade not recorded";
    if (groupBy === "type") return fields.get(t.id)!.type;
    if (groupBy === "status") return statusLabels[t.status];
    return "";
  };
  const search = query.trim().toLowerCase();
  function matchesSearch(t: Task) {
    if (!search) return true;
    const target = canSchedule
      ? taskScheduleTarget(t, schedule.links)
      : undefined;
    return [
      t.title,
      t.externalId,
      t.id,
      t.cx?.assetId,
      t.cx?.activityId,
      target?.status === "linked" ? target.activityId : undefined,
      t.cx?.qualityTag,
      t.location,
      fields.get(t.id)?.trade,
      fields.get(t.id)?.type,
      t.importData?.assignee,
      owner(t),
      companyNames.get(t.companyId),
    ]
      .join(" ")
      .toLowerCase()
      .includes(search);
  }
  const scoped = tasks.filter(
    (t) =>
      (company === "all" || t.companyId === company) &&
      (person === "all" || t.assignedTo === person) &&
      (status === "all" || t.status === status) &&
      (priority === "all" || t.priority === priority) &&
      (level === "all" || t.cx?.level === level) &&
      (equipment === "all" ||
        assetById.get(t.cx?.assetId ?? "")?.equipmentType === equipment) &&
      (trade === "all" || fields.get(t.id)?.trade === trade) &&
      (type === "all" || fields.get(t.id)?.type === type) &&
      (!dueFrom || (!!dueDateFor(t) && dueDateFor(t)! >= dueFrom)) &&
      (!dueTo || (!!dueDateFor(t) && dueDateFor(t)! <= dueTo)) &&
      (!overdue || isOverdue(t)) &&
      matchesSearch(t),
  );
  const filtered = scoped
    .filter((t) => inQueue(t, queue))
    .sort(
      (a, b) =>
        taskGroup(a).localeCompare(taskGroup(b)) ||
        (sort === "updated"
          ? b.updatedAt.localeCompare(a.updatedAt)
          : sort === "due"
            ? (dueDateFor(a) || "9999").localeCompare(dueDateFor(b) || "9999")
            : (a.priority || "P9").localeCompare(b.priority || "P9") ||
              (dueDateFor(a) || "9999").localeCompare(
                dueDateFor(b) || "9999",
              )) ||
        a.id.localeCompare(b.id),
    );
  const groupCounts = new Map<string, number>();
  if (groupBy !== "none")
    for (const t of filtered)
      groupCounts.set(taskGroup(t), (groupCounts.get(taskGroup(t)) ?? 0) + 1);
  const currentPage = Math.min(
    page,
    Math.max(0, Math.ceil(filtered.length / 20) - 1),
  );
  const visible = filtered.slice(currentPage * 20, currentPage * 20 + 20);
  const groupHeading = (i: number) => {
    const group = taskGroup(visible[i]);
    return group && (i === 0 || taskGroup(visible[i - 1]) !== group)
      ? group + " · " + groupCounts.get(group)
      : "";
  };
  const selection = filtered.filter((t) => selected.includes(t.id));
  function equipmentLabel(task: Task) {
    const asset = assetById.get(task.cx?.assetId ?? "");
    return task.cx?.assetId
      ? `${asset?.name || task.cx.assetId}${task.cx.level ? ` · ${task.cx.level}` : ""}`
      : null;
  }

  function resetSelection() {
    setPage(0);
    setSelected([]);
  }
  function clearFilters() {
    setCompany("all");
    setPerson("all");
    setStatus("all");
    setPriority("all");
    setLevel("all");
    setEquipment("all");
    setTrade("all");
    setType("all");
    setDueFrom("");
    setDueTo("");
    setOverdue(false);
    setQuery("");
    resetSelection();
  }
  function toggle(id: string) {
    setSelected(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  }
  function selectFilter(
    label: string,
    value: string,
    set: (v: string) => void,
    options: { id: string; name: string }[],
  ) {
    return (
      <label className="text-xs text-slate-600 space-y-1">
        {label}
        <FieldSelect
          aria-label={label}
          className="bg-white"
          value={value}
          onValueChange={(selectedValue) => {
            set(selectedValue);
            resetSelection();
          }}
          options={[
            { value: "all", label: `All ${label.toLowerCase()}` },
            ...options.map((o) => ({ value: o.id, label: o.name })),
          ]}
        />
      </label>
    );
  }
  function exportRows() {
    const url = URL.createObjectURL(
      new Blob([tasksCsv(filtered, data)], { type: "text/csv;charset=utf-8" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `fieldtrack-${queue}-${projectDate()}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  const activeFilters =
    [company, person, status, priority, level, equipment, type, trade].filter(
      (v) => v !== "all",
    ).length +
    Number(overdue) +
    Number(!!dueFrom) +
    Number(!!dueTo);
  const due = (t: Task) => (
    <span
      className={`text-xs ${isOverdue(t) ? "text-red-600 font-medium" : "text-slate-600"}`}
    >
      {dueDateFor(t)
        ? new Date(dueDateFor(t) + "T12:00:00").toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "2-digit",
          })
        : "No deadline"}
      {isOverdue(t) && <span className="block text-xs">Overdue</span>}
    </span>
  );
  function checkbox(t: Task) {
    return (
      <label className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center">
        <input
          type="checkbox"
          className="size-4"
          aria-label={`Select activity ${t.externalId || t.title}`}
          checked={selected.includes(t.id)}
          disabled={!selected.includes(t.id) && selected.length >= 50}
          onChange={() => toggle(t.id)}
        />
      </label>
    );
  }
  function taskName(t: Task) {
    return (
      <button
        aria-label={`Open activity ${t.title}`}
        aria-haspopup="dialog"
        className="flex min-h-11 w-full flex-col justify-center rounded px-1 text-left focus-visible:outline-2 focus-visible:outline-blue-700"
        onClick={(event) => openDetail(t.id, event)}
      >
        <span className="line-clamp-2 text-sm font-medium leading-snug text-slate-950 hover:text-blue-700">
          {t.title}
        </span>
        <span
          className="max-w-[18ch] truncate text-xs font-normal text-slate-600"
          title={t.externalId || t.id}
        >
          {t.externalId || t.id}
        </span>
      </button>
    );
  }
  function cell(t: Task, column: TaskTableColumn) {
    switch (column) {
      case "name":
        return taskName(t);
      case "schedule":
        return <TaskScheduleCell task={t} schedule={schedule} />;
      case "priority":
        return (
          <span
            className={t.priority === "P1" ? "font-medium text-red-700" : ""}
          >
            {t.priority || "Not recorded"}
          </span>
        );
      case "type":
        return fields.get(t.id)!.type;
      case "status":
        return <TaskStatusBadge task={t} />;
      case "trade":
        return fields.get(t.id)!.trade || "Not recorded";
      case "responsible":
        return (
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="block font-medium text-slate-800">
                {owner(t)}
              </span>
              <span className="block text-xs text-slate-600">
                {companyNames.get(t.companyId) || "Company not recorded"}
              </span>
              {!t.assignedTo && t.importData?.assignee && (
                <span className="block text-xs text-slate-600">
                  Report assignee · {t.importData.assignee}
                </span>
              )}
            </div>
            <AssignmentDialog compact tasks={[t]}>
              {t.assignedTo ? "Reassign" : "Assign"}
            </AssignmentDialog>
          </div>
        );
      case "dates": {
        const target = taskScheduleTarget(t, schedule.links);
        const plan =
          target.status === "linked"
            ? target
            : taskManagedDates(t, currentProject);
        return (
          <div>
            {due(t)}
            {target.status === "linked" && target.finish && (
              <span className="block text-xs text-slate-600">
                Finish · {target.finish}
              </span>
            )}
            {plan?.start && (
              <span className="block text-xs text-slate-600">
                Start · {plan.start}
              </span>
            )}
            {plan &&
              "durationDays" in plan &&
              plan.durationDays !== undefined && (
                <span className="block text-xs text-slate-600">
                  {plan.durationDays} days
                </span>
              )}
          </div>
        );
      }
      case "equipment":
        return (
          <div>
            {equipmentLabel(t) || "Unlinked"}
            <span className="block text-xs text-slate-600">
              {t.location ||
                assetById.get(t.cx?.assetId ?? "")?.location ||
                "Area not recorded"}
            </span>
          </div>
        );
      case "progress":
        return (
          <TaskStepIndicator
            summary={taskStepSummary(t, currentProject, tasks)}
            onClick={(event) => openDetail(t.id, event)}
          />
        );
    }
  }
  const labels = (values: string[]) => values.map((id) => ({ id, name: id }));
  return (
    <section aria-label="Project task manager" className={styles.register}>
      <div className={styles.heading}>
        <div>
          <h2>Task list</h2>
          <p className="text-sm text-slate-600" aria-live="polite">
            {filtered.length.toLocaleString("en-GB")}{" "}
            {filtered.length === 1 ? "task" : "tasks"}
          </p>
        </div>
        <Button asChild>
          <Link href="/create-task">New activity</Link>
        </Button>
      </div>
      <div className="min-w-0 rounded-xl border border-slate-200 bg-white">
        <nav
          className="flex flex-wrap gap-x-1 border-b bg-slate-50/60 px-2"
          aria-label="Assignment queues"
        >
          {queues.map((q) => (
            <button
              key={q.id}
              type="button"
              aria-pressed={queue === q.id}
              title={q.description}
              className={`inline-flex min-h-11 items-center gap-1.5 border-b-2 px-2 text-sm ${queue === q.id ? "border-blue-700 font-semibold text-blue-700" : "border-transparent text-slate-600 hover:text-slate-900"}`}
              onClick={() => {
                setParam("queue", q.id);
                resetSelection();
              }}
            >
              {q.label}{" "}
              <span className="text-xs tabular-nums">
                {scoped.filter((t) => inQueue(t, q.id)).length}
              </span>
            </button>
          ))}
        </nav>
        <div className="space-y-2 border-b px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="relative min-w-32 basis-full sm:flex-1">
              <Search
                aria-hidden="true"
                className="absolute left-3 top-3 size-4 text-slate-500"
              />
              <Input
                aria-label="Search project activities"
                placeholder="Search task, ID, owner or trade"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  resetSelection();
                }}
                className="min-h-11 pl-9"
              />
            </label>
            <Button
              variant="outline"
              aria-label="Activity filters"
              aria-expanded={filters}
              onClick={() => setFilters(!filters)}
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              Filters{activeFilters > 0 && ` (${activeFilters})`}
            </Button>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" aria-label="Choose task columns">
                  <Columns3 className="size-4" />
                  Columns
                </Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-56">
                <fieldset>
                  <legend className="mb-1 text-sm font-semibold">
                    Visible columns
                  </legend>
                  {availableColumns.map((column) => (
                    <label
                      key={column.id}
                      className="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        className="size-4"
                        checked={columns.includes(column.id)}
                        disabled={column.id === "name"}
                        onChange={() =>
                          setColumns(toggleTaskColumn(chosenColumns, column.id))
                        }
                      />
                      {column.label}
                    </label>
                  ))}
                </fieldset>
              </PopoverContent>
            </Popover>
            <Button
              variant="ghost"
              aria-label="Export this queue"
              disabled={!filtered.length}
              onClick={exportRows}
            >
              <Download className="size-4" />
            </Button>
          </div>
          {filters && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {selectFilter("Companies", company, setCompany, companies)}
              {selectFilter("Task types", type, setType, labels(types))}
              {selectFilter("Trades", trade, setTrade, labels(trades))}
              {selectFilter(
                "Levels",
                level,
                setLevel,
                register.config.levels.map((id) => ({ id, name: id })),
              )}
              {selectFilter(
                "Equipment types",
                equipment,
                setEquipment,
                [...new Set(register.assets.map((a) => a.equipmentType))].map(
                  (id) => ({ id, name: id }),
                ),
              )}
              <label className="text-xs text-slate-600">
                Due from
                <Input
                  type="date"
                  value={dueFrom}
                  onChange={(e) => {
                    setDueFrom(e.target.value);
                    resetSelection();
                  }}
                />
              </label>
              <label className="text-xs text-slate-600">
                Due through
                <Input
                  type="date"
                  value={dueTo}
                  onChange={(e) => {
                    setDueTo(e.target.value);
                    resetSelection();
                  }}
                />
              </label>
              {selectFilter(
                "Workers",
                person,
                setPerson,
                users.filter((u) => u.role === "worker"),
              )}
              {selectFilter(
                "Statuses",
                status,
                setStatus,
                Object.entries(statusLabels).map(([id, name]) => ({
                  id,
                  name,
                })),
              )}
              {selectFilter(
                "Priorities",
                priority,
                setPriority,
                [
                  ...new Set([
                    ...register.config.priorities,
                    ...tasks
                      .filter((t) => t.projectId === project)
                      .flatMap((t) => (t.priority ? [t.priority] : [])),
                  ]),
                ].map((id) => ({ id, name: id })),
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <label className="flex min-h-11 items-center gap-2 text-xs text-slate-600">
              Group by
              <FieldSelect
                aria-label="Group tasks by"
                value={groupBy}
                className="min-h-11 rounded border bg-white px-2 text-sm"
                onValueChange={(selectedValue) => {
                  setGroupBy(selectedValue);
                  resetSelection();
                }}
                options={[
                  { value: "none", label: "None" },
                  { value: "owner", label: "Owner" },
                  { value: "trade", label: "Trade / discipline" },
                  { value: "type", label: "Task type" },
                  { value: "status", label: "Status" },
                ]}
              />
            </label>
            <label className="flex items-center gap-2 text-xs text-slate-600">
              Sort
              <FieldSelect
                aria-label="Sort activities"
                className="min-h-11 rounded border bg-white px-2 text-sm"
                value={sort}
                onValueChange={(selectedValue) => {
                  setSort(selectedValue);
                  resetSelection();
                }}
                options={[
                  { value: "priority", label: "Priority first" },
                  { value: "due", label: "Earliest deadline" },
                  { value: "updated", label: "Recently updated" },
                ]}
              />
            </label>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={overdue}
                onChange={(e) => {
                  setOverdue(e.target.checked);
                  resetSelection();
                }}
              />
              Overdue only
            </label>
            {(activeFilters > 0 || query) && (
              <Button variant="ghost" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
          {schedule.error && canSchedule && (
            <p role="alert" className="text-sm text-red-700">
              {schedule.error}{" "}
              <Button variant="link" onClick={schedule.retry}>
                Retry links
              </Button>
            </p>
          )}
        </div>
        {selection.length > 0 && (
          <div className="px-4 py-3 bg-blue-50 border-b flex flex-wrap items-center gap-3">
            <span className="text-sm font-medium text-blue-900">
              {selection.length} selected
            </span>
            <AssignmentDialog tasks={selection} onSaved={() => setSelected([])}>
              Assign selected
            </AssignmentDialog>
            <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
              Cancel selection
            </Button>
          </div>
        )}
        {!compact && (
          <div
            className="w-full min-w-0 max-w-full overflow-x-auto focus-visible:outline-2 focus-visible:outline-blue-700"
            role="region"
            aria-label="Scrollable project activities"
            tabIndex={0}
          >
            <table className="w-full border-collapse text-left text-sm">
              <caption className="sr-only">
                Project tasks and their linked working schedule activities
              </caption>
              <thead className="border-b bg-slate-50 text-xs font-medium text-slate-600">
                <tr>
                  <th scope="col" className="w-11">
                    <label className="flex size-11 items-center justify-center">
                      <input
                        aria-label="Select current page"
                        type="checkbox"
                        checked={
                          visible.length > 0 &&
                          visible.every((task) => selected.includes(task.id))
                        }
                        disabled={!visible.length}
                        onChange={(e) =>
                          setSelected(
                            e.target.checked
                              ? visible.map((task) => task.id)
                              : [],
                          )
                        }
                      />
                    </label>
                  </th>
                  {availableColumns
                    .filter((column) => columns.includes(column.id))
                    .map((column) => (
                      <th
                        scope="col"
                        key={column.id}
                        className="whitespace-nowrap px-2 py-2 font-medium"
                      >
                        {column.label}
                      </th>
                    ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visible.map((t, i) => (
                  <Fragment key={t.id}>
                    {groupHeading(i) && (
                      <tr>
                        <th
                          colSpan={columns.length + 1}
                          className="border-y bg-slate-100 px-3 py-1.5 text-xs font-semibold"
                        >
                          {groupHeading(i)}
                        </th>
                      </tr>
                    )}
                    <tr
                      className={`hover:bg-slate-50 ${selected.includes(t.id) || detail === t.id ? "bg-blue-50" : ""}`}
                    >
                      <td>{checkbox(t)}</td>
                      <th scope="row" className="min-w-44 max-w-80 px-1 py-0.5">
                        {taskName(t)}
                      </th>
                      {availableColumns
                        .filter(
                          (c) => c.id !== "name" && columns.includes(c.id),
                        )
                        .map((column) => (
                          <td
                            key={column.id}
                            className={`px-2 py-0.5 text-xs text-slate-700 ${column.id === "responsible" ? "min-w-36" : ""}`}
                          >
                            {cell(t, column.id)}
                          </td>
                        ))}
                    </tr>
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {compact && (
          <div className="divide-y divide-slate-200">
            {visible.map((t, i) => (
              <Fragment key={t.id}>
                {groupHeading(i) && (
                  <h3 className="border-y bg-slate-100 px-3 py-1.5 text-xs font-semibold">
                    {groupHeading(i)}
                  </h3>
                )}
                <article className="px-3 py-2">
                  <div className="flex items-center gap-1">
                    {checkbox(t)}
                    {taskName(t)}
                  </div>
                  <dl className="mt-1 grid grid-cols-2 gap-x-3 gap-y-1 pl-1">
                    {availableColumns
                      .filter((c) => c.id !== "name" && columns.includes(c.id))
                      .map((column) => (
                        <div
                          key={column.id}
                          className={
                            column.id === "responsible" ? "col-span-2" : ""
                          }
                        >
                          <dt className="text-xs text-slate-600">
                            {column.label}
                          </dt>
                          <dd className="text-sm">{cell(t, column.id)}</dd>
                        </div>
                      ))}
                  </dl>
                </article>
              </Fragment>
            ))}
          </div>
        )}
        {!filtered.length && (
          <div className="p-8 text-center sm:p-12">
            <UserRound className="size-8 mx-auto text-slate-300 mb-3" />
            <h3 className="font-medium">No activities in this view</h3>
            <p className="text-sm text-slate-600 mt-1">
              Choose another queue or clear your filters.
            </p>
          </div>
        )}
        <div className="border-t px-4 py-3 flex justify-between items-center text-xs text-slate-600">
          <span>
            {filtered.length
              ? `${currentPage * 20 + 1}–${Math.min((currentPage + 1) * 20, filtered.length)} of ${filtered.length}`
              : "0 activities"}
          </span>
          <div className="flex gap-1">
            <Button
              aria-label="Previous page"
              size="icon"
              variant="ghost"
              disabled={currentPage === 0}
              onClick={() => {
                setPage(currentPage - 1);
                setSelected([]);
              }}
            >
              <ChevronLeft className="size-4" />
            </Button>
            <Button
              aria-label="Next page"
              size="icon"
              variant="ghost"
              disabled={(currentPage + 1) * 20 >= filtered.length}
              onClick={() => {
                setPage(currentPage + 1);
                setSelected([]);
              }}
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </div>
      <TaskQuickDetail
        schedule={schedule}
        taskId={detail}
        onClose={() => setDetail(null)}
        returnFocus={() =>
          detailTrigger.current?.focus({ preventScroll: true })
        }
      />
    </section>
  );
}
