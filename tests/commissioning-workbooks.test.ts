import test from "node:test";
import assert from "node:assert/strict";
import { strToU8, strFromU8, unzipSync, zipSync } from "fflate";
import { exportAssetXlsxTemplate, parseAssetXlsx } from "../src/lib/asset-xlsx";
import { parseBimWorkbook } from "../src/lib/bim-xlsx";
import {
  changeBimProgress,
  summarizeBim,
  bimSnapshotSchema,
  type BimAttribute,
} from "../src/lib/bim-progress";
import { equipmentRaciDraftSchema } from "../src/lib/equipment-raci";
import { readEquipmentRaciWorkbook } from "../src/lib/equipment-raci-xlsx";
import {
  readInventoryWorkbook,
  scanInventoryWorkbook,
} from "../src/lib/inventory-xlsx";
import { scanInventoryJson } from "../src/lib/inventory-batch";
import { commissioning, type Asset } from "../src/lib/commissioning";
import { deleteAssetPreview } from "../src/lib/asset-register-mutations";
import { scopeData } from "../src/lib/permissions";
import { createDemoData } from "../src/lib/demo-data";

function sheet(name: string, rows: string[][]) {
  const parts = unzipSync(exportAssetXlsxTemplate());
  parts["xl/workbook.xml"] = strToU8(
    strFromU8(parts["xl/workbook.xml"]).replace(
      'name="Assets"',
      `name="${name}"`,
    ),
  );
  const encode = (v: string) =>
    v.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  parts["xl/worksheets/sheet1.xml"] = strToU8(
    "<worksheet><sheetData>" +
      rows
        .map(
          (r, i) =>
            `<row r="${i + 1}">${r.map((v, j) => `<c r="${String.fromCharCode(65 + j)}${i + 1}" t="inlineStr"><is><t>${encode(v)}</t></is></c>`).join("")}</row>`,
        )
        .join("") +
      "</sheetData></worksheet>",
  );
  return zipSync(parts);
}
const headers = [
  "Asset Attribute Type",
  "Attribute Group",
  "Classification",
  "# of Asset Attributes",
  "# of Not Started",
  "# of In Review",
  "# of Rejected",
  "# of Approved",
];
const grouped = [
  "Core Asset Attributes",
  "Services",
  "Unit",
  "10",
  "0",
  "2",
  "1",
  "5",
];
const asset: Asset = {
  id: "a",
  name: "Training AHU",
  equipmentType: "AHU",
  levels: [],
  location: "",
};
const attribute: BimAttribute = {
  id: "54f32076-2697-4607-a674-14cf5c886dfd",
  assetId: "a",
  name: "Serial",
  type: "Core",
  group: "Services",
  classification: "Unit",
  status: "inReview",
};
test("BIM group report preserves gaps, zero counts and independent asset progress", () => {
  const rows = parseBimWorkbook(
    sheet("Progress", [["Reference"], headers, grouped]),
  );
  assert.deepEqual(summarizeBim(rows), {
    total: 10,
    notStarted: 0,
    inReview: 2,
    rejected: 1,
    approved: 5,
    unclassified: 2,
  });
  const snapshot = bimSnapshotSchema.parse({
    rows,
    asOf: "2026-01-01",
    source: "Training.xlsx",
  });
  const state = changeBimProgress(undefined, { kind: "snapshot", snapshot }, [
    asset,
  ]).state;
  const edit = changeBimProgress(state, { kind: "attribute", attribute }, [
    asset,
  ]);
  assert.equal(edit.state.attributes.length, 1);
  assert.deepEqual(edit.state.snapshot?.rows, rows);
  assert.equal(
    changeBimProgress(
      edit.state,
      { kind: "attribute", attribute: { ...attribute } },
      [asset],
    ).changes.length,
    0,
  );
  assert.equal(
    changeBimProgress(edit.state, { kind: "snapshot", snapshot }, [asset])
      .changes.length,
    0,
  );
  assert.equal(
    deleteAssetPreview(
      { ...commissioning(), assets: [asset], bimProgress: edit.state },
      "a",
      [],
    ).references.length,
    1,
  );
  assert.throws(
    () =>
      changeBimProgress(
        edit.state,
        { kind: "attribute", attribute: { ...attribute, assetId: "b" } },
        [asset, { ...asset, id: "b" }],
      ),
    /moved/,
  );
  assert.throws(
    () =>
      changeBimProgress(
        edit.state,
        {
          kind: "attribute",
          attribute: { ...attribute, id: crypto.randomUUID() },
        },
        [asset],
      ),
    /already/,
  );
  assert.throws(
    () => changeBimProgress(state, { kind: "attribute", attribute }, []),
    /unavailable/,
  );
  assert.throws(
    () =>
      parseBimWorkbook(
        sheet("Progress", [headers, [...grouped.slice(0, 7), ""]]),
      ),
    /number/,
  );
  assert.throws(
    () =>
      parseBimWorkbook(
        sheet("Progress", [headers, [...grouped.slice(0, 7), "20"]]),
      ),
    /exceed/,
  );
  assert.equal(
    bimSnapshotSchema.safeParse({ ...snapshot, rows: [...rows, ...rows] })
      .success,
    false,
  );
});
test("BIM report is scoped to the commissioning module. An assigned worker sees only individual linked attributes", () => {
  const demoData = createDemoData();
  const user = demoData.users.find((u) => u.role === "worker")!;
  const project = demoData.projects.find((p) =>
    demoData.memberships.some(
      (m) => m.projectId === p.id && m.userId === user.id,
    ),
  )!;
  const st = {
    ...commissioning(),
    assets: [asset, { ...asset, id: "b" }],
    bimProgress: {
      snapshot: { asOf: "2026-01-01", source: "private.xlsx", rows: [] },
      attributes: [
        attribute,
        { ...attribute, assetId: "b", id: crypto.randomUUID() },
      ],
    },
  };
  const task = {
    ...demoData.tasks[0],
    projectId: project.id,
    assignedTo: user.id,
    cx: { kind: "tag" as const, result: "untested" as const, assetId: "a" },
  };
  const data = {
    ...demoData,
    projects: [{ ...project, commissioning: st }],
    tasks: [task],
  };
  const view = scopeData(user, data).projects[0].commissioning?.bimProgress;
  assert.deepEqual(view, { attributes: [attribute] });
  assert.equal(
    scopeData({ ...user, role: "manager", modules: ["dashboard"] }, data)
      .projects[0].commissioning?.bimProgress,
    undefined,
  );
});
test("matrix keeps both L1 stage names and the source party without conferring account privileges", async () => {
  const bytes = sheet("LLE Responsibility Matrix", [
    [
      "",
      "",
      "",
      "",
      "",
      "RFP",
      "Level 1 RT (FWT)",
      "L1 OT (IWT)",
      "Level 2",
      "Close Out",
    ],
    [
      "RFP Ref",
      "Item",
      "Status",
      "Location",
      "Procurement Method",
      "Bid",
      "Factory test",
      "Factory test",
      "Receive",
      "Archive",
    ],
    [
      "A",
      "Pump",
      "Required",
      "",
      "",
      "Bidder",
      "Vendor & witness",
      "CxA",
      "N/A",
      "Custodian",
    ],
  ]);
  const { profiles, warnings } = await readEquipmentRaciWorkbook(
    new File([bytes], "matrix.xlsx"),
  );
  const profile = equipmentRaciDraftSchema.parse(profiles[0]);
  assert.deepEqual(
    profile.tags.map((t) => t.level),
    ["L1-RT", "L1-OT", "L2"],
  );
  const [factory, integrator] = profile.tags.map((tag) => tag.steps[0]);
  assert.match(factory.sourceRef!, /FWT/);
  assert.match(integrator.sourceRef!, /IWT/);
  assert.notEqual(factory.id, integrator.id);
  assert.equal(factory.sourceResponsibility, "Vendor & witness");
  assert.equal(factory.verifierId, undefined);
  assert.equal(profile.tags[2].steps[0].required, false);
  assert.ok(warnings.some((w) => w.includes("Close Out")));
});
const inventoryHeaders = [
  "Commissionable Asset",
  "Product/System",
  "Location / Area",
  "Discipline",
  "FR Zone",
  "Room",
  "QCx Tagged",
];
const pump = ["P-01.", "Pump", "West", "M", "Phase 1", "W2", "Yes"];

