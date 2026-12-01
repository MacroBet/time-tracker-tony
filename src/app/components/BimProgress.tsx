"use client";
import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, ChevronLeft } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { commissioning, hasModule, type Asset } from "@/lib/commissioning";
import { type Project } from "@/lib/domain";
import {
  BIM_STATUSES,
  bimStatusLabels,
  bimSnapshotSchema,
  summarizeBim,
  type BimGroup,
  type BimEdit,
  type BimAttribute,
} from "@/lib/bim-progress";
import { Input } from "./ui/input";
import { Button } from "./ui/button";

const selectClass =
  "block h-10 w-full rounded-md border border-slate-300 bg-white px-2 text-sm focus-visible:outline-blue-700";
const percent = (approved: number, total: number) =>
  total
    ? new Intl.NumberFormat("en", {
        style: "percent",
        maximumFractionDigits: 1,
      }).format(approved / total)
    : "—";
const number = (n: number) => n.toLocaleString("en");
const url = (project: Project) =>
  "/commissioning?projectId=" + encodeURIComponent(project.id);

function useBimSave(project: Project) {
  const { mutate, isOnline, currentUser } = useApp();
  const [saving, setSaving] = useState(false),
    [error, setError] = useState("");
  async function save(data: BimEdit, version: number) {
    setSaving(true);
    setError("");
    try {
      await mutate(
        "/api/projects/" + encodeURIComponent(project.id) + "/commissioning",
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "bim",
            data,
            version,
            reason:
              data.kind === "snapshot"
                ? "Replace the BIM group report with the reviewed workbook"
                : "Record the BIM attribute on its selected equipment",
          }),
        },
      );
      return true;
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "The update could not be saved.",
      );
      return false;
    } finally {
      setSaving(false);
    }
  }
  return {
    save,
    saving,
    error,
    setError,
    canEdit:
      hasModule(currentUser, "commissioning") && currentUser.role !== "worker",
    isOnline,
  };
}

export function BimOverview({ project }: { project: Project }) {
  const { currentUser } = useApp();
  const state = commissioning(project).bimProgress;
  if (
    !state ||
    !hasModule(currentUser, "commissioning") ||
    (!state.snapshot && !state.attributes.length)
  )
    return null;
  const report = state.snapshot,
    total = report && summarizeBim(report.rows);
  return (
    <section
      aria-label="BIM attribute progress"
      className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 rounded-xl border bg-white px-4 py-3 text-sm"
    >
      <Link
        className="inline-flex items-center gap-1 font-semibold text-blue-800 hover:underline"
        href={url(project) + "&view=bim"}
      >
        BIM attribute progress <ArrowUpRight size={15} />
      </Link>
      {total && (
        <Link
          href={url(project) + "&view=bim"}
          className="tabular-nums text-blue-800 hover:underline"
        >
          Group report · <strong>{percent(total.approved, total.total)}</strong>{" "}
          approved · {report?.asOf}
        </Link>
      )}
      {!!state.attributes.length && (
        <Link
          className="text-blue-800 hover:underline"
          href={url(project) + "&view=bim#asset-attributes"}
        >
          {number(state.attributes.length)} asset attributes
        </Link>
      )}
    </section>
  );
}

