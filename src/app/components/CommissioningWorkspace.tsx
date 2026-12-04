"use client";
import { FieldSelect } from "./ui/field-select";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { matchesCopilotAssetFilters } from "@/lib/copilot";
import { ArrowRight, FileText } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "../contexts/AppContext";
import { AppShell } from "./AppShell";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "./ui/dialog";
import {
  commissioning,
  LEVELS,
  PRIORITIES,
  MODULES,
  hasModule,
  tagReviewLabels,
  type Asset,
  type Level,
  type ScheduleActivity,
} from "@/lib/commissioning";
import { type RegisterImport } from "@/lib/commissioning-import";
import { assetFieldOptions, filterAssetRegister } from "@/lib/asset-register";
import { duplicateAssetDraft } from "@/lib/asset-register-mutations";
import { AssetRaciPanel } from "./EquipmentRaci";
import { AssetBimProgress, BimWorkspace } from "./BimProgress";
import { AssetRegister } from "./AssetRegister";
import { AssetDocumentProgress } from "./AssetDocumentProgress";
import { buildTagDocumentIndex } from "@/lib/tag-document-progress";
import { buildAssetDocumentRollups } from "@/lib/asset-document-rollup";
import { EquipmentStatusMatrix } from "./EquipmentStatusMatrix";
import { ProjectAudit } from "./ProjectAudit";
import { ProjectSetup } from "./ProjectSetup";
import { ProjectDefaultSettings } from "./ProjectViewSettings";
import { ProjectGettingStarted } from "./ProjectGettingStarted";
import { TagLevel } from "./TagLevel";
import { TagWorkDialog } from "./TagWorkDialog";
import { DocumentRequirementsEditor } from "./DocumentRequirements";
import { AssetTransferControls, RevisionReason } from "./AssetTransferControls";
import { CommissioningReport, type ReportView } from "./CommissioningReport";
import { useLinkedProject } from "./useLinkedProject";
import { ProjectReportView } from "./ProjectReportView";
import { reportQuerySchema } from "@/lib/project-reports";
import { type Project, type User, type Task, statusLabels } from "@/lib/domain";