test("inventory source retains repeated names, stable identities and no implicit tag levels", async () => {
  const bytes = sheet("Simplified list", [
    inventoryHeaders,
    pump,
    pump,
    ["Planning note"],
  ]);
  const { assets, notes } = await readInventoryWorkbook(bytes, "p");
  assert.deepEqual(notes, [4]);
  assert.deepEqual(
    assets.map((a) => a.levels),
    [[], []],
  );
  assert.notEqual(assets[0].id, assets[1].id);
  assert.deepEqual((await readInventoryWorkbook(bytes, "p")).assets, assets);
  assert.throws(() => parseAssetXlsx(bytes), /header|column/i);
  const { data, diagnostics } = await scanInventoryWorkbook(bytes, "p", assets);
  assert.deepEqual(data, { assets, notes });
  assert.equal(assets[0].name, "P-01.");
  assert.ok(
    diagnostics.some(
      (issue) =>
        issue.location === "Row 2" &&
        issue.severity === "warning" &&
        /full stop/.test(issue.message),
    ),
  );
  assert.ok(
    diagnostics.some(
      (issue) =>
        issue.location === "Row 3" &&
        issue.severity === "warning" &&
        /duplicate of row 2/i.test(issue.message),
    ),
  );
});

test("inventory workbook scan locates blank rows, missing required values and register name clashes", async () => {
  const bytes = sheet("Simplified list", [
    inventoryHeaders,
    pump,
    [],
    ["", "Pump", "West"],
    ["P-02", "", "West"],
  ]);
  const { data, diagnostics } = await scanInventoryWorkbook(bytes, "p", [
    { id: "another-id", name: "p-01." },
  ]);
  assert.equal(data, null);
  assert.ok(
    diagnostics.some(
      (issue) =>
        issue.location === "Row 2" &&
        issue.severity === "error" &&
        /existing asset/.test(issue.message),
    ),
  );
  assert.ok(
    diagnostics.some(
      (issue) =>
        issue.location === "Row 3" &&
        issue.severity === "warning" &&
        /blank row/i.test(issue.message),
    ),
  );
  assert.deepEqual(
    diagnostics.filter((issue) => /is blank/.test(issue.message)),
    [
      {
        severity: "error",
        location: "Row 4",
        message: "Commissionable Asset is blank. Enter a value.",
      },
      {
        severity: "error",
        location: "Row 5",
        message: "Product/System is blank. Enter a value.",
      },
    ],
  );
});

