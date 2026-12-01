"use client";

import { FieldSelect } from "./ui/field-select";
import { ChevronDown } from "lucide-react";
import {
  sourceGanttColumns,
  type SourceGanttColumn,
  type SourceGanttViewCommand,
  type SourceGanttViewState,
} from "@/lib/source-gantt";
import { Button } from "./ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";

const columnLabels: Record<SourceGanttColumn, string> = {
  progress: "Step %",
  start: "Start",
  finish: "Finish",
  wbs: "WBS",
  calendar: "Calendar",
};

/** Keep the view settings together without taking vertical space from the rows. */
export function ScheduleViewControls({
  view,
  onCommand,
  managed = false,
}: {
  view: SourceGanttViewState;
  onCommand: (command: SourceGanttViewCommand) => void;
  managed?: boolean;
}) {
  const columns = managed
    ? sourceGanttColumns.filter((column) =>
        ["progress", "start", "finish"].includes(column),
      )
    : sourceGanttColumns;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="min-h-11 max-w-full gap-2 px-3"
        >
          <span className="font-medium">Timeline</span>
          <span className="hidden min-w-0 truncate text-xs text-slate-600 sm:inline">
            {{ day: "Days", week: "Weeks", month: "Months" }[view.scale]} ·{" "}
            {view.horizon ? `${view.horizon / 7} weeks` : "Auto"}
          </span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 shrink-0 text-slate-600"
          />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label="Timeline settings"
        className="max-h-[var(--radix-popover-content-available-height)] w-[min(33rem,calc(100vw-1.5rem))] overflow-y-auto bg-white"
      >
        <div
          role="group"
          aria-label="Schedule view settings"
          className="min-w-0 space-y-2"
        >
          <div className="grid min-w-0 grid-cols-2 items-end gap-3 sm:flex sm:flex-wrap">
            <label className="min-w-0 text-xs font-medium text-slate-700">
              Time units
              <FieldSelect
                aria-label="Timeline time units"
                value={view.scale}
                onValueChange={(selectedValue) =>
                  onCommand({
                    type: "scale",
                    scale: selectedValue as SourceGanttViewState["scale"],
                  })
                }
                className="mt-1 min-h-11 w-full text-sm sm:w-32"
                options={[
                  { value: "day", label: "Days" },
                  { value: "week", label: "Weeks" },
                  { value: "month", label: "Months" },
                ]}
              />
            </label>
            <label className="min-w-0 text-xs font-medium text-slate-700">
              Visible range
              <FieldSelect
                aria-label="Timeline visible range"
                value={String(view.horizon ?? "auto")}
                onValueChange={(selectedValue) =>
                  onCommand({
                    type: "horizon",
                    horizon:
                      selectedValue === "auto"
                        ? null
                        : (Number(selectedValue) as 14 | 28 | 42),
                  })
                }
                className="mt-1 min-h-11 w-full text-sm sm:w-36"
                options={[
                  { value: "auto", label: "Automatic" },
                  { value: "14", label: "2 weeks" },
                  { value: "28", label: "4 weeks" },
                  { value: "42", label: "6 weeks" },
                ]}
              />
            </label>
            <label className="min-w-0 text-xs font-medium text-slate-700">
              Duration
              <FieldSelect
                aria-label="Duration display"
                value={view.durationMode}
                onValueChange={(selectedValue) =>
                  onCommand({
                    type: "duration",
                    mode: selectedValue as SourceGanttViewState["durationMode"],
                  })
                }
                className="mt-1 min-h-11 w-full text-sm sm:w-32"
                options={[
                  { value: "days", label: "Days" },
                  {
                    value: "hours",
                    label: managed ? "Hours unavailable" : "Hours",
                    disabled: managed,
                  },
                  { value: "hidden", label: "Hidden" },
                ]}
              />
            </label>
            <Button
              variant="ghost"
              className="min-h-11 px-2 text-xs sm:px-3 sm:text-sm"
              onClick={() => onCommand({ type: "reset" })}
              aria-label="Reset view"
            >
              <span className="sm:hidden">Reset</span>
              <span className="hidden sm:inline">Reset view</span>
            </Button>
          </div>
          <p className="text-xs leading-5 text-slate-600">
            Time units set the ruler detail. Visible range sets the total period
            shown.
          </p>
          <div
            role="group"
            aria-label="Visible schedule columns"
            className="grid min-w-0 grid-cols-3 items-center gap-x-3 gap-y-1 sm:flex sm:flex-wrap sm:gap-x-4"
          >
            <span className="sr-only col-span-3 text-xs text-slate-600 sm:not-sr-only sm:col-auto">
              Show columns
            </span>
            {columns.map((column) => (
              <label
                key={column}
                className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 text-xs sm:text-sm"
              >
                <input
                  type="checkbox"
                  className="size-4 shrink-0 accent-blue-700"
                  aria-label={`Show ${columnLabels[column]} column`}
                  checked={view.columns.includes(column)}
                  onChange={(event) =>
                    onCommand({
                      type: "column",
                      column,
                      visible: event.target.checked,
                    })
                  }
                />
                <span className="min-w-0 break-words">
                  {columnLabels[column]}
                </span>
              </label>
            ))}
            <label className="flex min-h-11 min-w-0 cursor-pointer items-center gap-2 text-xs sm:text-sm">
              <input
                type="checkbox"
                className="size-4 shrink-0 accent-blue-700"
                checked={view.showLinks}
                onChange={(event) =>
                  onCommand({ type: "links", visible: event.target.checked })
                }
              />
              <span className="min-w-0 break-words">Dependency links</span>
            </label>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