type Preview = {
  changes: string[];
  errors: string[];
  assets: number;
  schedule: number;
  programmeId?: string;
};
export function CommissioningWorkspace({
  admin = false,
  reports = false,
}: {
  admin?: boolean;
  reports?: boolean;
}) {
  return admin ? (
    <ProjectAdminWorkspace />
  ) : (
    <OperationalWorkspace reports={reports} />
  );
}
function OperationalWorkspace({ reports }: { reports: boolean }) {
  const params = useSearchParams();
  const app = useApp(),
    linkedProject = useLinkedProject();
  const requestedProject = linkedProject.requested,
    project = linkedProject.project;
  const assignedRequest = app.projects.some((p) => p.id === requestedProject);
  const reportQuery = reportQuerySchema.safeParse(
    Object.fromEntries(
      Array.from(params.entries()).filter(
        ([key]) => key in reportQuerySchema.shape,
      ),
    ),
  );
  const newReports = reports && (params.has("report") || !params.has("view"));
  return (
    <AppShell
      title={reports ? "Management reports" : "Asset management"}
      subtitle={
        reports ? "Project reports and commissioning records." : undefined
      }
      wide
    >
      {requestedProject && !assignedRequest ? (
        <p role="alert" className="text-sm text-red-700">
          This project is not available to your account. Choose an assigned
          project.
        </p>
      ) : linkedProject.opening ? (
        <p role="status">Opening the linked project…</p>
      ) : project && newReports ? (
        reportQuery.success ? (
          <div className="space-y-5">
            <ProjectReportView
              key={`${project.id}-${JSON.stringify(reportQuery.data)}`}
              projectId={project.id}
              initialQuery={reportQuery.data}
            />
            <Link
              className="inline-flex min-h-11 items-center text-sm text-blue-700 underline"
              href={`/reports?projectId=${encodeURIComponent(project.id)}&view=tags`}
            >
              Other commissioning reports
            </Link>
          </div>
        ) : (
          <p role="alert">
            The report filters are invalid.{" "}
            <Link className="underline text-blue-700" href="/reports">
              Reset report filters
            </Link>
          </p>
        )
      ) : project &&
        !reports &&
        params.get("view") === "bim" &&
        hasModule(app.currentUser, "commissioning") ? (
        <BimWorkspace key={project.id} project={project} />
      ) : project ? (
        <ProjectWorkspace
          key={`${project.id}-${reports}-${params.get("asset") ?? ""}-${params.get("view") ?? ""}`}
          project={project}
          admin={false}
          reports={reports}
        />
      ) : (
        <p>No project assigned.</p>
      )}
    </AppShell>
  );
}
type AdminSection = "setup" | "tags" | "defaults" | "access" | "history";
const adminAnchors: Record<string, AdminSection> = {
  "#create-project": "setup",
  "#commissioning-levels": "tags",
  "#document-columns": "tags",
  "#project-view-defaults": "defaults",
};
function subscribeAdminHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
function ProjectAdminWorkspace() {
  const { project, opening, unavailable } = useLinkedProject();
  const app = useApp();
  const params = useSearchParams();
  const hash = useSyncExternalStore(
    subscribeAdminHash,
    () => window.location.hash,
    () => "",
  );
  const section = params.get("section") || adminAnchors[hash];
  useEffect(() => {
    if (hash && adminAnchors[hash] === section && !opening)
      document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash, section, opening]);
  const href = (path: string, values: Record<string, string> = {}) => {
    const search = new URLSearchParams({
      ...(project && { projectId: project.id }),
      ...values,
    });
    return path + (search.size ? "?" + search : "");
  };
  const pages = [
    ...(project
      ? [
          { name: "Project details", url: href("/project-details") },
          {
            name: "Asset list",
            url: href("/commissioning", { view: "assets" }),
          },
          { name: "Tag setup", url: href("/admin", { section: "tags" }) },
          {
            name: "Dashboard defaults",
            url: href("/admin", { section: "defaults" }),
          },
          {
            name: "Inventory and history",
            url: href("/admin", { section: "history" }),
          },
        ]
      : []),
    { name: "Project setup", url: href("/admin", { section: "setup" }) },
    { name: "Feature access", url: href("/admin", { section: "access" }) },
  ];
  let body;
  if (unavailable)
    body = (
      <p role="alert">
        This project is unavailable. Select an assigned project.
      </p>
    );
  else if (opening) body = <p role="status">Opening the linked project…</p>;
  else if (section === "setup")
    body = (
      <>
        <ProjectSetup />
        {project && (
          <ProjectGettingStarted
            project={project}
            taskCount={
              app.tasks.filter((t) => t.projectId === project.id).length
            }
            canPlan={hasModule(app.currentUser, "commissioning")}
            canWork={hasModule(app.currentUser, "tasks")}
            compact
          />
        )}
      </>
    );
  else if (section === "access")
    body = (
      <section className="space-y-4 rounded-lg border bg-card p-5">
        <h2 className="font-semibold">Feature access by person</h2>
        {app.users.map((user) => (
          <UserModules key={`${user.id}-${user.modules?.join()}`} user={user} />
        ))}
      </section>
    );
  else if (section === "defaults" && project)
    body = <ProjectDefaultSettings project={project} />;
  else if ((section === "tags" || section === "history") && project)
    body = (
      <>
        {section === "tags" && (
          <nav
            aria-label="Tag configuration"
            className="flex flex-wrap gap-x-6"
          >
            <Link
              className="inline-flex min-h-11 items-center gap-1 font-medium text-primary underline"
              href={href("/checksheets", { view: "requirements" })}
            >
              Tag requirements <ArrowRight size={14} />
            </Link>
            <Link
              className="inline-flex min-h-11 items-center gap-1 font-medium text-primary underline"
              href={href("/checksheets", { view: "raci" })}
            >
              Equipment RACI <ArrowRight size={14} />
            </Link>
          </nav>
        )}
        <ProjectWorkspace
          key={`${project.id}:${section}`}
          project={project}
          admin
          adminSection={section}
          reports={false}
        />
      </>
    );
  else
    body = (
      <nav aria-label="Project administration" className="mx-auto max-w-3xl">
        {project && (
          <h2 className="mb-4 text-xl font-semibold">{project.name}</h2>
        )}
        <ul className="divide-y rounded-lg border bg-card px-4 sm:px-6">
          {pages.map((page) => (
            <li key={page.name}>
              <Link
                href={page.url}
                prefetch={false}
                className="flex min-h-14 items-center justify-between gap-4 py-2 text-sm text-foreground hover:text-primary"
              >
                <span className="font-semibold">{page.name}</span>
                <span className="inline-flex items-center gap-1 text-primary">
                  Details <ArrowRight size={14} aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    );
  return (
    <AppShell title="Project admin" wide>
      {section && (
        <Link
          href={href("/admin")}
          className="inline-flex min-h-11 items-center text-sm font-medium underline"
        >
          Back to project admin
        </Link>
      )}
      {body}
    </AppShell>
  );
}
function UserModules({ user }: { user: User }) {
  const { mutate, isOnline } = useApp(),
    [busy, setBusy] = useState(false);
  const [modules, setModules] = useState(
    [...MODULES].filter((m) => hasModule(user, m)),
  );
  if (user.role === "admin")
    return <p className="text-sm">{user.name} · Administrator · All modules</p>;
  const allowed = MODULES.filter(
    (m) =>
      user.role !== "worker" ||
      ["tasks", "time", "commissioning", "feedback"].includes(m),
  );
  async function save() {
    setBusy(true);
    try {
      await mutate(`/api/team/${user.id}/modules`, {
        method: "PATCH",
        body: JSON.stringify({ modules }),
      });
      toast.success("Feature access updated");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="border-t pt-4 space-y-3">
      <div className="flex flex-wrap justify-between gap-2">
        <p className="text-sm font-medium">
          {user.name}{" "}
          <span className="text-slate-600 font-normal">· {user.role}</span>
        </p>
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setModules(["tasks"])}
          >
            Task-only profile
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setModules([...allowed])}
          >
            Full role access
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-4">
        {allowed.map((m) => (
          <label className="text-xs flex items-center gap-2 capitalize" key={m}>
            <input
              type="checkbox"
              checked={modules.includes(m)}
              disabled={m === "tasks"}
              onChange={(e) =>
                setModules(
                  e.target.checked
                    ? [...modules, m]
                    : modules.filter((x) => x !== m),
                )
              }
            />
            {m}
          </label>
        ))}
        <Button size="sm" onClick={save} disabled={busy || !isOnline}>
          Save access
        </Button>
      </div>
    </div>
  );
}
function ProjectWorkspace({
  project,
  admin,
  adminSection,
  reports,
}: {
  project: Project;
  admin: boolean;
  adminSection?: "tags" | "history";
  reports: boolean;
}) {
  const params = useSearchParams();
  const router = useRouter();
  const linkedAssetId = params.get("asset");
  const { mutate, isOnline, currentUser, tasks, attachments } = useApp(),
    state = useMemo(() => commissioning(project), [project]);
  const projectTasks = useMemo(
    () => tasks.filter((task) => task.projectId === project.id),
    [tasks, project.id],
  );
  const documentIndex = useMemo(
    () => buildTagDocumentIndex(state, projectTasks),
    [state, projectTasks],
  );
  const documentRollup = useMemo(
    () => buildAssetDocumentRollups(state.assets, documentIndex),
    [state.assets, documentIndex],
  );
  const requestedView = params.get("view");
  const equipmentViewRequested = ["status", "equipment"].includes(
    requestedView ?? "",
  );
  const inlineEquipmentStatus =
    !admin &&
    !reports &&
    equipmentViewRequested &&
    !hasModule(currentUser, "reports");
  const [view, setView] = useState<ReportView>(
      [
        "tasks",
        "tags",
        "schedule",
        "handover",
        "conformance",
        "equipment",
        "trend",
      ].includes(requestedView ?? "")
        ? (requestedView as ReportView)
        : "tags",
    ),
    [asset, setAsset] = useState<Asset | null>(null),
    [schedule, setSchedule] = useState<ScheduleActivity | null>(null);
  const [payload, setPayload] = useState<RegisterImport | null>(null),
    [preview, setPreview] = useState<Preview | null>(null),
    [previewVersion, setPreviewVersion] = useState<number | null>(null),
    [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [newAssetId, setNewAssetId] = useState("");
  const [inspectedTagWork, setInspectedTagWork] = useState<{
    assetId: string;
    levels: Level[];
    returnFocus: HTMLButtonElement;
  } | null>(null);
  const [transferOpen, setTransferOpen] = useState(false),
    [reportsOpen, setReportsOpen] = useState(reports),
    [historyOpen, setHistoryOpen] = useState(false),
    [inventoryOpen, setInventoryOpen] = useState(false),
    [tagsAssetId, setTagsAssetId] = useState<string | null>(linkedAssetId),
    [generateOpen, setGenerateOpen] = useState(false);
  const editorHeading = useRef<HTMLHeadingElement>(null),
    previewHeading = useRef<HTMLHeadingElement>(null),
    transferHeading = useRef<HTMLElement>(null),
    tagsHeading = useRef<HTMLHeadingElement>(null);
  const generateDetails = useRef<HTMLDetailsElement>(null);
  const assetTrigger = useRef<HTMLButtonElement | null>(null);
  const openTransfer = useCallback(() => {
    setTransferOpen(true);
    transferHeading.current?.scrollIntoView({ block: "start" });
    transferHeading.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const revealImport = () => {
      if (window.location.hash === "#import-register") openTransfer();
    };
    const frame = window.requestAnimationFrame(revealImport);
    window.addEventListener("hashchange", revealImport);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", revealImport);
    };
  }, [openTransfer]);
  useEffect(() => {
    if (asset?.id) {
      editorHeading.current?.scrollIntoView({ block: "start" });
      editorHeading.current?.focus({ preventScroll: true });
    }
  }, [asset]);
  useEffect(() => {
    if (preview) {
      previewHeading.current?.scrollIntoView({ block: "start" });
      previewHeading.current?.focus({ preventScroll: true });
    }
  }, [preview]);
  useEffect(() => {
    if (tagsAssetId) {
      tagsHeading.current?.scrollIntoView({ block: "start" });
      tagsHeading.current?.focus({ preventScroll: true });
    }
  }, [tagsAssetId]);
  useEffect(() => {
    if (generateOpen) {
      generateDetails.current?.scrollIntoView({ block: "start" });
      generateDetails.current
        ?.querySelector("textarea")
        ?.focus({ preventScroll: true });
    }
  }, [generateOpen]);
  const canEdit =
    currentUser.role !== "worker" && hasModule(currentUser, "commissioning");
  const stale = previewVersion !== state.version;
  async function run(data: object) {
    return mutate<Preview>(`/api/projects/${project.id}/commissioning`, {
      method: "PATCH",
      body: JSON.stringify({ version: state.version, reason, ...data }),
    });
  }
  async function stage(data: RegisterImport) {
    setBusy(true);
    try {
      const result = await run({
        action: "import",
        data,
        preview: true,
        reason:
          reason.trim().length >= 10
            ? reason
            : "Preview only — no saved change",
      });
      setPayload(data);
      setPreview(result);
      setPreviewVersion(state.version);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Preview failed");
    } finally {
      setBusy(false);
    }
  }
  async function commit() {
    if (!payload) return;
    setBusy(true);
    try {
      await run({ action: "import", data: payload });
      setPreview(null);
      setPayload(null);
      setAsset(null);
      setSchedule(null);
      if (payload.assets.length === 1) setTagsAssetId(payload.assets[0].id);
      setReason("");
      toast.success("Register saved");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  async function configure(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    try {
      await run({
        action: "configure",
        config: {
          ...state.config,
          levels: f.getAll("levels"),
          priorities: f.getAll("priorities"),
          projectType: String(f.get("projectType") || "").trim() || undefined,
          location: String(f.get("projectLocation") || "").trim() || undefined,
          capacityMw: f.get("capacityMw")
            ? Number(f.get("capacityMw"))
            : undefined,
          documentRequirements: JSON.parse(
            String(f.get("documentRequirements") ?? "{}"),
          ),
          phasePresentation: Object.fromEntries(
            LEVELS.map((level) => [
              level,
              {
                label: String(f.get(`label-${level}`) || level),
                color: String(f.get(`color-${level}`) || "#2563eb"),
              },
            ]),
          ),
        },
      });
      toast.success("Project setup saved");
      setReason("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }
  function assetForm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const assetId = String(f.get("id") ?? "").trim();
    if (!asset?.id && state.assets.some((row) => row.id === assetId)) {
      toast.error(
        "An asset with this ID already exists. Open it to edit or choose another ID.",
      );
      return;
    }
    void stage({
      assets: [
        {
          ...asset,
          id: assetId,
          clientAssetId: String(f.get("clientAssetId") || "").trim(),
          programmeActivityId: String(
            f.get("programmeActivityId") || "",
          ).trim(),
          name: String(f.get("name")),
          equipmentType: String(f.get("equipmentType")),
          location: String(f.get("location")),
          phase: String(f.get("phase") || ""),
          floor: String(f.get("floor") || ""),
          area: String(f.get("area") || ""),
          clientSupplied:
            f.get("clientSupplied") === ""
              ? null
              : f.get("clientSupplied") === "true",
          discipline: String(f.get("discipline") || ""),
          parentAssetId: String(f.get("parentAssetId") || ""),
          serialNumber: String(f.get("serialNumber") || ""),
          owner: String(f.get("owner") || ""),
          vendor: String(f.get("vendor") || "").trim(),
          levels: f.getAll("levels") as Asset["levels"],
          deliveryActivityId:
            String(f.get("deliveryActivityId") || "") || undefined,
          expectedDelivery:
            String(f.get("expectedDelivery") || "") || undefined,
          levelActivities: Object.fromEntries(
            [
              ...new Set([...state.config.levels, ...(asset?.levels ?? [])]),
            ].flatMap((l) =>
              f.getAll("levels").includes(l) && f.get(`activity-${l}`)
                ? [[l, String(f.get(`activity-${l}`))]]
                : [],
            ),
          ),
        },
      ],
      schedule: [],
    });
  }
  function scheduleForm(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void stage({
      assets: [],
      schedule: [
        {
          ...schedule,
          activityId: String(f.get("activityId")),
          name: String(f.get("name")),
          start: String(f.get("start") || "") || undefined,
          finish: String(f.get("finish") || "") || undefined,
          actualFinish: String(f.get("actualFinish") || "") || undefined,
          progress: f.get("progress") ? Number(f.get("progress")) : undefined,
        },
      ],
    });
  }
  const inspectedAsset = state.assets.find((row) => row.id === tagsAssetId);
  const inspectedDocumentSummary =
    inspectedAsset && documentRollup(inspectedAsset.id);
  const inspectedDocumentLevels = inspectedAsset
    ? inspectedAsset.levels.flatMap((level) => {
        const progress = documentIndex.forTag(inspectedAsset.id, level);
        return progress ? [progress] : [];
      })
    : [];
  const raciLevels = new Set(
    (state.checksheets?.sheets ?? [])
      .filter(
        (sheet) => sheet.assetId === inspectedAsset?.id && sheet.raciAssignment,
      )
      .map((sheet) => sheet.level),
  );
  const missingInspectedLevels =
    inspectedAsset?.levels.filter(
      (level) =>
        state.config.levels.includes(level) &&
        !raciLevels.has(level) &&
        !projectTasks.some(
          (task) =>
            task.cx?.kind === "tag" &&
            task.cx.assetId === inspectedAsset.id &&
            task.cx.level === level,
        ),
    ) ?? [];
  function clearPreview() {
    setPayload(null);
    setPreview(null);
    setPreviewVersion(null);
  }
  function openAsset(row: Asset | null) {
    clearPreview();
    setAsset(row);
    setSchedule(null);
  }
  function openSchedule(row: ScheduleActivity | null) {
    clearPreview();
    setSchedule(row);
    setAsset(null);
  }
  function addAsset(event: React.MouseEvent<HTMLButtonElement>) {
    assetTrigger.current = event.currentTarget;
    setNewAssetId(`asset-${crypto.randomUUID()}`);
    openAsset({
      id: "",
      name: "",
      equipmentType: "",
      location: "",
      levels: [],
    });
    setTagsAssetId(null);
  }
  function duplicateAsset(row: Asset, trigger: HTMLButtonElement) {
    assetTrigger.current = trigger;
    setNewAssetId(`asset-${crypto.randomUUID()}`);
    openAsset(duplicateAssetDraft(row));
    setTagsAssetId(null);
  }
  useEffect(() => {
    if (
      !admin &&
      !reports &&
      equipmentViewRequested &&
      hasModule(currentUser, "reports")
    ) {
      router.replace(
        `/reports?view=equipment&projectId=${encodeURIComponent(project.id)}`,
      );
    }
  }, [admin, reports, equipmentViewRequested, currentUser, project.id, router]);
  async function generateTags() {
    setBusy(true);
    try {
      const result = await mutate<{ created: number; remaining: number }>(
        `/api/projects/${project.id}/commissioning`,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "generate-tags",
            version: state.version,
            reason,
          }),
        },
      );
      setGenerateOpen(false);
      setReason("");
      toast.success(
        `${result.created} tag tasks created${result.remaining ? `; ${result.remaining} remaining — repeat to continue` : ""}`,
      );
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create tags");
    } finally {
      setBusy(false);
    }
  }
  const newAssetOpen = !!asset && !asset.id && canEdit;
  const assetEditor =
    asset && canEdit ? (
      <form
        key={asset.id}
        onSubmit={assetForm}
        onChange={() => {
          if (preview) {
            setPreview(null);
            setPayload(null);
          }
        }}
        className={
          asset.id
            ? "rounded-xl border bg-white p-4 sm:p-5 space-y-5"
            : "space-y-5"
        }
      >
        {asset.id && (
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3
                ref={editorHeading}
                tabIndex={-1}
                className="text-lg font-semibold focus:outline-none scroll-mt-52"
              >
                {asset.id ? `Edit ${asset.name}` : "Add an asset"}
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                Enter equipment details and tick the tags this asset needs.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => openAsset(null)}
            >
              Cancel
            </Button>
          </div>
        )}
        <fieldset disabled={busy} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              ["name", "Asset name"],
              ["id", "Internal ID"],
              ["equipmentType", "Equipment type"],
              ["location", "Location"],
            ].map(([key, label]) => (
              <label className="text-sm font-medium" key={key}>
                {label}
                <Input
                  className="mt-1 h-11"
                  name={key}
                  defaultValue={String(
                    key === "id"
                      ? asset.id || newAssetId
                      : (asset[key as keyof Asset] ?? ""),
                  )}
                  required={key !== "location"}
                  maxLength={key === "location" ? 250 : 150}
                  readOnly={key === "id"}
                  autoComplete="off"
                />
                {key === "id" && (
                  <span className="mt-1 block text-xs font-normal text-slate-600">
                    {asset.id
                      ? "Stable ID: existing links keep this reference."
                      : "Generated once for this new asset. Add your project reference under Client & Schedule references."}
                  </span>
                )}
              </label>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium">
              Project ID
              <Input className="mt-1 h-11" value={project.id} readOnly />
              <span className="mt-1 block text-xs font-normal text-slate-600">
                {project.name}. The asset will be saved in this project.
              </span>
            </label>
            <label className="text-sm font-medium">
              Phase{" "}
              <span className="font-normal text-slate-600">· optional</span>
              <Input
                name="phase"
                className="mt-1 h-11"
                maxLength={150}
                defaultValue={asset.phase ?? ""}
              />
              <span className="mt-1 block text-xs font-normal text-slate-600">
                Use the recorded project phase; this does not select
                commissioning tags.
              </span>
            </label>
          </div>
          <fieldset className="border-t pt-4">
            <legend className="text-sm font-semibold">Required tags</legend>
            <p className="mb-3 mt-1 text-sm text-slate-600">
              Select only the tags that apply. After saving, use Create missing
              tag activities to generate the separate task and test records.
            </p>
            {asset.id && (
              <p className="mb-3 text-xs text-slate-600">
                Tags already linked to tasks are retained to preserve their
                records.
              </p>
            )}
            <div className="grid gap-2 sm:grid-cols-2">
              {[...new Set([...state.config.levels, ...asset.levels])].map(
                (level) => (
                  <label
                    key={level}
                    className="flex min-h-11 items-center gap-3 rounded-md border border-slate-200 p-3 text-sm"
                  >
                    <input
                      name="levels"
                      value={level}
                      type="checkbox"
                      className="size-4 accent-blue-600"
                      defaultChecked={asset.levels.includes(level)}
                    />
                    <TagLevel
                      level={level}
                      presentation={state.config.phasePresentation}
                    />
                  </label>
                ),
              )}
            </div>
            {!state.config.levels.length && (
              <p className="text-sm text-amber-800">
                No tag levels are enabled for this project.{" "}
                {currentUser.role === "admin" ? (
                  <Link href="/admin" className="underline underline-offset-4">
                    Enable levels in Project setup.
                  </Link>
                ) : (
                  "Ask your administrator to enable levels in Project setup."
                )}
              </p>
            )}
          </fieldset>
          <details className="border-t pt-4 space-y-4">
            <summary className="min-h-11 cursor-pointer text-sm font-semibold">
              Client & Schedule references
            </summary>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium">
                Client asset ID{" "}
                <span className="font-normal text-slate-600">· optional</span>
                <Input
                  name="clientAssetId"
                  className="mt-1 h-11"
                  maxLength={150}
                  defaultValue={asset.clientAssetId ?? ""}
                  placeholder="No reference"
                />
              </label>
              <label className="text-sm font-medium">
                Schedule ID
                <Input
                  className="mt-1 h-11"
                  value={state.programmeId ?? ""}
                  readOnly
                  placeholder="No reference"
                />
                <Link
                  className="mt-1 inline-flex min-h-11 items-center text-xs font-normal text-blue-700 underline underline-offset-4"
                  href="/schedule"
                >
                  Manage the project’s schedule reference
                </Link>
              </label>
              <label className="text-sm font-medium sm:col-span-2">
                Schedule Activity ID{" "}
                <span className="font-normal text-slate-600">· optional</span>
                <FieldSelect
                  name="programmeActivityId"
                  className="mt-1 min-h-11"
                  defaultValue={asset.programmeActivityId ?? ""}
                  options={[
                    { value: "", label: "No reference" },
                    ...state.schedule.map((activity) => ({
                      value: activity.activityId,
                      label: `${activity.activityId} · ${activity.name}`,
                    })),
                  ]}
                />
                <span className="mt-1 block text-xs font-normal text-slate-600">
                  Primary schedule reference for this asset. Delivery and
                  individual tag links are configured separately below.
                </span>
              </label>
            </div>
          </details>
          <details className="border-t pt-4">
            <summary className="min-h-11 content-center cursor-pointer text-sm font-medium">
              Location, supply & equipment details · optional
            </summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {[
                ["floor", "Floor"],
                ["area", "Area"],
                ["discipline", "Discipline"],
                ["serialNumber", "Serial number"],
                ["owner", "Owner / responsible person"],
                ["vendor", "Vendor / equipment supplier"],
              ].map(([key, label]) => (
                <label className="text-sm" key={key}>
                  {label}
                  <Input
                    name={key}
                    className="mt-1 h-11"
                    defaultValue={String(asset[key as keyof Asset] ?? "")}
                    maxLength={150}
                  />
                </label>
              ))}
              <label className="text-sm">
                Parent asset · hierarchy
                <FieldSelect
                  name="parentAssetId"
                  className="min-h-11 mt-1"
                  defaultValue={asset.parentAssetId ?? ""}
                  options={[
                    { value: "", label: "No parent" },
                    ...state.assets
                      .filter((row) => row.id !== asset.id)
                      .map((row) => ({
                        value: row.id,
                        label: `${row.id} · ${row.name}`,
                      })),
                  ]}
                />
              </label>
              <label className="text-sm">
                Supply classification
                <FieldSelect
                  name="clientSupplied"
                  className="min-h-11 mt-1"
                  defaultValue={
                    asset.clientSupplied == null
                      ? ""
                      : String(asset.clientSupplied)
                  }
                  options={[
                    { value: "", label: "Not classified" },
                    { value: "true", label: "Client supplied" },
                    { value: "false", label: "Contractor supplied" },
                  ]}
                />
              </label>
            </div>
          </details>
          <details className="border-t pt-4">
            <summary className="min-h-11 content-center cursor-pointer text-sm font-medium">
              Delivery & schedule links · optional
            </summary>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="text-sm">
                Delivery Activity ID
                <FieldSelect
                  name="deliveryActivityId"
                  className="min-h-11 mt-1"
                  defaultValue={asset.deliveryActivityId ?? ""}
                  options={[
                    { value: "", label: "No link" },
                    ...state.schedule.map((activity) => ({
                      value: activity.activityId,
                      label: `${activity.activityId} · ${activity.name}`,
                    })),
                  ]}
                />
              </label>
              <label className="text-sm">
                Expected delivery
                <Input
                  name="expectedDelivery"
                  className="mt-1 h-11"
                  type="date"
                  defaultValue={asset.expectedDelivery}
                />
              </label>
              {[...new Set([...state.config.levels, ...asset.levels])].map(
                (level) => (
                  <label className="text-sm" key={level}>
                    {level} schedule activity
                    <FieldSelect
                      name={`activity-${level}`}
                      className="min-h-11 mt-1"
                      defaultValue={asset.levelActivities?.[level] ?? ""}
                      options={[
                        { value: "", label: "Unlinked" },
                        ...state.schedule.map((activity) => ({
                          value: activity.activityId,
                          label: `${activity.activityId} · ${activity.name}`,
                        })),
                      ]}
                    />
                  </label>
                ),
              )}
            </div>
            <p className="mt-3 text-xs text-slate-600">
              Expected delivery does not change the schedule. Level links are
              used when creating missing tags; existing task links are edited in
              Tasks.
            </p>
          </details>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button className="h-11" disabled={busy || !isOnline}>
              {busy ? "Preparing preview…" : "Review asset & tags"}
              <ArrowRight className="size-4" />
            </Button>
            <Button
              type="button"
              className="h-11"
              variant="ghost"
              onClick={() => openAsset(null)}
            >
              Cancel
            </Button>
          </div>
        </fieldset>
      </form>
    ) : null;
  const previewPanel = preview ? (
    <section className="rounded-xl border border-blue-200 bg-blue-50 p-5 space-y-3">
      <h3
        ref={previewHeading}
        tabIndex={-1}
        className="font-semibold focus:outline-none scroll-mt-52"
      >
        Review changes before saving
      </h3>
      <p className="text-sm">
        {preview.assets} assets · {preview.schedule} schedule activities after
        import · {preview.changes.length} changes
      </p>
      <p className="text-sm">
        Schedule ID after this change: {preview.programmeId || "No reference"}
      </p>
      {preview.errors.map((e, i) => (
        <p className="text-sm text-red-700" key={i}>
          {e}
        </p>
      ))}
      <ul className="text-sm max-h-48 overflow-auto space-y-2 break-words">
        {preview.changes.slice(0, 100).map((c, i) => (
          <li key={i}>{c}</li>
        ))}
      </ul>
      {preview.changes.length > 100 && (
        <p className="text-xs">First 100 changes shown.</p>
      )}
      {stale && (
        <p className="text-sm text-amber-800">
          The register changed. Preview again before saving.
        </p>
      )}
      <RevisionReason value={reason} onChange={setReason} />
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button
          className="h-11"
          disabled={
            busy ||
            !isOnline ||
            !!preview.errors.length ||
            stale ||
            !preview.changes.length ||
            reason.trim().length < 10
          }
          onClick={commit}
        >
          Save {preview.changes.length} changes
        </Button>
        <Button
          variant="outline"
          onClick={() => {
            setPayload(null);
            setPreview(null);
          }}
        >
          Discard preview
        </Button>
      </div>
    </section>
  ) : null;
  return (
    <fieldset disabled={busy} className="min-w-0 space-y-5">
      {!admin &&
        !reports &&
        linkedAssetId &&
        !state.assets.some((row) => row.id === linkedAssetId) && (
          <p role="alert" className="text-sm text-red-700">
            This asset is no longer available in this project. Choose an asset
            from the register.
          </p>
        )}
      {(admin || reports) && (
        <div>
          <h2 className="text-xl font-semibold">{project.name}</h2>
          <p className="text-sm text-slate-600 mt-1">
            {state.assets.length} assets ·{" "}
            {state.sourceProgrammeSummary?.activities ?? state.schedule.length}{" "}
            schedule activities · Revision {state.version}
          </p>
        </div>
      )}
      {adminSection === "tags" && (
        <form
          key={state.version}
          onSubmit={configure}
          className="rounded-xl border bg-white p-5 space-y-4"
        >
          <h3 className="font-semibold">Commissioning setup</h3>
          <p className="text-sm text-slate-600">
            Configure project details and the phases used by this schedule.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="text-sm">
              Project type
              <Input
                name="projectType"
                maxLength={100}
                defaultValue={state.config.projectType ?? ""}
                placeholder="e.g. Data centre"
              />
            </label>
            <label className="text-sm">
              Project location
              <Input
                name="projectLocation"
                maxLength={250}
                defaultValue={state.config.location ?? ""}
                placeholder="Site / city"
              />
            </label>
            <label className="text-sm">
              Capacity (MW)
              <Input
                name="capacityMw"
                type="number"
                min="0.001"
                max="1000000"
                step="any"
                defaultValue={state.config.capacityMw ?? ""}
                placeholder="Optional"
              />
            </label>
          </div>
          <fieldset id="commissioning-levels" className="scroll-mt-24">
            <legend className="text-sm mb-2">
              Commissioning levels used by this project
            </legend>
            <div className="flex flex-wrap gap-5">
              {LEVELS.map((l) => (
                <label
                  key={l}
                  className="flex min-h-11 min-w-11 items-center gap-2 text-sm"
                >
                  <input
                    name="levels"
                    type="checkbox"
                    value={l}
                    defaultChecked={state.config.levels.includes(l)}
                  />
                  {l}
                </label>
              ))}
            </div>
          </fieldset>
          <details className="border-t pt-4">
            <summary className="min-h-11 content-center cursor-pointer text-sm font-medium">
              Phase display names & colours
            </summary>
            <fieldset className="mt-4">
              <legend className="sr-only">Phase names and colours</legend>
              <p className="text-xs text-slate-600 my-2">
                Use L1-RT for the factory red tag and L1-OT for the integrator
                orange tag when the project requires separate sign-offs.
              </p>
              <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {LEVELS.map((level) => (
                  <div className="flex items-center gap-3" key={level}>
                    <label
                      htmlFor={`phase-label-${level}`}
                      className="text-sm w-10 shrink-0"
                    >
                      {level}
                    </label>
                    <Input
                      id={`phase-label-${level}`}
                      name={`label-${level}`}
                      maxLength={80}
                      required
                      defaultValue={
                        state.config.phasePresentation?.[level]?.label ?? level
                      }
                      aria-label={`${level} display label`}
                    />
                    <input
                      type="color"
                      name={`color-${level}`}
                      aria-label={`${level} colour`}
                      defaultValue={
                        state.config.phasePresentation?.[level]?.color ??
                        "#2563eb"
                      }
                      className="h-11 w-12 shrink-0 cursor-pointer rounded border border-slate-200 bg-white p-1"
                    />
                  </div>
                ))}
              </div>
            </fieldset>
          </details>
          <DocumentRequirementsEditor
            initial={state.config.documentRequirements}
            defaultLevel={state.config.levels[0] ?? "L1"}
            phases={assetFieldOptions(state.assets, "phase").map(
              (option) => option.label,
            )}
            disabled={busy || !isOnline}
          />
          <fieldset>
            <legend className="text-sm mb-2">Available issue priorities</legend>
            <div className="flex flex-wrap gap-5">
              {PRIORITIES.map((p) => (
                <label
                  key={p}
                  className="flex min-h-11 min-w-11 items-center gap-2 text-sm"
                >
                  <input
                    name="priorities"
                    type="checkbox"
                    value={p}
                    defaultChecked={state.config.priorities.includes(p)}
                  />
                  {p}
                </label>
              ))}
            </div>
          </fieldset>
          <p className="text-xs text-slate-600">
            Disabled levels disappear from the dashboard. Existing task records
            and history remain available. L2, L2A and L2B are independent
            requirements.
          </p>
          <RevisionReason value={reason} onChange={setReason} />
          <Button disabled={busy || !isOnline || reason.trim().length < 10}>
            Save project setup
          </Button>
        </form>
      )}
      {inlineEquipmentStatus && (
        <ScopedEquipmentStatus
          project={project}
          tasks={projectTasks}
          onOpenAsset={setTagsAssetId}
        />
      )}
      {!admin &&
        !reports &&
        !inlineEquipmentStatus &&
        (state.assets.length > 0 || !asset) && (
          <AssetRegister
            project={project}
            documentIndex={documentIndex}
            documentRollup={documentRollup}
            onAdd={addAsset}
            onEdit={openAsset}
            onInspect={setTagsAssetId}
            onImport={openTransfer}
            onDuplicate={duplicateAsset}
          />
        )}
      {!admin && !reports && (
        <Button variant="link" asChild className="min-h-11 px-0">
          <Link href="/checksheets">Checksheets and works to go</Link>
        </Button>
      )}
      {inspectedAsset && !admin && !reports && (
        <section
          className="rounded-xl border bg-white p-4 sm:p-5 space-y-4"
          aria-label="Asset tags and test sheets"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3
                ref={tagsHeading}
                tabIndex={-1}
                className="font-semibold focus:outline-none scroll-mt-52"
              >
                {inspectedAsset.name} · Tags & test sheets
              </h3>
              <p className="text-sm text-slate-600 mt-1">
                {[inspectedAsset.equipmentType, inspectedAsset.location]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => setTagsAssetId(null)}
            >
              Close
            </Button>
          </div>
          {inspectedDocumentSummary?.counts && (
            <AssetDocumentProgress
              key={`documents-${inspectedAsset.id}`}
              projectId={project.id}
              version={state.version}
              assetId={inspectedAsset.id}
              assetName={inspectedAsset.name}
              totals={inspectedDocumentSummary.counts}
              levels={inspectedDocumentLevels}
              descendants={inspectedDocumentSummary.descendants}
              showReport={hasModule(currentUser, "reports")}
            />
          )}
          <AssetRaciPanel
            key={inspectedAsset.id}
            project={project}
            asset={inspectedAsset}
          />
          <ul className="divide-y divide-slate-200">
            {inspectedAsset.levels.map((level) => {
              const task = projectTasks.find(
                (item) =>
                  item.cx?.kind === "tag" &&
                  item.cx.assetId === inspectedAsset.id &&
                  item.cx.level === level,
              );
              if (raciLevels.has(level) && !task) return null;
              const enabled = state.config.levels.includes(level);
              return (
                <li
                  className="py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                  key={level}
                >
                  <div>
                    <p className="text-sm font-semibold">
                      <TagLevel
                        level={level}
                        presentation={state.config.phasePresentation}
                      />
                      {!enabled && (
                        <span className="ml-2 font-normal text-slate-600">
                          Not active in project
                        </span>
                      )}
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      {task
                        ? `Task ${statusLabels[task.status]} · Test: ${task.cx?.result ?? "untested"}`
                        : "Tag task not created yet"}
                    </p>
                    {task && (
                      <p className="mt-1 text-xs text-slate-600">
                        Task review:{" "}
                        {task.cx?.tagReview
                          ? tagReviewLabels[task.cx.tagReview]
                          : "Not recorded"}{" "}
                        ·{" "}
                        {
                          attachments.filter((file) => file.taskId === task.id)
                            .length
                        }{" "}
                        supporting files
                      </p>
                    )}
                  </div>
                  {task && (
                    <Button
                      variant="outline"
                      className="h-11 self-start shrink-0"
                      asChild
                    >
                      <Link href={`/tasks/${task.id}#test-sheet`}>
                        <FileText className="size-4" />
                        Open test sheet
                      </Link>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
          {!inspectedAsset.levels.length && (
            <p className="text-sm text-slate-600">
              No required tags configured for this asset.
            </p>
          )}
          {canEdit && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                className="h-11"
                onClick={() => openAsset(inspectedAsset)}
              >
                Edit asset & required tags
              </Button>
              {missingInspectedLevels.length > 0 && (
                <Button
                  variant="outline"
                  className="h-11"
                  disabled={!isOnline || busy}
                  onClick={(event) =>
                    setInspectedTagWork({
                      assetId: inspectedAsset.id,
                      levels: missingInspectedLevels,
                      returnFocus: event.currentTarget,
                    })
                  }
                >
                  Create missing tag tasks
                </Button>
              )}
            </div>
          )}
          <AssetBimProgress
            key={"bim-" + inspectedAsset.id}
            project={project}
            asset={inspectedAsset}
          />
          <details className="border-t pt-3">
            <summary className="min-h-11 content-center cursor-pointer text-sm font-medium">
              Equipment details & linked tasks
            </summary>
            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              {[
                ["Internal ID", inspectedAsset.id],
                ["Client asset ID", inspectedAsset.clientAssetId],
                ["Schedule ID", state.programmeId],
                ["Schedule Activity ID", inspectedAsset.programmeActivityId],
                ["Equipment", inspectedAsset.equipmentType],
                ["Location", inspectedAsset.location],
                ["Phase", inspectedAsset.phase],
                ["Floor", inspectedAsset.floor],
                ["Area", inspectedAsset.area],
                ["Discipline", inspectedAsset.discipline],
                ["Parent asset", inspectedAsset.parentAssetId],
                ["Serial number", inspectedAsset.serialNumber],
                ["Owner", inspectedAsset.owner],
                ["Vendor / equipment supplier", inspectedAsset.vendor],
                ["Delivery Activity ID", inspectedAsset.deliveryActivityId],
                [
                  "Supply",
                  inspectedAsset.clientSupplied == null
                    ? "Not classified"
                    : inspectedAsset.clientSupplied
                      ? "Client supplied"
                      : "Contractor supplied",
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-slate-600">{label}</dt>
                  <dd className="mt-1 break-words">
                    {value ||
                      ([
                        "Client asset ID",
                        "Schedule ID",
                        "Schedule Activity ID",
                      ].includes(label ?? "")
                        ? "No reference"
                        : "Not recorded")}
                  </dd>
                </div>
              ))}
            </dl>
            <ul className="mt-4 space-y-2">
              {projectTasks
                .filter((task) => task.cx?.assetId === inspectedAsset.id)
                .map((task) => (
                  <li key={task.id}>
                    <Link
                      className="text-sm text-blue-700 underline underline-offset-4"
                      href={`/tasks/${task.id}`}
                    >
                      {task.title} · {statusLabels[task.status]}
                    </Link>
                  </li>
                ))}
            </ul>
          </details>
        </section>
      )}
      {inspectedTagWork && (
        <TagWorkDialog
          project={project}
          assetIds={[inspectedTagWork.assetId]}
          fixedAssignments={[
            {
              assetId: inspectedTagWork.assetId,
              levels: inspectedTagWork.levels,
            },
          ]}
          returnFocus={inspectedTagWork.returnFocus}
          returnFocusFallback={tagsHeading}
          onClose={() => setInspectedTagWork(null)}
        />
      )}
      {canEdit &&
        !admin &&
        !reports &&
        !!(
          state.assets.length ||
          state.schedule.length ||
          state.revisions.length
        ) && (
          <details
            className="border-t border-slate-200 pt-4"
            onToggle={(event) => setHistoryOpen(event.currentTarget.open)}
          >
            <summary className="min-h-11 content-center cursor-pointer font-medium">
              Project history
            </summary>
            <div className="mt-4">
              {historyOpen && (
                <ProjectAudit
                  projectId={project.id}
                  refreshKey={state.version}
                />
              )}
            </div>
          </details>
        )}
      {canEdit && !reports && !admin && (
        <details
          id="import-register"
          open={transferOpen}
          onToggle={(event) => setTransferOpen(event.currentTarget.open)}
          className="rounded-xl border bg-white p-4 sm:p-5"
        >
          <summary
            ref={transferHeading}
            className="min-h-11 cursor-pointer content-center scroll-mt-52 font-medium"
          >
            Import / export assets
          </summary>
          {transferOpen && (
            <div className="mt-3">
              <AssetTransferControls
                key={project.id}
                projectId={project.id}
                state={state}
                onAssetImported={setTagsAssetId}
              />
            </div>
          )}
        </details>
      )}
      {canEdit &&
        !reports &&
        !admin &&
        state.assets.some((row) =>
          row.levels.some(
            (level) =>
              state.config.levels.includes(level) &&
              !projectTasks.some(
                (task) =>
                  task.cx?.kind === "tag" &&
                  task.cx.assetId === row.id &&
                  task.cx.level === level,
              ),
          ),
        ) && (
          <details
            ref={generateDetails}
            open={generateOpen}
            onToggle={(event) => setGenerateOpen(event.currentTarget.open)}
            className="rounded-xl border bg-white p-4 sm:p-5"
          >
            <summary className="min-h-11 content-center cursor-pointer font-medium">
              Create missing tag tasks
            </summary>
            <div className="mt-4 space-y-4">
              <p className="text-sm text-slate-600">
                Create one unassigned task and test record for every required
                tag still missing across this project. Existing tags are
                preserved. Assign the new tasks in Tasks.
              </p>
              <RevisionReason value={reason} onChange={setReason} />
              <Button
                className="h-11"
                disabled={busy || !isOnline || reason.trim().length < 10}
                onClick={() => void generateTags()}
              >
                {busy ? "Creating…" : "Create missing tags for project"}
              </Button>
            </div>
          </details>
        )}
      {canEdit && !reports && !admin && !!state.schedule.length && (
        <details className="rounded-xl border bg-white p-4 sm:p-5">
          <summary className="min-h-11 content-center cursor-pointer font-medium">
            Schedule register · advanced
          </summary>
          <div className="mt-4 space-y-4">
            <p className="text-sm text-slate-600">
              Use Schedule for dates, dependencies and the Gantt. This editor
              keeps direct register revisions available.
            </p>
            <Link
              href="/schedule"
              className="text-sm text-blue-700 underline underline-offset-4"
            >
              Open Schedule
            </Link>
            <div className="flex flex-wrap items-end gap-3">
              <Button
                variant="outline"
                onClick={() => openSchedule({ activityId: "", name: "" })}
              >
                Add schedule activity
              </Button>
              <label className="text-sm">
                Edit schedule activity
                <FieldSelect
                  className="mt-1"
                  value={schedule?.activityId ?? ""}
                  onValueChange={(selectedValue) => {
                    openSchedule(
                      state.schedule.find(
                        (activity) => activity.activityId === selectedValue,
                      ) ?? null,
                    );
                  }}
                  options={[
                    { value: "", label: "Select Activity ID" },
                    ...state.schedule.map((activity) => ({
                      value: activity.activityId,
                      label: `${activity.activityId} · ${activity.name}`,
                    })),
                  ]}
                />
              </label>
            </div>
          </div>
        </details>
      )}
      {asset?.id ? assetEditor : null}
      <Dialog
        open={newAssetOpen}
        onOpenChange={(open) => {
          if (!open && !busy) openAsset(null);
        }}
      >
        <DialogContent
          className="!max-w-3xl max-h-[calc(100dvh-2rem)] overflow-y-auto p-4 sm:p-6 [&>button:last-child]:size-11 [&>button:last-child]:top-2 [&>button:last-child]:right-2"
          onInteractOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault();
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (tagsAssetId) {
              tagsHeading.current?.scrollIntoView({ block: "start" });
              tagsHeading.current?.focus({ preventScroll: true });
            } else assetTrigger.current?.focus();
          }}
        >
          <DialogHeader className="pr-10 text-left">
            <DialogTitle>Add asset & tags</DialogTitle>
            <DialogDescription>
              Enter the asset details and choose its required tags. Review the
              changes before saving to this project.
            </DialogDescription>
          </DialogHeader>
          {assetEditor}
          {previewPanel}
        </DialogContent>
      </Dialog>
      {schedule && canEdit && (
        <form
          key={schedule.activityId}
          onSubmit={scheduleForm}
          onChange={() => {
            if (preview) {
              setPreview(null);
              setPayload(null);
            }
          }}
          className="rounded-xl border bg-white p-5 space-y-3"
        >
          <h3 className="font-semibold">
            {schedule.activityId
              ? "Revise schedule activity"
              : "New schedule activity"}
          </h3>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              "activityId",
              "name",
              "start",
              "finish",
              "actualFinish",
              "progress",
            ].map((k) => (
              <label key={k} className="text-sm">
                {
                  {
                    activityId: "Schedule Activity ID",
                    name: "Activity name",
                    start: "Forecast start",
                    finish: "Forecast finish",
                    actualFinish: "Actual finish",
                    progress: "Schedule progress (%)",
                  }[k]
                }
                <Input
                  name={k}
                  type={
                    k === "progress"
                      ? "number"
                      : k.toLowerCase().includes("finish") || k === "start"
                        ? "date"
                        : "text"
                  }
                  min={k === "progress" ? 0 : undefined}
                  max={k === "progress" ? 100 : undefined}
                  defaultValue={String(
                    schedule[k as keyof ScheduleActivity] ?? "",
                  )}
                  readOnly={k === "activityId" && !!schedule.activityId}
                  required={["activityId", "name"].includes(k)}
                />
              </label>
            ))}
          </div>
          <p className="text-xs text-slate-600">
            Baseline finish:{" "}
            {schedule.baselineFinish ?? "Set from the first forecast"}. Actual
            finish is a schedule record; tag approval remains a separate
            activity.
          </p>
          <div className="flex gap-2">
            <Button disabled={busy || !isOnline}>Review schedule change</Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => openSchedule(null)}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}
      {!newAssetOpen && previewPanel}
      {!admin && reports && (
        <details
          open={reports || reportsOpen}
          onToggle={(event) => setReportsOpen(event.currentTarget.open)}
          className="border-t border-slate-200 pt-4"
        >
          <summary className="min-h-11 content-center cursor-pointer font-medium">
            Commissioning reports
          </summary>
          {(reports || reportsOpen) && (
            <section className="mt-4 space-y-4">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["tags", "Tag status"],
                    ["equipment", "Tagging status"],
                    ["trend", "Tag trend"],
                    ["schedule", "Schedule"],
                    ["tasks", "Activities & issues"],
                    ["handover", "O&M & handover"],
                    ["conformance", "Conformance"],
                  ] as const
                )
                  .filter(
                    ([id]) =>
                      currentUser.role !== "worker" ||
                      ["tasks", "schedule"].includes(id),
                  )
                  .map(([id, title]) => (
                    <Button
                      key={id}
                      variant={view === id ? "default" : "outline"}
                      onClick={() => setView(id)}
                    >
                      {title}
                    </Button>
                  ))}
              </div>
              {view === "equipment" && currentUser.role !== "worker" && (
                <EquipmentStatusMatrix
                  project={project}
                  assets={state.assets.slice(0, 50)}
                  tasks={projectTasks}
                  onOpenAsset={(id) =>
                    router.push(
                      `/commissioning?projectId=${encodeURIComponent(project.id)}&asset=${encodeURIComponent(id)}`,
                    )
                  }
                />
              )}
              {view === "equipment" && state.assets.length > 50 && (
                <p className="text-sm text-slate-600">
                  Equipment status preview: first 50 of {state.assets.length}{" "}
                  assets. Open an asset from the register to inspect its
                  records.
                </p>
              )}
              <CommissioningReport
                key={`${project.id}-${view}`}
                project={project}
                request={{
                  view:
                    currentUser.role === "worker" && view === "tags"
                      ? "tasks"
                      : view,
                  title: "Commissioning report",
                }}
              />
            </section>
          )}
        </details>
      )}
      {canEdit && adminSection === "history" && (
        <details
          open={inventoryOpen}
          onToggle={(event) => setInventoryOpen(event.currentTarget.open)}
          className="rounded-xl border bg-white p-4 sm:p-5"
        >
          <summary className="min-h-11 cursor-pointer content-center font-semibold">
            Import inventory
          </summary>
          {inventoryOpen && (
            <div className="mt-3">
              <AssetTransferControls
                key={project.id}
                projectId={project.id}
                state={state}
                inventoryOnly
              />
            </div>
          )}
        </details>
      )}
      {canEdit && adminSection === "history" && (
        <details className="rounded-xl border bg-white p-5">
          <summary className="min-h-11 content-center font-semibold cursor-pointer">
            Revision history ({state.revisions.length})
          </summary>
          <div className="mt-4 space-y-4">
            {[...state.revisions].reverse().map((r, i) => (
              <div key={i} className="border-t pt-3 text-sm">
                <p className="font-medium">
                  {r.actor} · {new Date(r.at).toLocaleString("en-GB")}
                </p>
                <p className="mt-1">{r.reason}</p>
                <details className="text-xs text-slate-600 mt-2">
                  <summary className="min-h-11 cursor-pointer content-center">
                    {r.changes.length} changes
                  </summary>
                  <ul className="mt-2 max-h-48 overflow-auto">
                    {r.changes.map((c, j) => (
                      <li key={j}>{c}</li>
                    ))}
                  </ul>
                </details>
              </div>
            ))}
          </div>
        </details>
      )}
    </fieldset>
  );
}

/** Keep the existing commissioning status view available without granting Reports. */
function ScopedEquipmentStatus({
  project,
  tasks,
  onOpenAsset,
}: {
  project: Project;
  tasks: Task[];
  onOpenAsset: (id: string) => void;
}) {
  const state = commissioning(project);
  const params = useSearchParams();
  const [query, setQuery] = useState(""),
    [area, setArea] = useState("all"),
    [phase, setPhase] = useState("all"),
    [supply, setSupply] = useState("all"),
    [page, setPage] = useState(0);
  const linkedFilters = {
    query: params.get("query"),
    equipmentType: params.get("equipmentType"),
    location: params.get("location"),
    phase: params.get("phase"),
  };
  const assets = filterAssetRegister(state.assets, {
    query,
    area,
    phase,
    supply,
    programmeId: state.programmeId,
  }).filter((asset) => matchesCopilotAssetFilters(asset, linkedFilters));
  const currentPage = Math.min(
    page,
    Math.max(0, Math.ceil(assets.length / 50) - 1),
  );
  return (
    <section
      aria-label="Equipment status"
      className="min-w-0 space-y-4 rounded-xl border bg-white p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Equipment status</h2>
        <Button variant="outline" asChild>
          <Link
            href={`/commissioning?projectId=${encodeURIComponent(project.id)}`}
          >
            Return to register
          </Link>
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <label className="text-sm">
          Search equipment
          <Input
            className="mt-1"
            value={query}
            placeholder="Name or reference"
            onChange={(event) => {
              setQuery(event.target.value);
              setPage(0);
            }}
          />
        </label>
        {(["area", "phase"] as const).map((field) => (
          <label className="text-sm" key={field}>
            {field === "area" ? "Area" : "Phase"}
            <FieldSelect
              className="mt-1"
              value={field === "area" ? area : phase}
              onValueChange={(selectedValue) => {
                (field === "area" ? setArea : setPhase)(selectedValue);
                setPage(0);
              }}
              options={[
                {
                  value: "all",
                  label: `All ${field === "area" ? "areas" : "phases"}`,
                },
                { value: "missing", label: "Not recorded" },
                ...assetFieldOptions(state.assets, field).map((option) => ({
                  value: option.value,
                  label: option.label,
                })),
              ]}
            />
          </label>
        ))}
        <label className="text-sm">
          Supply
          <FieldSelect
            className="mt-1"
            value={supply}
            onValueChange={(selectedValue) => {
              setSupply(selectedValue);
              setPage(0);
            }}
            options={[
              { value: "all", label: "All supply" },
              { value: "true", label: "Client supplied" },
              { value: "false", label: "Contractor supplied" },
              { value: "unknown", label: "Not classified" },
            ]}
          />
        </label>
      </div>
      <p className="text-sm tabular-nums text-slate-600" aria-live="polite">
        {assets.length ? currentPage * 50 + 1 : 0}–
        {Math.min((currentPage + 1) * 50, assets.length)} of {assets.length}{" "}
        matching assets
      </p>
      <EquipmentStatusMatrix
        project={project}
        assets={assets.slice(currentPage * 50, (currentPage + 1) * 50)}
        tasks={tasks}
        onOpenAsset={onOpenAsset}
      />
      {assets.length > 50 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm text-slate-600">
            Page {currentPage + 1} of {Math.ceil(assets.length / 50)}
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              disabled={currentPage === 0}
              onClick={() => setPage(currentPage - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={(currentPage + 1) * 50 >= assets.length}
              onClick={() => setPage(currentPage + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
