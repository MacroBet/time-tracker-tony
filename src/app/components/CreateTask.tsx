"use client";
import { FieldSelect } from "./ui/field-select";
import { CommissioningFields, cxFromForm } from "./CommissioningFields";
import { commissioning } from "@/lib/commissioning";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { type Task, homeFor } from "@/lib/domain";
import { useApp } from "../contexts/AppContext";
import { AppShell } from "./AppShell";
import { Card, CardContent } from "./ui/card";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";
import { Label } from "./ui/label";
import { Button } from "./ui/button";
export function CreateTask() {
  const {
    currentUser,
    projects,
    users,
    memberships,
    mutate,
    isOnline,
    selectedProjectId,
  } = useApp();
  const [projectId, setProjectId] = useState(
    projects.some((project) => project.id === selectedProjectId)
      ? selectedProjectId
      : projects[0]?.id || "",
  );
  const [assignedTo, setAssignedTo] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const workers = users.filter(
    (u) =>
      u.role === "worker" &&
      memberships.some((m) => m.userId === u.id && m.projectId === projectId),
  );
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    const form = new FormData(event.currentTarget);
    const cx = cxFromForm(form);
    const values = Object.fromEntries(
      [...form.entries()].filter(([k]) => !k.startsWith("cx-")),
    );
    if (!values.dueDate) delete values.dueDate;
    try {
      const task = await mutate<Task>("/api/tasks", {
        method: "POST",
        body: JSON.stringify({ ...values, projectId, assignedTo, cx }),
      });
      toast.success("Activity created");
      router.push(`/tasks/${task.id}`);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "Could not create activity",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <AppShell
      title="New activity"
      subtitle="A clear instruction, one responsible person."
      back={homeFor(currentUser)}
    >
      <form onSubmit={submit} aria-busy={busy} className="space-y-4">
        <Card>
          <CardContent className="p-5 space-y-5">
            <div className="space-y-2">
              <Label htmlFor="title">Activity title</Label>
              <Input
                id="title"
                name="title"
                placeholder="e.g. Verify S201 valve operation"
                required
                minLength={3}
                maxLength={200}
                className="h-12"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="description">What needs to be done?</Label>
              <Textarea
                id="description"
                name="description"
                placeholder="Describe the work and the expected outcome…"
                required
                minLength={3}
                maxLength={5000}
                rows={4}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="project">Project</Label>
              <FieldSelect
                id="project"
                value={projectId}
                onValueChange={(selectedValue) => {
                  setProjectId(selectedValue);
                  setAssignedTo("");
                }}
                required
                options={[
                  { value: "", label: "Choose project" },
                  ...projects.map((p) => ({ value: p.id, label: p.name })),
                ]}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="assignee">Responsible person</Label>
              <FieldSelect
                id="assignee"
                value={assignedTo}
                onValueChange={setAssignedTo}
                required
                options={[
                  { value: "", label: "Choose a team member" },
                  ...workers.map((u) => ({ value: u.id, label: u.name })),
                ]}
              />
              {!workers.length && (
                <p className="text-sm text-slate-600" role="status">
                  No workers are available for this project. A project
                  administrator must add a worker before you can assign an
                  activity.
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <FieldSelect
                  id="priority"
                  name="priority"
                  key={projectId}
                  defaultValue={
                    commissioning(projects.find((p) => p.id === projectId))
                      .config.priorities[0]
                  }
                  options={commissioning(
                    projects.find((p) => p.id === projectId),
                  ).config.priorities.map((p) => ({ value: p, label: p }))}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="discipline">Discipline</Label>
                <FieldSelect
                  id="discipline"
                  name="discipline"
                  required
                  options={[
                    "Commissioning",
                    "Electrical",
                    "Mechanical",
                    "Controls",
                    "Safety",
                    "Construction",
                  ].map((d) => ({ value: d, label: d }))}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">Area / location</Label>
              <Input
                id="location"
                name="location"
                placeholder="e.g. S201 · LV Room B"
                maxLength={200}
                className="h-12"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="dueDate">Due date</Label>
              <Input id="dueDate" name="dueDate" type="date" className="h-12" />
            </div>
            <CommissioningFields
              key={projectId}
              project={projects.find((p) => p.id === projectId)}
            />
          </CardContent>
        </Card>
        <Button
          disabled={busy || !isOnline || !workers.length}
          className="w-full h-12"
        >
          {busy ? "Creating…" : "Create activity"}
        </Button>
      </form>
    </AppShell>
  );
}