function GroupTable({ rows }: { rows: BimGroup[] }) {
  const [type, setType] = useState(""),
    [group, setGroup] = useState(""),
    [search, setSearch] = useState(""),
    [page, setPage] = useState(0);
  const filtered = rows.filter(
    (r) =>
      (!type || r.type === type) &&
      (!group || r.group === group) &&
      r.classification.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const totals = summarizeBim(filtered);
  const last = Math.max(0, Math.ceil(filtered.length / 50) - 1),
    current = Math.min(page, last);
  const summaryCells = (r: BimGroup | ReturnType<typeof summarizeBim>) => {
    const unclassified = r.total - BIM_STATUSES.reduce((s, k) => s + r[k], 0);
    return (
      <>
        <td>{number(r.total)}</td>
        {BIM_STATUSES.map((k) => (
          <td key={k}>{number(r[k])}</td>
        ))}
        <td>{number(unclassified)}</td>
        <td className="font-semibold">{percent(r.approved, r.total)}</td>
      </>
    );
  };
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-3 text-sm">
        <label>
          Attribute type
          <select
            className={selectClass}
            aria-label="Attribute type"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All types</option>
            <option>Core</option>
            <option>Non-core</option>
          </select>
        </label>
        <label>
          Group
          <select
            className={selectClass}
            aria-label="Group"
            value={group}
            onChange={(e) => {
              setGroup(e.target.value);
              setPage(0);
            }}
          >
            <option value="">All groups</option>
            {[...new Set(rows.map((r) => r.group))].sort().map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <label className="min-w-36">
          Classification
          <Input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
            placeholder="Search classification"
          />
        </label>
      </div>
      <div
        className="overflow-x-auto"
        role="region"
        aria-label="BIM group records"
        tabIndex={0}
      >
        <table className="w-full border-collapse text-right text-sm tabular-nums [&_td]:px-2 [&_td]:py-2 [&_th]:px-2 [&_th]:py-2">
          <thead className="border-y bg-slate-50 text-xs font-medium text-slate-600">
            <tr>
              <th scope="col" className="text-left">
                Classification / group
              </th>
              <th scope="col">Total</th>
              {BIM_STATUSES.map((k) => (
                <th key={k} scope="col">
                  {bimStatusLabels[k]}
                </th>
              ))}
              <th scope="col">Unclassified</th>
              <th scope="col">% approved</th>
            </tr>
          </thead>
          <tbody>
            {!!filtered.length && (
              <tr className="border-b bg-slate-50 font-semibold">
                <th scope="row" className="text-left">
                  Filtered total
                </th>
                {summaryCells(totals)}
              </tr>
            )}
            {filtered.slice(current * 50, current * 50 + 50).map((r) => (
              <tr
                key={JSON.stringify([r.type, r.group, r.classification])}
                className="border-b"
              >
                <th scope="row" className="min-w-40 text-left font-medium">
                  {r.classification}
                  <span className="block text-xs font-normal text-slate-600">
                    {r.group} · {r.type}
                  </span>
                </th>
                {summaryCells(r)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!filtered.length && (
        <p className="text-sm text-slate-600">No matching classifications.</p>
      )}
      {!!totals.unclassified && (
        <p className="text-sm text-amber-900">
          {number(totals.unclassified)} attributes have no status in the source
          report.
        </p>
      )}
      {last > 0 && (
        <div className="flex items-center justify-end gap-3 text-sm">
          <Button
            variant="outline"
            disabled={!current}
            onClick={() => setPage(current - 1)}
          >
            Previous
          </Button>
          Page {current + 1} of {last + 1}
          <Button
            variant="outline"
            disabled={current >= last}
            onClick={() => setPage(current + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}

export function BimWorkspace({ project }: { project: Project }) {
  const st = commissioning(project),
    { snapshot, attributes } = st.bimProgress ?? { attributes: [] };
  const { save, canEdit, isOnline, saving, error, setError } =
    useBimSave(project);
  const [reading, setReading] = useState(false),
    [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<{
      rows: BimGroup[];
      source: string;
      version: number;
    } | null>(null),
    [asOf, setAsOf] = useState("");
  const [filter, setFilter] = useState(""),
    [limit, setLimit] = useState(50);
  const assets = new Map(st.assets.map((a) => [a.id, a]));
  const matched = attributes.filter((a) =>
    [
      assets.get(a.assetId)?.name,
      a.assetId,
      a.name,
      a.group,
      a.classification,
      bimStatusLabels[a.status],
    ]
      .join(" ")
      .toLowerCase()
      .includes(filter.trim().toLowerCase()),
  );
  return (
    <div className="min-w-0 space-y-4">
      <Link
        className="inline-flex items-center gap-1 text-sm text-blue-800 hover:underline"
        href={url(project)}
      >
        <ChevronLeft size={16} /> Asset register
      </Link>
      <section className="min-w-0 space-y-3 rounded-xl border bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-semibold">BIM attribute progress</h2>
          {canEdit && !editing && (
            <Button
              variant="outline"
              disabled={!isOnline}
              onClick={() => {
                setEditing(true);
                setError("");
              }}
            >
              Import BIM report
            </Button>
          )}
        </div>
        {snapshot && (
          <p className="break-words text-sm text-slate-600">
            Group report · {snapshot.asOf} · {snapshot.source}
          </p>
        )}
        {!snapshot && !editing && (
          <p className="text-sm text-slate-600">
            No BIM group report has been recorded for this project.
          </p>
        )}
        {snapshot && !editing && <GroupTable rows={snapshot.rows} />}
        {editing && (
          <div className="space-y-3">
            <p className="max-w-prose text-sm text-slate-600">
              Import the attribute totals by type, group and classification.
              Saving replaces the previous group report. Individual asset
              attributes stay separate.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm">
                Progress workbook
                <Input
                  aria-label="BIM progress workbook"
                  type="file"
                  accept=".xlsx"
                  disabled={reading || saving}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    setDraft(null);
                    setAsOf("");
                    setError("");
                    if (!file) return;
                    setReading(true);
                    try {
                      if (file.size > 8 * 1024 * 1024)
                        throw Error("Maximum workbook size is 8 MB.");
                      const { parseBimWorkbook } =
                        await import("@/lib/bim-xlsx");
                      const rows = parseBimWorkbook(
                        new Uint8Array(await file.arrayBuffer()),
                      );
                      setDraft({
                        source: file.name,
                        rows,
                        version: st.version,
                      });
                    } catch (err) {
                      setError(
                        err instanceof Error
                          ? err.message
                          : "Invalid workbook.",
                      );
                    } finally {
                      setReading(false);
                    }
                  }}
                />
              </label>
              {draft && (
                <label className="text-sm">
                  Report date
                  <Input
                    type="date"
                    value={asOf}
                    onChange={(e) => setAsOf(e.target.value)}
                  />
                </label>
              )}
            </div>
            {reading && <p role="status">Reading workbook…</p>}
            {draft && (
              <>
                <p className="font-medium">Preview · {draft.source}</p>
                <GroupTable key={draft.source} rows={draft.rows} />
              </>
            )}
            {draft && draft.version !== st.version && (
              <p role="alert">
                Project changed. Choose the workbook again to review the latest
                version.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={saving || reading}
                onClick={() => {
                  setEditing(false);
                  setDraft(null);
                  setError("");
                }}
              >
                Cancel
              </Button>
              {draft && (
                <Button
                  disabled={
                    !isOnline || saving || !asOf || draft.version !== st.version
                  }
                  onClick={async () => {
                    const parsed = bimSnapshotSchema.safeParse({
                      asOf,
                      source: draft.source,
                      rows: draft.rows,
                    });
                    if (!parsed.success) {
                      setError(parsed.error.issues[0].message);
                      return;
                    }
                    if (
                      await save(
                        { kind: "snapshot", snapshot: parsed.data },
                        draft.version,
                      )
                    ) {
                      setDraft(null);
                      setEditing(false);
                    }
                  }}
                >
                  {saving ? "Saving…" : "Save group report"}
                </Button>
              )}
            </div>
          </div>
        )}
        {error && (
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
        )}
      </section>
      <section
        id="asset-attributes"
        className="scroll-mt-24 space-y-3 rounded-xl border bg-white p-4"
      >
        <h2 className="font-semibold">Individually recorded attributes</h2>
        {!attributes.length ? (
          <p className="text-sm text-slate-600">
            Open an asset in the register to record its first attribute.
          </p>
        ) : (
          <>
            <Input
              aria-label="Search recorded attributes"
              placeholder="Search asset, attribute or status"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setLimit(50);
              }}
            />
            <ul className="divide-y">
              {matched.slice(0, limit).map((a) => (
                <li
                  className="flex flex-wrap justify-between gap-1 py-2 text-sm"
                  key={a.id}
                >
                  <div>
                    <Link
                      className="font-medium text-blue-800 hover:underline"
                      href={
                        url(project) +
                        "&asset=" +
                        encodeURIComponent(a.assetId) +
                        "#bim-asset"
                      }
                    >
                      {assets.get(a.assetId)?.name ?? a.assetId} · {a.name}
                    </Link>
                    <div className="text-xs text-slate-600">
                      {a.type} · {a.group} · {a.classification}
                    </div>
                  </div>
                  <span>{bimStatusLabels[a.status]}</span>
                </li>
              ))}
            </ul>
            <p className="text-sm text-slate-600">
              {Math.min(limit, matched.length)} of {matched.length} attributes
            </p>
            {matched.length > limit && (
              <Button variant="outline" onClick={() => setLimit(limit + 50)}>
                Show more
              </Button>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export function AssetBimProgress({
  project,
  asset,
}: {
  project: Project;
  asset: Asset;
}) {
  const st = commissioning(project);
  const { save, canEdit, isOnline, saving, error, setError } =
    useBimSave(project);
  const attributes = (st.bimProgress?.attributes ?? []).filter(
    (a) => a.assetId === asset.id,
  );
  const [draft, setDraft] = useState<{
    item: BimAttribute;
    version: number;
  } | null>(null);
  function open(item?: BimAttribute) {
    setError("");
    setDraft({
      version: st.version,
      item: item ?? {
        id: crypto.randomUUID(),
        assetId: asset.id,
        type: "Core",
        name: "",
        group: asset.discipline ?? "",
        classification: "",
        status: "notStarted",
      },
    });
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!draft) return;
    const fd = new FormData(e.currentTarget);
    const item = {
      ...draft.item,
      name: String(fd.get("name")),
      group: String(fd.get("group")),
      classification: String(fd.get("classification")),
      type: fd.get("type") as BimAttribute["type"],
      status: fd.get("status") as BimAttribute["status"],
    };
    if (await save({ kind: "attribute", attribute: item }, draft.version))
      setDraft(null);
  }
  return (
    <section id="bim-asset" className="scroll-mt-28 border-t pt-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">BIM attributes</h3>
        {canEdit && !draft && (
          <Button variant="ghost" disabled={!isOnline} onClick={() => open()}>
            Add attribute
          </Button>
        )}
      </div>
      {!attributes.length && !draft && (
        <p className="text-sm text-slate-600">
          No attributes recorded on this asset.
        </p>
      )}
      <ul className="divide-y">
        {attributes.map((a) => (
          <li
            className="flex flex-wrap items-center gap-x-3 py-1 text-sm"
            key={a.id}
          >
            <span className="mr-auto">
              <strong>{a.name}</strong>
              <span className="block text-xs text-slate-600">
                {a.type} · {a.group} · {a.classification}
              </span>
            </span>
            <span>{bimStatusLabels[a.status]}</span>
            {canEdit && (
              <Button
                variant="ghost"
                disabled={!!draft || !isOnline}
                aria-label={"Edit " + a.name}
                onClick={() => open(a)}
              >
                Edit
              </Button>
            )}
          </li>
        ))}
      </ul>
      {draft && (
        <form key={draft.item.id} onSubmit={submit} className="mt-2 space-y-3">
          <div className="grid gap-3 text-sm sm:grid-cols-3">
            {(["name", "group", "classification"] as const).map(
              (field, index) => (
                <label key={field}>
                  {
                    ["Attribute name", "Attribute group", "Classification"][
                      index
                    ]
                  }
                  <Input
                    name={field}
                    required
                    maxLength={150}
                    defaultValue={draft.item[field]}
                  />
                </label>
              ),
            )}
            <label>
              Attribute type
              <select
                className={selectClass}
                aria-label="Attribute type"
                name="type"
                defaultValue={draft.item.type}
              >
                <option>Core</option>
                <option>Non-core</option>
              </select>
            </label>
            <label>
              Attribute status
              <select
                className={selectClass}
                aria-label="Attribute status"
                name="status"
                defaultValue={draft.item.status}
              >
                {BIM_STATUSES.map((k) => (
                  <option key={k} value={k}>
                    {bimStatusLabels[k]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex gap-2">
            <Button
              type="submit"
              disabled={!isOnline || saving || draft.version !== st.version}
            >
              {saving ? "Saving…" : "Save attribute"}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => {
                setDraft(null);
                setError("");
              }}
            >
              Cancel
            </Button>
          </div>
          {draft.version !== st.version && (
            <p role="alert">
              Project changed. Cancel and reopen this attribute to edit the
              latest version.
            </p>
          )}
        </form>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}
