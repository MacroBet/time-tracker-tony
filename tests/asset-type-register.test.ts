import assert from "node:assert/strict";
import test from "node:test";
import {
  assetRegisterPage,
  assetStatusRecords,
  assetTypeGroups,
} from "../src/lib/asset-type-register";
import { commissioning, type Asset } from "../src/lib/commissioning";
import {
  emptyChecksheetState,
  type ChecksheetInstance,
} from "../src/lib/checksheets";
import type { Attachment, Project, Task } from "../src/lib/domain";

const asset = (
  id: string,
  equipmentType: string,
  fields: Partial<Asset> = {},
): Asset => ({
  id,
  name: "Repeated asset name",
  equipmentType,
  location: "East plant room",
  levels: ["L3"],
  ...fields,
});
const project = (assets: Asset[]): Project => ({
  id: "p",
  name: "Commissioning",
  location: "",
  companyId: "builder",
  commissioning: {
    ...commissioning(),
    config: { ...commissioning().config, levels: ["L3"] },
    assets,
  },
});
const task = (
  id: string,
  assetId: string,
  fields: Partial<Task> = {},
): Task => ({
  id,
  projectId: "p",
  companyId: "builder",
  title: id,
  description: "",
  createdBy: "user",
  status: "pending",
  discipline: "Commissioning",
  location: "East plant room",
  cx: { assetId, kind: "issue", result: "untested" },
  source: "manual",
  createdAt: "",
  updatedAt: "",
  version: 1,
  ...fields,
});

test("groups actual equipment types and counts only the linked project's saved approvals, open issues and evidence", () => {
  const p = project([
    asset("AHU-02", "Air handling unit"),
    asset("AHU-01", " AIR HANDLING UNIT "),
    asset("N-01", ""),
    asset("N-02", "Type not recorded"),
  ]);
  const sheet: ChecksheetInstance = {
    id: "sheet",
    assetId: "AHU-01",
    templateId: "template",
    templateName: "Start-up",
    templateRevision: "1",
    requirements: [],
    responses: [],
    signatures: [],
    createdBy: "user",
    createdAt: "",
  };
  p.commissioning!.checksheets = { ...emptyChecksheetState(), sheets: [sheet] };
  const tasks = [
    task("tag", "AHU-01", {
      status: "completed",
      cx: {
        kind: "tag",
        assetId: "AHU-01",
        level: "L3",
        result: "passed",
        tagReview: "issued",
      },
    }),
    task("passed", "AHU-02", {
      status: "completed",
      cx: {
        kind: "tag",
        assetId: "AHU-02",
        level: "L3",
        result: "passed",
        tagReview: "approved",
      },
    }),
    task("issue", "AHU-01"),
    task("closed", "AHU-01", { status: "completed" }),
    task("other", "AHU-01", { projectId: "unrelated" }),
  ];
  const attachment = (id: string, taskId: string): Attachment => ({
    id,
    taskId,
    uploadedBy: "user",
    name: id,
    contentType: "application/pdf",
    size: 22,
    createdAt: "",
  });
  const records = assetStatusRecords(p, tasks, [
    attachment("proof", "issue"),
    attachment("private", "other"),
  ]);
  const groups = assetTypeGroups(p.commissioning!.assets, records);
  assert.deepEqual(
    groups.map((group) => group.key),
    ["air handling unit", "type not recorded", ""],
  );
  const group = groups[0];
  assert.equal(group.approved, 1);
  assert.equal(group.applicable, 2);
  assert.equal(group.openIssues, 1);
  assert.equal(group.sheets, 1);
  assert.deepEqual(
    group.rows.map((row) => row.asset.id),
    ["AHU-01", "AHU-02"],
  );
  assert.deepEqual(
    group.rows[0].files.map((file) => file.id),
    ["proof"],
  );
  assert.deepEqual(
    assetTypeGroups(p.commissioning!.assets, records, {
      typeMissing: true,
    }).flatMap((g) => g.rows.map((r) => r.asset.id)),
    ["N-01"],
  );
  assert.deepEqual(
    assetTypeGroups(p.commissioning!.assets, records, {
      type: "TYPE NOT RECORDED",
    }).flatMap((g) => g.rows.map((r) => r.asset.id)),
    ["N-02"],
  );
});

test("exact type, plural searches and old equipment/location/phase links combine with missing and selected area, supply and tags", () => {
  const p = project([
    asset("CH-01", "Chiller", {
      clientAssetId: "Building-A",
      area: "North",
      phase: "Installation",
      clientSupplied: true,
    }),
    asset("CH-02", "Chiller", {
      location: "West plant room",
      phase: "Design",
      levels: [],
    }),
    asset("CH-C", "Chiller control", { area: "North", phase: "Installation" }),
    asset("P-01", "Pump", { phase: "Missing drawings" }),
    asset("P-02", "Pump"),
  ]);
  const records = assetStatusRecords(p, [], []);
  const select = (filter: Parameters<typeof assetTypeGroups>[2]) =>
    assetTypeGroups(p.commissioning!.assets, records, filter).flatMap((g) =>
      g.rows.map((r) => r.asset.id),
    );
  assert.deepEqual(
    select({
      type: " CHILLER ",
      query: "chillers",
      phase: "stall",
      location: "east",
      area: "value:North",
      supply: "true",
    }),
    ["CH-01"],
  );
  assert.deepEqual(
    select({
      equipmentType: "chil",
      phaseField: "value:Installation",
      location: "east",
    }),
    ["CH-01", "CH-C"],
  );
  assert.deepEqual(select({ query: "Building-A" }), ["CH-01"]);
  assert.deepEqual(
    select({ area: "missing", unconfigured: true, supply: "unknown" }),
    ["CH-02"],
  );
  assert.deepEqual(select({ type: "Unavailable" }), []);
  assert.deepEqual(select({ phase: "missing" }), ["P-01"]);
  assert.deepEqual(select({ phaseField: "missing" }), ["P-02"]);
});

test("group and asset pagination keep exact deep links visible beyond the first page of 1,354 distinct records", () => {
  const assets = Array.from({ length: 1354 }, (_, i) =>
    asset("asset-" + i, "Type " + (i % 31)),
  );
  const p = project(assets),
    records = assetStatusRecords(p, [], []),
    groups = assetTypeGroups(assets, records);
  const focused = records.get("asset-1332")!,
    groupIndex = groups.findIndex((group) => group.rows.includes(focused));
  assert.ok(groupIndex >= 15);
  const groupPage = assetRegisterPage(groups, 0, 15, groupIndex);
  assert.equal(groupPage.pages, 3);
  const group = groupPage.rows.find((g) => g.rows.includes(focused))!;
  const assetPage = assetRegisterPage(
    group.rows,
    0,
    20,
    group.rows.indexOf(focused),
  );
  assert.ok(assetPage.page > 0);
  assert.ok(assetPage.rows.includes(focused));
  assert.ok(groupPage.rows.length <= 15 && assetPage.rows.length <= 20);
  assert.equal(
    groups.reduce((sum, g) => sum + g.rows.length, 0),
    1354,
  );
  assert.equal(assetRegisterPage(groups, 500, 15).page, 2);
  assert.equal(assetRegisterPage([], 0, 20).page, 0);
});
