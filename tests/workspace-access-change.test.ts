import assert from "node:assert/strict";
import test from "node:test";
import { emptyData, type Bootstrap, type Project } from "../src/lib/domain";
import { MODULES } from "../src/lib/module-access";
import { workspaceAccessChange } from "../src/lib/workspace-refresh";

const project: Project = {
  id: "p",
  name: "Pump station",
  companyId: "c",
  location: "Area A",
};
const other: Project = { ...project, id: "q" };
const base: Bootstrap = {
  ...emptyData,
  mode: "demo",
  currentUser: {
    id: "u",
    name: "Manager",
    email: "u@example.test",
    role: "manager",
    companyId: "c",
  },
  projects: [project, other],
  memberships: ["p", "q"].map((projectId) => ({ projectId, userId: "u" })),
};

test("re-evaluates protected routes after effective module or role changes and removal of a granted project", () => {
  const scoped: Bootstrap = {
    ...base,
    currentUser: { ...base.currentUser, modules: ["reports", "commissioning"] },
  };
  assert.equal(
    workspaceAccessChange(scoped, {
      ...scoped,
      currentUser: { ...scoped.currentUser, modules: ["reports"] },
    }),
    "access",
  );
  assert.equal(
    workspaceAccessChange(base, {
      ...base,
      currentUser: { ...base.currentUser, role: "worker" },
    }),
    "access",
  );
  assert.equal(
    workspaceAccessChange(base, {
      ...base,
      projects: [other],
      memberships: base.memberships.filter((m) => m.projectId !== "p"),
    }),
    "access",
  );
  assert.equal(
    workspaceAccessChange(base, {
      ...base,
      currentUser: { ...base.currentUser, id: "other" },
    }),
    "account",
  );
  assert.equal(
    workspaceAccessChange(base, { ...base, mode: "neon" }),
    "account",
  );
});

test("leaves ordinary updates and equivalent permissions on the mounted workspace", () => {
  assert.equal(
    workspaceAccessChange(base, {
      ...base,
      projects: [{ ...other, name: "Updated" }, project],
      currentUser: { ...base.currentUser, modules: [...MODULES].reverse() },
    }),
    null,
  );
  const admin: Bootstrap = {
    ...base,
    currentUser: { ...base.currentUser, role: "admin" },
  };
  assert.equal(
    workspaceAccessChange(admin, {
      ...admin,
      currentUser: { ...admin.currentUser, modules: [] },
    }),
    null,
  );
  const worker: Bootstrap = {
    ...base,
    currentUser: { ...base.currentUser, role: "worker", modules: ["tasks"] },
  };
  assert.equal(
    workspaceAccessChange(worker, {
      ...worker,
      currentUser: { ...worker.currentUser, modules: ["reports", "tasks"] },
    }),
    null,
  );
  const added = { ...project, id: "new" };
  assert.equal(
    workspaceAccessChange(base, {
      ...base,
      projects: [...base.projects, added],
      memberships: [...base.memberships, { userId: "u", projectId: added.id }],
    }),
    null,
  );
  assert.equal(
    workspaceAccessChange(base, {
      ...base,
      memberships: [
        ...base.memberships,
        { userId: "colleague", projectId: "p" },
      ],
    }),
    null,
  );
});
