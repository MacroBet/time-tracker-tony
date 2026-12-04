"use client";

import { FieldSelect } from "./ui/field-select";
import { readScheduleArea, scheduleAreaQuery } from "@/lib/schedule-area";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Upload,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { toast } from "sonner";
import {
  type SourceActivityView,
  type SourceProgrammePage,
  type SourceProgrammeSummary,
} from "@/lib/programme-source";
import { parseP6Xer } from "@/lib/p6-xer";
import { apiRequest } from "@/lib/api-client";
import type { ReportReadiness } from "@/lib/report-readiness";
import { dashboardViewHref } from "@/lib/dashboard-views";
import {
  scheduleViewCommandEvent,
  scheduleViewCommandResultEvent,
  scheduleViewCommandSchema,
  resolveScheduleViewCommand,
} from "@/lib/schedule-view-context";
import { projectDate } from "@/lib/domain";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { L3Select } from "./ScheduleActivityReport";
import { SourceProgrammeGantt } from "./SourceProgrammeGantt";
import { SourceCriticalityInfo } from "./SourceCriticalityInfo";
import {
  sourcePageAnchor,
  sourceGanttInitialView,
  reduceSourceGanttView,
  shiftSourceDate,
  sourceBar,
  type SourceGanttViewState,
  type SourceGanttViewCommand,
  type SourceDurationMode,
  sourceCriticalityLabel,
} from "@/lib/source-gantt";
import { ScheduleViewControls } from "./ScheduleViewControls";
import { ScheduleDateChangeReview } from "./ScheduleDateChangeReview";
import { Dialog, DialogContent, DialogTitle } from "./ui/dialog";
import { InfoPopover } from "./InfoPopover";
import { Popover, PopoverContent, PopoverTrigger } from "./ui/popover";
import { WorkingScheduleEditor } from "./WorkingScheduleEditor";
import { useApp } from "../contexts/AppContext";
import { hasModule } from "@/lib/commissioning";
import { canConfirmWorkingSchedule } from "@/lib/schedule-working";
import type {
  ScheduleActivityProgress,
  ScheduleDocumentProgress,
} from "@/lib/schedule-document-progress";
import { ScheduleDocumentDetails } from "./GanttProgress";

const number = (value: number) => value.toLocaleString("en-GB");
type SchedulePage = SourceProgrammePage & {
  activityProgress?: Record<string, ScheduleActivityProgress>;
};
type ScheduleDetail = NonNullable<SourceProgrammePage["detail"]> & {
  documents?: ScheduleDocumentProgress;
};

