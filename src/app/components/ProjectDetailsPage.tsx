"use client";
import { useEffect, useState } from "react";
import Link from "./WorkspaceLink";
import { ArrowUpRight, Pencil } from "lucide-react";
import { useApp } from "../contexts/AppContext";
import { useProjectDetailsRecord } from "./useProjectDetailsRecord";
import { hasModule } from "@/lib/module-access";
import {
  canReadProjectDetails,
  type ProjectDetailsRecord,
} from "@/lib/project-details";
import { AppShell } from "./AppShell";
import { ProjectGovernance } from "./ProjectGovernance";
import { useLinkedProject } from "./useLinkedProject";
import { Button } from "./ui/button";
import {
  financialFields,
  projectFields,
  scopeFields,
  ProjectSectionEditor,
  type DetailSection,
} from "./ProjectFinancialEditor";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const sections = [
  { id: "project", title: "Project brief", fields: projectFields },
  { id: "scope", title: "Scope and deliverables", fields: scopeFields },
  { id: "financials", title: "Financials", fields: financialFields },
] as const;
function Profile({ id }: { id: string }) {
  const { currentUser, isOnline, companies } = useApp();
  const allowed = canReadProjectDetails(currentUser);
  const { profile, error, reload, onSaved } = useProjectDetailsRecord(
    id,
    allowed,
    0,
  );
  const [editing, setEditing] = useState<DetailSection | null>(null);
  const [governanceEditing, setGovernanceEditing] = useState(false);
  const loaded = !!profile;
  useEffect(() => {
    if (
      loaded &&
      ["#financials", "#governance", "#scope"].includes(location.hash)
    )
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [loaded]);
  if (!allowed)
    return <p role="alert">Project details are unavailable to your account.</p>;
  if (error)
    return (
      <div role="alert" className="space-y-3">
        <p>{error}</p>
        <Button variant="outline" onClick={reload}>
          Retry
        </Button>
      </div>
    );
  if (!profile) return <p role="status">Loading project details…</p>;
  const company = companies.find((c) => c.id === profile.companyId)?.name;
  const fmtMoney = profile.details.currency
    ? new Intl.NumberFormat("en-GB", {
        style: "currency",
        currency: profile.details.currency,
        currencyDisplay: "code",
      })
    : undefined;
  const saved = (next: ProjectDetailsRecord) => {
    onSaved(next);
    setEditing(null);
  };
  return (
    <article className="mx-auto max-w-5xl rounded-xl border bg-card px-4 sm:px-7">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b py-5 sm:py-6">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-semibold text-foreground sm:text-2xl">
            {profile.name}
          </h2>
          <p className="mt-1 break-words text-sm text-muted-foreground">
            {[profile.location, company].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-1 break-all text-xs text-muted-foreground">
            Project ID{" "}
            <span className="select-all font-medium">{profile.id}</span>
          </p>
        </div>
        {(hasModule(currentUser, "commissioning") ||
          hasModule(currentUser, "dashboard")) && (
          <Button asChild variant="outline">
            <Link
              href={`/schedule?projectId=${encodeURIComponent(id)}${hasModule(currentUser, "commissioning") ? "" : "&view=overdue"}`}
            >
              Open schedule
              <ArrowUpRight />
            </Link>
          </Button>
        )}
      </header>
      {sections
        .filter((s) => s.id !== "financials" || profile.canReadFinancials)
        .map((section) => {
          const fields = section.fields.filter(
            (field) => field.key !== "name" && field.key !== "location",
          );
          const recorded = fields.filter(
            (field) =>
              profile.details[
                field.key as Exclude<keyof typeof profile.details, "governance">
              ] !== undefined,
          );
          return (
            <section
              id={section.id}
              key={section.id}
              aria-label={section.title}
              className="scroll-mt-40 border-b py-4 last:border-b-0 sm:py-5"
            >
              <div className="mb-2 flex items-center justify-between gap-3">
                <h3 className="font-semibold text-lg">{section.title}</h3>
                {editing !== section.id && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="min-h-11"
                    aria-label={`Edit ${section.title.toLowerCase()}`}
                    disabled={
                      !profile.canEdit ||
                      !isOnline ||
                      editing !== null ||
                      governanceEditing
                    }
                    title={
                      !profile.canEdit
                        ? "Only project administrators can edit these details."
                        : undefined
                    }
                    onClick={() => setEditing(section.id)}
                  >
                    <Pencil aria-hidden="true" />
                    Edit
                  </Button>
                )}
              </div>
              {editing === section.id ? (
                <ProjectSectionEditor
                  profile={profile}
                  section={section.id}
                  onSaved={saved}
                  onCancel={() => setEditing(null)}
                />
              ) : !recorded.length ? (
                <p className="pb-2 text-sm text-muted-foreground">
                  {section.id === "financials"
                    ? "Budget and financial actuals have not been recorded."
                    : section.id === "scope"
                      ? "No scope or deliverables recorded."
                      : "Client, project team and target dates have not been recorded."}
                </p>
              ) : (
                <dl
                  className={`grid grid-cols-2 gap-x-4 gap-y-3 ${section.id === "scope" ? "" : "sm:grid-cols-3"}`}
                >
                  {recorded.map((field) => {
                    const value =
                      profile.details[
                        field.key as Exclude<
                          keyof typeof profile.details,
                          "governance"
                        >
                      ]!;
                    const display =
                      field.type === "date"
                        ? dateFormat.format(
                            new Date(String(value) + "T00:00:00Z"),
                          )
                        : field.type === "number"
                          ? (fmtMoney?.format(Number(value)) ?? String(value))
                          : value;
                    return (
                      <div
                        key={field.key}
                        className={`min-w-0 ${field.type === "long" ? "col-span-full sm:col-span-2" : section.id === "scope" ? "col-span-full sm:col-span-1" : ""}`}
                      >
                        <dt className="text-xs text-muted-foreground">
                          {field.label}
                        </dt>
                        <dd className="mt-1 whitespace-pre-line break-words text-sm font-medium tabular-nums">
                          {display}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              )}
            </section>
          );
        })}
      <ProjectGovernance
        profile={profile}
        onSaved={saved}
        otherEditing={editing !== null}
        onEditing={setGovernanceEditing}
      />
    </article>
  );
}
export function ProjectDetailsPage() {
  const linked = useLinkedProject();
  return (
    <AppShell title="Project details" wide>
      {linked.unavailable ? (
        <p role="alert">This project is unavailable to your account.</p>
      ) : linked.opening ? (
        <p role="status">Opening your project…</p>
      ) : linked.project ? (
        <Profile key={linked.project.id} id={linked.project.id} />
      ) : (
        <p>Select a project to view its details.</p>
      )}
    </AppShell>
  );
}