test("inventory JSON scan locates duplicate IDs, blank values and links in add-only imports", () => {
  const source = JSON.stringify({
    assets: [
      { ...asset, id: "pump-id." },
      { ...asset, id: "pump-id.", name: " ", levels: ["L2"] },
      null,
    ],
  });
  const { data, diagnostics } = scanInventoryJson(source);
  assert.equal(data, null);
  assert.ok(
    diagnostics.some(
      (issue) =>
        issue.location === "assets[0]" &&
        issue.severity === "warning" &&
        /full stop/.test(issue.message),
    ),
  );
  assert.ok(
    diagnostics.some(
      (issue) =>
        issue.location === "assets[1]" &&
        issue.severity === "error" &&
        /Duplicate asset IDs.*assets\[0\]/.test(issue.message),
    ),
  );
  assert.ok(
    diagnostics.some(
      (issue) =>
        issue.location === "assets[1].name" &&
        issue.severity === "error" &&
        /Required value is blank/.test(issue.message),
    ),
  );
  assert.ok(
    diagnostics.some(
      (issue) =>
        issue.location === "assets[1]" &&
        issue.severity === "error" &&
        /programme links/.test(issue.message),
    ),
  );
  assert.ok(
    diagnostics.some(
      (issue) =>
        issue.location === "assets[2]" &&
        issue.severity === "error" &&
        /Asset record is blank/.test(issue.message),
    ),
  );
  assert.equal(
    scanInventoryJson(JSON.stringify({ assets: [asset], schedule: [1] })).data,
    null,
  );
  assert.deepEqual(
    scanInventoryJson(JSON.stringify({ assets: [asset], schedule: [] })),
    {
      data: { assets: [asset], notes: [] },
      diagnostics: [],
    },
  );
});