export function SourceProgrammeRestore({
  projectId,
  version,
  sourceSha256,
  onRestored,
}: {
  projectId: string;
  version: number;
  sourceSha256: string;
  onRestored: () => Promise<void>;
}) {
  const [reason, setReason] = useState(""),
    [previewVersion, setPreviewVersion] = useState<number | null>(null),
    [busy, setBusy] = useState(false);
  async function restore(preview: boolean) {
    setBusy(true);
    try {
      const params = new URLSearchParams({
        version: String(preview ? version : previewVersion),
        reason: reason.trim() || "Preview source-only schedule restoration",
        sha256: sourceSha256,
        preview: String(preview),
      });
      const response = await fetch(
        `/api/projects/${projectId}/programme-source?${params}`,
        { method: "DELETE" },
      );
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Schedule restoration failed.");
      if (preview) setPreviewVersion(version);
      else {
        setPreviewVersion(null);
        await onRestored();
        toast.success(
          "Source-only schedule load removed; project history retained",
        );
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Schedule restoration failed",
      );
      setPreviewVersion(null);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details className="rounded-xl border border-slate-200 bg-white px-5 py-4">
      <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">
        Restore a source-only schedule load
      </summary>
      <div className="mt-4 max-w-prose space-y-3">
        <p className="text-sm text-slate-600">
          Only for a project with no other assets, tasks or managed schedule.
          Removes the imported source view while keeping the project and its
          history.
        </p>
        <label className="block text-sm font-medium">
          Reason for restoration
          <Input
            className="mt-1 min-h-11"
            value={reason}
            onChange={(event) => {
              setReason(event.target.value);
              setPreviewVersion(null);
            }}
            maxLength={1000}
          />
        </label>
        <Button
          className="min-h-11"
          variant="outline"
          disabled={busy}
          onClick={() => void restore(true)}
        >
          Preview source removal
        </Button>
        {previewVersion !== null && (
          <div className="space-y-3 border-t pt-3">
            <p className="text-sm">
              The source schedule will be removed. No project or audit records
              will be deleted.
            </p>
            {previewVersion !== version && (
              <p role="alert" className="text-sm text-red-700">
                The project changed. Preview again.
              </p>
            )}
            <Button
              className="min-h-11"
              variant="destructive"
              disabled={
                busy || previewVersion !== version || reason.trim().length < 10
              }
              onClick={() => void restore(false)}
            >
              Confirm source removal
            </Button>
          </div>
        )}
      </div>
    </details>
  );
}
const statusLabel = (status: string) =>
  ({
    TK_NotStart: "Not started",
    TK_Active: "In progress",
    TK_Complete: "Complete",
  })[status] || status;

export function SourceProgrammeImport({
  projectId,
  projectName,
  version,
  onImported,
}: {
  projectId: string;
  projectName?: string;
  version: number;
  onImported?: () => Promise<void>;
}) {
  const id = useId();
  const app = useApp();
  const destination =
    projectName ??
    app.projects.find((project) => project.id === projectId)?.name ??
    projectId;
  const [file, setFile] = useState<File | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<{
    body: Uint8Array;
    summary: SourceProgrammeSummary;
    version: number;
  } | null>(null);
  async function send(
    body: Uint8Array,
    previewOnly: boolean,
    requestVersion: number,
  ) {
    const params = new URLSearchParams({
      version: String(requestVersion),
      reason: reason.trim() || "Preview P6 source schedule without saving",
      preview: String(previewOnly),
    });
    const response = await fetch(
      `/api/projects/${projectId}/programme-source?${params}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/gzip" },
        body: new Blob([new Uint8Array(body)], { type: "application/gzip" }),
      },
    );
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.error || "Schedule import failed.");
    return result as { summary: SourceProgrammeSummary; updated?: boolean };
  }
  async function stage() {
    if (!file) return;
    setBusy(true);
    setPreview(null);
    try {
      const fileBytes = new Uint8Array(await file.arrayBuffer());
      let body: Uint8Array;
      if (file.name.toLowerCase().endsWith(".gz")) {
        body = fileBytes;
      } else {
        const schedule = await parseP6Xer(fileBytes, file.name);
        const compressed = new Blob([JSON.stringify(schedule)])
          .stream()
          .pipeThrough(new CompressionStream("gzip"));
        body = new Uint8Array(await new Response(compressed).arrayBuffer());
      }
      if (body.byteLength > 4 * 1024 * 1024)
        throw new Error(
          "The compressed source exceeds the 4 MiB upload limit. No data was saved.",
        );
      const result = await send(body, true, version);
      setPreview({ body, summary: result.summary, version });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Could not read this XER export.",
      );
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    if (!preview || preview.version !== version || reason.trim().length < 10)
      return;
    setBusy(true);
    try {
      await send(preview.body, false, preview.version);
      setPreview(null);
      setFile(null);
      setReason("");
      await onImported?.();
      toast.success("P6 source schedule saved");
      if (
        hasModule(app.currentUser, "dashboard") ||
        hasModule(app.currentUser, "reports")
      ) {
        const action = {
          label: "Review report data",
          onClick: () =>
            window.location.assign(
              dashboardViewHref(projectId, { kind: "readiness" }),
            ),
        };
        try {
          const review = await apiRequest<ReportReadiness>(
            `/api/projects/${encodeURIComponent(projectId)}/report-readiness`,
          );
          const incomplete = review.reports.filter(
            (report) => report.state !== "ready",
          ).length;
          toast.info(
            incomplete
              ? `Saved-data check: ${incomplete} reports need data or a coverage review`
              : "Saved-data check: report inputs are available",
            { action },
          );
        } catch {
          toast.info(
            "Schedule saved. Report data check is unavailable; review it from the Dashboard.",
            { action },
          );
        }
      }
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Schedule was not saved.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">Destination: {destination}</p>
      <p className="text-sm leading-relaxed text-slate-600">
        Keep the complete exported schedule and its saved dates, calendars and
        relationships. This does not convert its logic into the app’s
        working-day calculation or create tasks.
      </p>
      <label htmlFor={`${id}-file`} className="block text-sm font-medium">
        XER export or prepared source package
      </label>
      <Input
        id={`${id}-file`}
        className="min-h-11"
        type="file"
        accept=".xer,.gz"
        disabled={busy}
        onChange={(event) => {
          setFile(event.target.files?.[0] ?? null);
          setPreview(null);
        }}
      />
      <Button
        type="button"
        className="min-h-11"
        disabled={busy || !file}
        onClick={stage}
      >
        <Upload className="size-4" aria-hidden="true" />
        {busy ? "Reading schedule…" : "Preview schedule"}
      </Button>
      {preview && (
        <section
          className="space-y-3 border-t border-slate-200 pt-4"
          aria-label="P6 import preview"
        >
          <p className="text-sm">
            Destination: <strong>{destination}</strong>
          </p>
          <p className="font-medium">
            Source programme: {preview.summary.projectName}
          </p>
          <p className="text-xs text-slate-600">{preview.summary.fileName}</p>
          <p className="text-sm tabular-nums">
            {number(preview.summary.activities)} activities ·{" "}
            {number(preview.summary.relationships)} relationships ·{" "}
            {number(preview.summary.calendars)} calendars
          </p>
          <p className="text-sm text-slate-600">
            The source schedule will be saved for this project. Existing assets,
            tasks and assignments are unchanged.
          </p>
          <label htmlFor={`${id}-reason`} className="block text-sm font-medium">
            Reason for this import
          </label>
          <Input
            id={`${id}-reason`}
            className="min-h-11"
            value={reason}
            maxLength={1000}
            disabled={busy}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Describe the schedule revision or test purpose"
          />
          {preview.version !== version && (
            <p role="alert" className="text-sm text-red-700">
              The project changed. Preview the file again before saving.
            </p>
          )}
          <Button
            type="button"
            className="min-h-11"
            disabled={
              busy || reason.trim().length < 10 || preview.version !== version
            }
            onClick={save}
          >
            Save source schedule
          </Button>
        </section>
      )}
    </div>
  );
}

type SourceProgrammeWorkspaceProps = {
  projectId: string;
  summary: SourceProgrammeSummary;
  defaultDurationMode?: SourceDurationMode;
  defaultScope?: "project" | "personal";
  defaultView?: Partial<SourceGanttViewState>;
  onOpenManaged: (activityId: string, anchor: HTMLElement) => void;
};
export function SourceProgrammeWorkspace(props: SourceProgrammeWorkspaceProps) {
  return (
    <SourceProgrammeView
      key={`${props.projectId}:${props.summary.sha256}`}
      {...props}
    />
  );
}
function SourceProgrammeView({
  projectId,
  summary,
  defaultDurationMode = "days",
  defaultScope = "project",
  defaultView,
  onOpenManaged,
}: SourceProgrammeWorkspaceProps) {
  const id = useId();
  const app = useApp();
  const canEdit = canConfirmWorkingSchedule(app.currentUser.role);
  const params = useSearchParams();
  const lookaheadFrom =
    params.get("view") === "lookahead" ? projectDate() : undefined;
  const project = app.projects.find((row) => row.id === projectId);
  const projectVersion = project?.commissioning?.version ?? 0;
  const [projection, setProjection] = useState<"working" | "source">(
    !lookaheadFrom && params.get("projection") === "source"
      ? "source"
      : "working",
  );
  const [editor, setEditor] = useState<{ internalId?: string } | null>(null);
  const [pendingDateChange, setPendingDateChange] = useState<{
    activity: SourceActivityView;
    dates: { start?: string; finish?: string };
    version: number;
    trigger: HTMLElement;
  } | null>(null);
  const dateChangeTrigger = useRef<HTMLElement | null>(null);
  const handledActivity = useRef<string | null>(null);
  const [query, setQuery] = useState(params.get("q") ?? "");
  const focus = params.get("focus") || undefined;
  const attention = params.get("attention") ?? "",
    area = readScheduleArea(params.get("area"), params.get("areaMatch"));
  const l3 = params.get("l3") ?? "";
  const dueFrom = params.get("dueFrom") ?? "",
    dueTo = params.get("dueTo") ?? "";
  function setUrlFilters(values: Record<string, string>) {
    const url = new URL(window.location.href);
    if (values.area === "") url.searchParams.delete("areaMatch");
    for (const [key, value] of Object.entries(values))
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    window.history.replaceState(null, "", url.pathname + url.search);
  }
  const [wbs, setWbs] = useState(params.get("wbs") ?? "");
  const [calendar, setCalendar] = useState(params.get("calendar") ?? "");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const defaults = {
    ...defaultView,
    durationMode: defaultView?.durationMode ?? defaultDurationMode,
  };
  const [view, setView] = useState(() =>
    sourceGanttInitialView(projectDate(), defaults),
  );
  const { anchor, scale, horizon, showLinks, durationMode, columns, critical } =
    view;
  const viewRef = useRef(view);
  const initialDateSettled = useRef(false);
  const [viewportDate, setViewportDate] = useState(anchor);
  const viewportDateRef = useRef(anchor);
  function updateViewportDate(date: string) {
    viewportDateRef.current = date;
    setViewportDate(date);
  }
  const [timelineReset, setTimelineReset] = useState(0);
  function applyViewCommand(command: SourceGanttViewCommand) {
    const navigates = [
      "date",
      "today",
      "pan",
      "scale",
      "horizon",
      "reset",
    ].includes(command.type);
    const next = reduceSourceGanttView(
      navigates
        ? { ...viewRef.current, anchor: viewportDateRef.current }
        : viewRef.current,
      command,
      projectDate(),
      defaults,
    );
    if (command.type === "critical" || command.type === "reset")
      setUrlFilters({ critical: next.critical === "all" ? "" : next.critical });
    viewRef.current = next;
    setView(next);
    if (command.type === "critical" || command.type === "reset") {
      setPendingDateChange(null);
      setPage(0);
    }
    if (navigates) {
      initialDateSettled.current = true;
      updateViewportDate(next.anchor);
      setTimelineReset((value) => value + 1);
    }
  }
  const detailTrigger = useRef<HTMLElement | null>(null);
  const detailContent = useRef<HTMLDivElement | null>(null);
  const detailRequest = useRef<AbortController | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  useEffect(() => () => detailRequest.current?.abort(), []);
  const [refresh, setRefresh] = useState(0);
  const cancelDateChange = useCallback(() => {
    setPendingDateChange(null);
    dateChangeTrigger.current?.focus({ preventScroll: true });
    dateChangeTrigger.current = null;
  }, [setPendingDateChange]);
  const dateChangeSaved = useCallback(() => {
    setRefresh((value) => value + 1);
    setPendingDateChange(null);
    dateChangeTrigger.current = null;
  }, [setRefresh, setPendingDateChange]);
  const loadedKey = useRef<string | null>(null);
  const pagingKey = JSON.stringify([
    lookaheadFrom,
    focus,
    projectId,
    summary.sha256,
    projectVersion,
    projection,
    query,
    l3,
    dueFrom,
    dueTo,
    attention,
    scheduleAreaQuery(area),
    wbs,
    calendar,
    status,
    critical,
  ]);
  const [pageSelection, setPageSelection] = useState({
    key: pagingKey,
    page: 0,
  });
  const page = pageSelection.key === pagingKey ? pageSelection.page : 0;
  const setPage = (next: number) => {
    setPageSelection((previous) =>
      previous.key === pagingKey && previous.page === next
        ? previous
        : { key: pagingKey, page: next },
    );
  };
  const requestKey = JSON.stringify([
    lookaheadFrom,
    focus,
    projectId,
    summary.sha256,
    projectVersion,
    projection,
    query,
    l3,
    dueFrom,
    dueTo,
    attention,
    scheduleAreaQuery(area),
    wbs,
    calendar,
    status,
    critical,
    page,
    refresh,
  ]);
  const [data, setData] = useState<
    | (SchedulePage & {
        workingRevision?: number;
        projectVersion?: number;
        pagingKey: string;
      })
    | null
  >(null);
  const [detail, setDetail] = useState<ScheduleDetail>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    loadedKey.current = null;
    try {
      sessionStorage.removeItem(`fieldtrack:schedule-view:${projectId}`);
    } catch {
      /* Browser storage may be disabled. */
    }
    const timer = setTimeout(
      async () => {
        setLoading(true);
        setError("");
        const params = new URLSearchParams({
          ...(lookaheadFrom ? { lookaheadFrom } : {}),
          ...(focus ? { focus } : {}),
          q: query,
          wbs,
          calendar,
          status,
          critical,
          page: String(page),
          view: projection,
          continuous: "1",
          ...(l3 ? { l3 } : {}),
          ...(dueFrom ? { dueFrom } : {}),
          ...(dueTo ? { dueTo } : {}),
          ...(attention ? { attention } : {}),
          ...scheduleAreaQuery(area),
        });
        try {
          const response = await fetch(
            `/api/projects/${projectId}/schedule-working?${params}`,
            { signal: controller.signal },
          );
          const result = await response.json();
          if (!response.ok)
            throw new Error(result.error || "Could not load schedule.");
          if (controller.signal.aborted) return;
          if (!lookaheadFrom && !initialDateSettled.current && page === 0) {
            initialDateSettled.current = true;
            const firstRows = (result as SourceProgrammePage).activities.slice(
              0,
              12,
            );
            const current = viewRef.current;
            const days =
              current.scale === "day" ? 4 : current.scale === "week" ? 14 : 31;
            const firstDated = firstRows.find((row) =>
              sourceBar(row, row.start ?? row.finish ?? current.anchor, 1, 1),
            );
            if (
              firstDated &&
              !firstRows.some((row) => sourceBar(row, current.anchor, days, 1))
            ) {
              const date = shiftSourceDate(
                (firstDated.start ?? firstDated.finish)!,
                -1,
              );
              const next = { ...current, anchor: date };
              viewRef.current = next;
              setView(next);
            }
          }
          loadedKey.current = requestKey;
          setData({ ...result, pagingKey });
        } catch (failure) {
          if (!controller.signal.aborted) {
            setData(null);
            setError(
              failure instanceof Error
                ? failure.message
                : "Could not load schedule.",
            );
          }
        } finally {
          if (!controller.signal.aborted) setLoading(false);
        }
      },
      query || wbs ? 200 : 0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    projectId,
    summary.sha256,
    lookaheadFrom,
    focus,
    query,
    l3,
    dueFrom,
    dueTo,
    attention,
    area,
    wbs,
    calendar,
    status,
    critical,
    page,
    refresh,
    projection,
    projectVersion,
    pagingKey,
    requestKey,
  ]);
  useEffect(() => {
    if (
      !data ||
      loading ||
      error ||
      projection !== "working" ||
      loadedKey.current !== requestKey
    )
      return;
    try {
      sessionStorage.setItem(
        `fieldtrack:schedule-view:${projectId}`,
        JSON.stringify({
          mode: "working",
          projectId,
          sourceSha256: summary.sha256,
          projectVersion: data.projectVersion ?? projectVersion,
          query: {
            focus,
            lookaheadFrom,
            q: query,
            wbs,
            calendar,
            status,
            critical,
            ...(l3 ? { l3 } : {}),
            ...(attention ? { attention } : {}),
            ...scheduleAreaQuery(area),
            ...(dueFrom ? { dueFrom } : {}),
            ...(dueTo ? { dueTo } : {}),
          },
          page: data.page,
          display: { ...view, anchor: viewportDate },
        }),
      );
    } catch {
      /* Missing storage disables view/row commands rather than guessing. */
    }
  }, [
    data,
    loading,
    error,
    projection,
    requestKey,
    projectId,
    summary.sha256,
    projectVersion,
    focus,
    lookaheadFrom,
    query,
    l3,
    dueFrom,
    dueTo,
    attention,
    area,
    wbs,
    calendar,
    status,
    critical,
    view,
    viewportDate,
  ]);
  useEffect(() => {
    function onCommand(event: Event) {
      const parsed = scheduleViewCommandSchema.safeParse(
        (event as CustomEvent<unknown>).detail,
      );
      if (!parsed.success) return;
      const message = parsed.data;
      function acknowledge(ok: boolean, error?: string) {
        if (message.requestId)
          window.dispatchEvent(
            new CustomEvent(scheduleViewCommandResultEvent, {
              detail: {
                requestId: message.requestId,
                projectId: message.projectId,
                ok,
                ...(error ? { error } : {}),
              },
            }),
          );
      }
      try {
        if (projection !== "working")
          throw Error("Open the working Schedule before changing its view.");
        if (error) throw Error("Reload the Schedule before changing its view.");
        if (loading || loadedKey.current !== requestKey)
          throw Error(
            "The Schedule is loading. Try the view command again when it is ready.",
          );
        const command = resolveScheduleViewCommand(message, {
          projectId,
          sourceSha256: summary.sha256,
          projectVersion: data?.projectVersion ?? projectVersion,
        });
        applyViewCommand(command);
        acknowledge(true);
      } catch (failure) {
        acknowledge(
          false,
          failure instanceof Error
            ? failure.message
            : "This view command could not be applied.",
        );
      }
    }
    window.addEventListener(scheduleViewCommandEvent, onCommand);
    return () =>
      window.removeEventListener(scheduleViewCommandEvent, onCommand);
    // View changes share the exact UI reducer and rebind to the latest viewport.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    projection,
    loading,
    error,
    requestKey,
    projectId,
    summary.sha256,
    projectVersion,
    data?.projectVersion,
    view,
    viewportDate,
  ]);
  const timelineData = data?.pagingKey === pagingKey ? data : null;
  const unknownCritical = timelineData?.criticality?.coverage.unknown ?? 0;
  const visible = timelineData?.activities ?? [];
  const activeFilters =
    [wbs, calendar, status, l3, dueFrom, dueTo, attention].filter(Boolean)
      .length +
    Number(area !== undefined) +
    Number(critical !== "all");
  const openDetail = useCallback(
    async (internalId: string, trigger: HTMLElement) => {
      detailRequest.current?.abort();
      const controller = new AbortController();
      detailRequest.current = controller;
      detailTrigger.current = trigger;
      setDetailLoading(true);
      try {
        const response = await fetch(
          `/api/projects/${projectId}/schedule-working?${new URLSearchParams({ internalId, view: projection })}`,
          { signal: controller.signal },
        );
        const result = await response.json();
        if (!response.ok)
          throw new Error(result.error || "Could not load activity.");
        if (!controller.signal.aborted) {
          const activity = (result as SchedulePage).detail;
          setDetail(
            activity && {
              ...activity,
              documents: (result as SchedulePage).activityProgress?.[internalId]
                ?.documents,
            },
          );
        }
      } catch (failure) {
        if (!controller.signal.aborted)
          toast.error(
            failure instanceof Error
              ? failure.message
              : "Could not load activity.",
          );
      } finally {
        if (!controller.signal.aborted) setDetailLoading(false);
      }
    },
    [projectId, projection, setDetailLoading, setDetail],
  );
  const linkedActivity = params.get("activity") ?? params.get("internalId");
  function openWorkingEditor() {
    if (!detail || projection !== "working") return;
    setPendingDateChange(null);
    if (detail.activity.registerActivity)
      onOpenManaged(
        detail.activity.activityId,
        detailTrigger.current ?? document.body,
      );
    else setEditor({ internalId: detail.activity.internalId });
    setDetail(undefined);
    setDetailLoading(false);
  }
  useEffect(() => {
    if (linkedActivity && handledActivity.current !== linkedActivity) {
      handledActivity.current = linkedActivity;
      void openDetail(
        linkedActivity,
        document.activeElement instanceof HTMLElement
          ? document.activeElement
          : document.body,
      );
    }
  }, [linkedActivity, openDetail]);
  return (
    <div className="space-y-2">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div
          className="flex min-w-0 items-center gap-1"
          aria-label="Schedule projection"
        >
          <Button
            variant={projection === "working" ? "default" : "outline"}
            aria-label="Working schedule"
            className="px-3 sm:px-4"
            aria-pressed={projection === "working"}
            onClick={() => {
              if (projection === "working") return;
              setPendingDateChange(null);
              setProjection("working");
              setUrlFilters({ projection: "working" });
              setPage(0);
              setLoading(true);
              setData(null);
            }}
          >
            <span className="sm:hidden">Working</span>
            <span className="hidden sm:inline">Working schedule</span>
          </Button>
          <Button
            variant={projection === "source" ? "default" : "outline"}
            aria-label="Original source"
            className="px-3 sm:px-4"
            aria-pressed={projection === "source"}
            onClick={() => {
              if (projection === "source") return;
              setPendingDateChange(null);
              setProjection("source");
              setUrlFilters({
                projection: "source",
                ...(lookaheadFrom ? { view: "" } : {}),
              });
              setPage(0);
              setLoading(true);
              setData(null);
              setEditor(null);
            }}
          >
            <span className="sm:hidden">Source</span>
            <span className="hidden sm:inline">Original source</span>
          </Button>
          <InfoPopover label="About this source schedule">
            <p className="font-medium text-slate-950">{summary.projectName}</p>
            <p>
              Starting view:{" "}
              {defaultScope === "personal"
                ? "personal preference in this browser"
                : "shared project default"}
              ; {defaults.scale ?? "day"} calendar scale, duration{" "}
              {defaults.durationMode}. Changes here are temporary; Reset
              restores this starting view and Today.
            </p>
            <p>
              {loading
                ? "Loading…"
                : `${number(data?.total ?? 0)} matching activities`}
            </p>
            <p>
              {projection === "working"
                ? `Working revision ${data?.workingRevision ?? project?.commissioning?.workingSchedule?.revision ?? 0}. Working dates and links; original source retained.`
                : "Original imported dates and relationships; read only."}
            </p>
            <p>
              {number(data?.summary.activities ?? summary.activities)}{" "}
              activities ·{" "}
              {number(data?.summary.relationships ?? summary.relationships)}{" "}
              relationships · {number(summary.calendars)} calendars ·{" "}
              {number(summary.wbs)} WBS records.
            </p>
            <p>
              Dates are saved actual and remaining forecasts. No automatic P6
              recalculation. Days use each activity’s saved calendar hours per
              day; unavailable conversions stay in source hours.
            </p>
          </InfoPopover>
        </div>
        {projection === "working" && hasModule(app.currentUser, "tasks") && (
          <Button
            variant="outline"
            aria-label="Create an asset activity"
            className="ml-auto size-11 px-2 lg:ml-0 xl:w-auto xl:px-4"
            onClick={() => {
              setPendingDateChange(null);
              setEditor({});
            }}
          >
            <Plus className="size-4 xl:hidden" aria-hidden="true" />
            <span className="hidden xl:inline">Create an asset activity</span>
          </Button>
        )}
        {editor && (
          <WorkingScheduleEditor
            key={`${projectId}-${editor.internalId ?? "new"}`}
            projectId={projectId}
            sourceSha256={summary.sha256}
            internalId={editor.internalId}
            onClose={() => setEditor(null)}
            onSaved={async () => {
              await app.refreshData();
              setRefresh((value) => value + 1);
              setProjection("working");
              setUrlFilters({ projection: "working" });
              setEditor(null);
            }}
          />
        )}
        <section
          className="flex min-w-0 basis-full items-center gap-2 lg:flex-1"
          aria-label="Filter schedule"
        >
          <label htmlFor={`${id}-query`} className="block min-w-0 flex-1">
            <span className="sr-only">Activity ID or name</span>
            <Input
              id={`${id}-query`}
              className="min-h-11 min-w-0 w-full text-sm font-normal"
              value={query}
              onChange={(event) => {
                setPendingDateChange(null);
                setQuery(event.target.value);
                setUrlFilters({ q: event.target.value });
                setPage(0);
              }}
              placeholder="Find an activity by ID or name"
            />
          </label>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="min-h-11 shrink-0">
                <SlidersHorizontal className="size-4" aria-hidden="true" />
                Filters{activeFilters > 0 && ` (${activeFilters})`}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="end"
              aria-label="Activity filters"
              className="max-h-[var(--radix-popover-content-available-height)] w-[min(27rem,calc(100vw-1.5rem))] overflow-y-auto bg-white"
            >
              <div
                role="group"
                aria-label="Activity filters"
                className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <L3Select
                  value={l3}
                  onChange={(value) => setUrlFilters({ l3: value })}
                />
                {(attention || area !== undefined) && (
                  <Button
                    variant="ghost"
                    onClick={() => setUrlFilters({ attention: "", area: "" })}
                  >
                    Clear {attention === "late" ? "overdue" : attention}{" "}
                    {area === null ? "missing area" : area} filter
                  </Button>
                )}
                {(dueFrom || dueTo) && (
                  <Button
                    variant="ghost"
                    onClick={() => setUrlFilters({ dueFrom: "", dueTo: "" })}
                  >
                    Clear finish dates
                  </Button>
                )}
                <label
                  htmlFor={`${id}-status`}
                  className="min-w-0 text-xs font-medium text-slate-600"
                >
                  Status
                  <FieldSelect
                    id={`${id}-status`}
                    className="mt-1 min-h-11 min-w-0 w-full text-sm font-normal"
                    value={status}
                    onValueChange={(selectedValue) => {
                      setPendingDateChange(null);
                      setStatus(selectedValue);
                      setUrlFilters({ status: selectedValue });
                      setPage(0);
                    }}
                    options={[
                      { value: "", label: "All statuses" },
                      ...(data?.filters.statuses.map((item) => ({
                        value: item,
                        label: statusLabel(item),
                      })) ?? []),
                    ]}
                  />
                </label>
                <div className="min-w-0 text-xs font-medium text-slate-600">
                  <label
                    htmlFor={`${id}-critical`}
                    className="text-xs font-medium text-slate-600"
                  >
                    Priority
                  </label>
                  <div className="mt-1 flex min-w-0 items-center gap-1">
                    <FieldSelect
                      id={`${id}-critical`}
                      className="min-h-11 min-w-0 flex-1 text-sm font-normal"
                      value={critical}
                      onValueChange={(selectedValue) =>
                        applyViewCommand({
                          type: "critical",
                          filter:
                            selectedValue as SourceGanttViewState["critical"],
                        })
                      }
                      options={[
                        { value: "all", label: "All activities" },
                        { value: "yes", label: "Critical" },
                        { value: "no", label: "Non-critical" },
                        { value: "unknown", label: "Unknown" },
                      ]}
                    />
                    <SourceCriticalityInfo
                      metadata={loading ? undefined : data?.criticality}
                      loading={loading}
                    />
                  </div>
                </div>
                <label
                  htmlFor={`${id}-wbs`}
                  className="min-w-0 text-xs font-medium text-slate-600"
                >
                  WBS ID or path
                  <Input
                    id={`${id}-wbs`}
                    className="mt-1 min-h-11 w-full text-sm font-normal"
                    value={wbs}
                    onChange={(event) => {
                      setPendingDateChange(null);
                      setWbs(event.target.value);
                      setUrlFilters({ wbs: event.target.value });
                      setPage(0);
                    }}
                    placeholder="Work package"
                  />
                </label>
                <label
                  htmlFor={`${id}-calendar`}
                  className="min-w-0 text-xs font-medium text-slate-600"
                >
                  Calendar
                  <FieldSelect
                    id={`${id}-calendar`}
                    className="mt-1 min-h-11 min-w-0 w-full text-sm font-normal"
                    value={calendar}
                    onValueChange={(selectedValue) => {
                      setPendingDateChange(null);
                      setCalendar(selectedValue);
                      setUrlFilters({ calendar: selectedValue });
                      setPage(0);
                    }}
                    options={[
                      { value: "", label: "All calendars" },
                      ...(data?.filters.calendars.map((item) => ({
                        value: item.id,
                        label: item.name || item.id,
                      })) ?? []),
                    ]}
                  />
                </label>
                {(query || activeFilters > 0) && (
                  <Button
                    variant="ghost"
                    className="min-h-11 px-2"
                    onClick={() => {
                      setQuery("");
                      setUrlFilters({
                        focus: "",
                        q: "",
                        l3: "",
                        dueFrom: "",
                        dueTo: "",
                        wbs: "",
                        status: "",
                        calendar: "",
                        critical: "",
                        attention: "",
                        area: "",
                      });
                      setWbs("");
                      setCalendar("");
                      setStatus("");
                      applyViewCommand({ type: "critical", filter: "all" });
                      setPage(0);
                    }}
                  >
                    Clear filters
                  </Button>
                )}
              </div>
            </PopoverContent>
          </Popover>
        </section>
      </header>
      {error && (
        <div role="alert" className="space-y-2 text-sm text-red-700">
          <p>{error}</p>
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() => setRefresh((value) => value + 1)}
          >
            Try loading again
          </Button>
        </div>
      )}
      {!loading && timelineData && !visible.length ? (
        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
          <p aria-live="polite">
            {focus
              ? "The linked activity is unavailable in this schedule view."
              : "No activities match these filters."}
          </p>
          {critical === "yes" && unknownCritical > 0 && (
            <p>
              Saved P6 criticality is unknown for {number(unknownCritical)}{" "}
              activities in this schedule. Missing float is not treated as
              non-critical.
            </p>
          )}
          <Button
            variant="outline"
            className="min-h-11"
            onClick={() => {
              setUrlFilters({
                focus: "",
                q: "",
                l3: "",
                dueFrom: "",
                dueTo: "",
                wbs: "",
                status: "",
                calendar: "",
                critical: "",
                attention: "",
                area: "",
              });
              setQuery("");
              setWbs("");
              setCalendar("");
              setStatus("");
              applyViewCommand({ type: "critical", filter: "all" });
              setPage(0);
            }}
          >
            Clear filters
          </Button>
        </div>
      ) : (
        !error && (
          <SourceProgrammeGantt
            data={timelineData}
            pagingKey={pagingKey}
            onPageChange={setPage}
            anchor={anchor}
            scale={scale}
            horizon={horizon}
            today={projectDate()}
            columns={columns}
            onViewportDateChange={updateViewportDate}
            showLinks={showLinks}
            loading={loading || !timelineData}
            progress={timelineData?.activityProgress}
            projection={projection}
            projectId={projectId}
            firstRowNumber={(data?.page ?? 0) * (data?.pageSize ?? 50) + 1}
            durationMode={durationMode}
            resetViewKey={timelineReset}
            onSelect={openDetail}
            onGoTo={(row) => {
              const value = sourcePageAnchor([row]);
              if (value) applyViewCommand({ type: "date", date: value });
            }}
            onPanToDate={(date) => applyViewCommand({ type: "date", date })}
            onDateChange={
              projection === "working" &&
              app.currentUser.role !== "worker" &&
              hasModule(app.currentUser, "commissioning") &&
              !loading &&
              !error &&
              !pendingDateChange
                ? (activity, dates, trigger) => {
                    if (loadedKey.current !== requestKey) {
                      toast.error(
                        "The Schedule is refreshing. Try the date change again when it has loaded.",
                      );
                      return;
                    }
                    dateChangeTrigger.current = trigger;
                    setPendingDateChange({
                      activity,
                      dates,
                      trigger,
                      version: data?.projectVersion ?? projectVersion,
                    });
                  }
                : undefined
            }
            dateChangeReview={
              pendingDateChange && projection === "working" ? (
                <ScheduleDateChangeReview
                  key={`${pendingDateChange.activity.internalId}:${pendingDateChange.version}:${pendingDateChange.dates.start ?? ""}:${pendingDateChange.dates.finish ?? ""}`}
                  projectId={projectId}
                  sourceSha256={summary.sha256}
                  version={pendingDateChange.version}
                  activity={pendingDateChange.activity}
                  dates={pendingDateChange.dates}
                  onCancel={cancelDateChange}
                  onSaved={dateChangeSaved}
                />
              ) : null
            }
            controls={
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
                <div className="flex items-center gap-1">
                  <Button
                    variant="outline"
                    className="min-h-11 min-w-11 px-2"
                    onClick={() =>
                      applyViewCommand({ type: "pan", direction: -1 })
                    }
                    aria-label="Earlier timeline"
                  >
                    <ArrowLeft className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="outline"
                    className="min-h-11 min-w-11 px-2"
                    onClick={() =>
                      applyViewCommand({ type: "pan", direction: 1 })
                    }
                    aria-label="Later timeline"
                  >
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Button>
                  <Button
                    variant="outline"
                    className="min-h-11 px-3 sm:px-4"
                    onClick={() => applyViewCommand({ type: "today" })}
                  >
                    Today
                  </Button>
                </div>
                <label htmlFor={`${id}-anchor`} className="sr-only">
                  Gantt go to date
                </label>
                <Input
                  id={`${id}-anchor`}
                  aria-label="Gantt go to date"
                  className="min-h-11 min-w-0 w-[9rem]"
                  type="date"
                  value={viewportDate}
                  onChange={(event) => {
                    if (event.target.value)
                      applyViewCommand({
                        type: "date",
                        date: event.target.value,
                      });
                  }}
                />
                <Button
                  variant="ghost"
                  aria-label="Activity dates"
                  title="Show these activity dates"
                  className="hidden min-h-11 px-3 sm:inline-flex"
                  disabled={!visible.some((row) => row.start || row.finish)}
                  onClick={() => {
                    const date = sourcePageAnchor(visible);
                    if (date) applyViewCommand({ type: "date", date });
                  }}
                >
                  <ArrowRight className="size-4" aria-hidden="true" />
                  Activity dates
                </Button>
                <ScheduleViewControls
                  view={view}
                  onCommand={applyViewCommand}
                />
              </div>
            }
          />
        )
      )}
      <Dialog
        open={Boolean(detail) || detailLoading}
        onOpenChange={(open) => {
          if (!open) {
            detailRequest.current?.abort();
            setDetailLoading(false);
            setDetail(undefined);
          }
        }}
      >
        <DialogContent
          ref={detailContent}
          className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-3xl"
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            detailContent.current?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            detailTrigger.current?.focus({ preventScroll: true });
          }}
        >
          <DialogTitle className="pr-8">
            {detail?.activity.registerActivity
              ? "Managed activity details"
              : "Source activity details"}
          </DialogTitle>
          {detailLoading ? (
            <p role="status">Loading activity…</p>
          ) : (
            detail && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-semibold">
                      {detail.activity.activityId} · {detail.activity.name}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600">
                      {detail.sourceLine
                        ? `Source TASK line ${detail.sourceLine}. Dates and raw values are retained as exported.`
                        : "Saved in the working Schedule."}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    className="min-h-11"
                    onClick={() => {
                      setDetail(undefined);
                      setDetailLoading(false);
                    }}
                  >
                    Close details
                  </Button>
                </div>
                <p className="text-sm text-slate-600">
                  {statusLabel(detail.activity.status)} ·{" "}
                  {detail.activity.durationDays !== undefined
                    ? `${new Intl.NumberFormat("en-GB", { maximumFractionDigits: 2 }).format(detail.activity.durationDays)} days${detail.activity.calendarHoursPerDay ? ` (${detail.activity.calendarHoursPerDay} hours/day)` : ""} · `
                    : ""}
                  {detail.activity.durationHours || "No recorded duration"}
                  {detail.activity.durationHours ? " source hours" : ""} ·{" "}
                  {detail.activity.calendarName}
                </p>
                <p className="text-sm text-slate-600 break-words">
                  {detail.activity.wbsPath}
                </p>
                <p className="text-sm text-slate-600">
                  {sourceCriticalityLabel(detail.activity.criticality)}
                </p>
                {projection === "working" && detail.documents && (
                  <ScheduleDocumentDetails
                    documents={detail.documents}
                    projectId={projectId}
                  />
                )}
                <div className="flex flex-wrap gap-2">
                  <Button
                    disabled={
                      projection !== "working" || !canEdit || !app.isOnline
                    }
                    onClick={openWorkingEditor}
                  >
                    Edit working dates and links
                  </Button>
                  {projection === "working" && !canEdit && (
                    <Button
                      variant="outline"
                      disabled={!app.isOnline}
                      onClick={openWorkingEditor}
                    >
                      Preview date changes
                    </Button>
                  )}
                </div>
                <details>
                  <summary className="min-h-11 cursor-pointer content-center text-sm font-medium">
                    All source activity fields
                  </summary>
                  <dl className="grid max-h-96 gap-x-5 gap-y-2 overflow-auto sm:grid-cols-[max-content_1fr] text-sm">
                    {Object.entries(detail.fields).map(([field, value]) => (
                      <div key={field} className="contents">
                        <dt className="font-medium break-all">{field}</dt>
                        <dd className="break-all whitespace-pre-wrap text-slate-700">
                          {value || "Not recorded"}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </details>
                <h4 className="text-sm font-medium">
                  Predecessors and successors (
                  {number(detail.relationships.length)})
                </h4>
                <p className="text-xs text-slate-600">
                  Lag values are source hours. Unknown relationship codes and
                  repeated pairs remain unchanged.
                </p>
                <div className="max-h-96 overflow-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr>
                        <th className="p-2">Predecessor</th>
                        <th className="p-2">Successor</th>
                        <th className="p-2">Type</th>
                        <th className="p-2">Lag hours</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.relationships.map((link) => (
                        <tr
                          key={link.sourceLine}
                          className="border-t border-slate-200"
                        >
                          <td className="p-2">{link.predecessorActivityId}</td>
                          <td className="p-2">{link.successorActivityId}</td>
                          <td className="p-2">{link.type}</td>
                          <td className="p-2 tabular-nums">
                            {link.lagHours || "Not recorded"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
