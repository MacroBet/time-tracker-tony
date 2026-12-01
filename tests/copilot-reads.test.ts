import test from "node:test";
import assert from "node:assert/strict";
import { savedProjectBriefing } from "../src/lib/copilot-briefing";
import {
  buildProjectProgress,
  projectProgressPopulation,
} from "../src/lib/project-progress";
import { DEMO_RICH_PROJECT } from "../src/lib/demo-showcase";
import { createDemoData } from "../src/lib/demo-data";

import {
  parseCopilotReadCommand,
  searchSavedSchedule,
  savedScheduleSearchReply,
  savedLookaheadReply,
  savedReportReadinessReply,
  matchesSavedScheduleQuery,
} from "../src/lib/copilot-reads";
import {
  indexSourceProgramme,
  querySourceProgrammeIndex,
  type SourceProgramme,
} from "../src/lib/programme-source";
import { commissioning } from "../src/lib/commissioning";
import { scheduleRegister } from "../src/lib/schedule-register";
import { emptyData } from "../src/lib/domain";
import { buildProjectReport } from "../src/lib/project-reports";
import { buildReportReadiness } from "../src/lib/report-readiness";
const now = new Date("2026-11-16T12:00:00Z");
test("briefing uses recorded approvals, passing tests and open issues and links to the same project", () => {
  for (const text of [
    "Brief me on this project",
    "Give me the commissioning briefing.",
    "Brief me",
  ])
    assert.deepEqual(parseCopilotReadCommand(text), {
      kind: "project-briefing",
    });
  for (const text of [
    "Brief me and approve all tags",
    "Brief me on the other project",
    "Only brief me about Zone A",
  ])
    assert.equal(parseCopilotReadCommand(text), undefined);
  const asOf = "2026-12-01",
    data = createDemoData(new Date(asOf + "T12:00:00Z"), { showcase: true });
  const project = data.projects.find((p) => p.id === DEMO_RICH_PROJECT)!;
  const state = commissioning(project);
  const progress = buildProjectProgress(projectProgressPopulation(state), asOf);
  const summary = {
    asOf,
    matching: 100,
    total: 100,
    completed: 32,
    late: 30,
    version: state.version,
    areas: [],
    hasOriginal: false,
    l3: { yes: 0, no: 0, unknown: 100 },
    milestones: {},
  };
  const brief = savedProjectBriefing(
    project,
    data.tasks,
    { summary, progress },
    true,
  );
  assert.match(brief, /14 of 90 required tags recorded as approved/);
  assert.match(brief, /tag without recorded approval \(tests passed\)/);
  assert.match(brief, /Tests passed for 38/);
  assert.match(brief, /5 open and 3 closed/);
  assert.match(brief, /\b42 percentage points behind plan/);
  assert.match(brief, /attention=late/);
  assert.match(brief, /issueStatus=open/);
  for (const match of brief.matchAll(/\]\((\/[^)]+)\)/g))
    assert.equal(
      new URL(match[1], "https://example.test").searchParams.get("projectId"),
      project.id,
    );
  const partial = savedProjectBriefing(
    project,
    data.tasks,
    {
      summary,
      progress: {
        ...progress,
        actualCoveragePartial: true,
        completedWithoutActualDate: 1,
      },
    },
    false,
  );
  assert.match(partial, /1 completed activity lacks an actual finish date/);
  assert.doesNotMatch(
    partial,
    /behind plan|ahead of plan|on plan|view=schedule/,
  );
  const asset = state.assets[0];
  const level = state.config.levels[0];
  const legacy = savedProjectBriefing(
    {
      ...project,
      commissioning: {
        ...state,
        checksheets: undefined,
        assets: [{ ...asset, levels: [level] }],
      },
    },
    [
      {
        ...data.tasks[0],
        projectId: project.id,
        status: "completed",
        cx: { kind: "tag", assetId: asset.id, level, result: "untested" },
      },
    ],
    { summary, progress },
    true,
  );
  assert.match(
    legacy,
    /1 of 1 required tag recorded as approved\. Tests passed for 0/,
  );
  assert.match(
    legacy,
    /1 completed legacy task without a recorded approval review/,
  );
  assert.doesNotMatch(legacy, /signed off|sign-off|unsigned/i);
});
test("import reviews have an exact read-only grammar and do not turn repair requests into reads", () => {
  for (const text of [
    "Review the import",
    "Check my project import",
    "Show me missing report criteria",
    "Check report readiness",
  ])
    assert.deepEqual(parseCopilotReadCommand(text, now), {
      kind: "report-readiness",
    });
  for (const text of [
    "Review the import and fill all blanks",
    "Don't check the import",
    'Example: "Review the import"',
    "Why does the import need review?",
  ])
    assert.equal(parseCopilotReadCommand(text, now), undefined, text);
});
test("saved import review replies describe prerequisites and remedies without inventing data or claiming AI", () => {
  const data = structuredClone(emptyData);
  data.projects.push({
    id: "synthetic",
    name: "Synthetic",
    companyId: "company",
    location: "Local only",
    commissioning: commissioning(),
  });
  const before = JSON.stringify(data);
  const result = buildReportReadiness(data, "synthetic", undefined, { now });
  const reply = savedReportReadinessReply(result);
  assert.match(reply, /Saved import review · no AI generation/);
  assert.match(
    reply,
    /does not create equipment, tag applicability, checksheets or supplier mappings/,
  );
  assert.match(reply, /read-only review/);
  assert.match(reply, /Tag/);
  result.summary.activities = null;
  assert.match(
    savedReportReadinessReply(result),
    /complete Schedule activity count is unavailable/,
  );
  assert.equal(JSON.stringify(data), before);
});
function source(count = 16969) {
  const fields = [
    "task_id",
    "task_code",
    "task_name",
    "status_code",
    "restart_date",
    "reend_date",
    "act_end_date",
    "target_end_date",
  ];
  return indexSourceProgramme({
    format: "p6-xer-v1",
    source: {
      fileName: "synthetic.xer",
      sha256: "a".repeat(64),
      encoding: "utf-8",
      header: "synthetic",
    },
    tables: {
      TASK: {
        fields,
        rows: Array.from({ length: count }, (_, i) => [
          String(i),
          `ACT-${i}`,
          i === count - 1
            ? "Commission CHILLERS"
            : i === count - 2
              ? "Inspect chiller"
              : `Other activity ${i}`,
          "TK_NotStart",
          i % 2 ? "2026-11-29" : "2026-11-16",
          "2026-11-29",
          "",
          "2026-11-29",
        ]),
        lines: Array.from({ length: count }, (_, i) => i + 2),
      },
    },
  } as SourceProgramme);
}
test("the two documented read requests have a bounded explicit grammar; ambiguous or write requests stay with the real provider", () => {
  assert.deepEqual(
    parseCopilotReadCommand("Show me the next two weeks look ahead.", now),
    { kind: "lookahead", from: "2026-11-16" },
  );
  assert.deepEqual(
    parseCopilotReadCommand("Show me all chillers on the schedule.", now),
    { kind: "schedule-search", query: "chillers" },
  );
  for (const text of [
    "Next 2 weeks",
    "Show the two-week lookahead",
    "Lookahead for the next two weeks",
    "Mostrami le prossime due settimane",
  ])
    assert.equal(parseCopilotReadCommand(text, now)?.kind, "lookahead", text);
  for (const text of [
    'Example: "Show me the next two weeks look ahead."',
    "Don't show me the next two weeks look ahead",
    "Show me the next two weeks look ahead and move it to Friday",
    "Show me the next two weeks look ahead for Supplier A",
    "Show me all chillers and pumps on the schedule",
    "Show me all chillers only on the schedule",
    "Show me all change deadlines on the schedule",
    "Delete all chillers on the schedule",
    "Show me all chillers on the schedule then confirm",
    "Show me all chillers on the schedule for next month",
    "How does the two week lookahead work?",
    "Show me overdue activities on the schedule",
    "Show me late work on the schedule",
    "Show me critical activities on the schedule",
    "Show me completed tasks on the schedule",
    "Show me tomorrow on the schedule",
    "Show me November 2026 on the schedule",
    "Show me active activities on the schedule",
    "Show me missing suppliers on the schedule",
    "Show me all chillers in assets",
  ])
    assert.equal(parseCopilotReadCommand(text, now), undefined, text);
});
test("Schedule search scans all 16969 records beyond visible pages; chiller singular/plural yield the same exact set and bounded links", () => {
  const index = source();
  const singular = searchSavedSchedule(index, "p", 4, {
    query: "chiller",
    limit: 1,
  });
  const plural = searchSavedSchedule(index, "p", 4, {
    query: "CHILLERS",
    limit: 20,
  });
  assert.equal(singular.population, 16969);
  assert.equal(singular.total, 2);
  assert.equal(singular.records.length, 1);
  assert.equal(singular.nextOffset, 1);
  assert.equal(plural.total, 2);
  assert.equal(plural.records.length, 2);
  assert.equal(plural.records[0].activityId, "ACT-16967");
  assert.equal(singular.sourceSha256, "a".repeat(64));
  assert.equal(singular.projectVersion, 4);
  for (const row of plural.records) {
    const params = new URL(row.href, "https://local.test").searchParams;
    assert.equal(params.get("activity"), row.internalId);
    assert.equal(
      params.get("focus"),
      "source:" + index.summary.sha256 + ":" + row.internalId,
    );
    assert.deepEqual(
      querySourceProgrammeIndex(index, {
        focus: params.get("focus")!,
      }).activities.map((r) => r.internalId),
      [row.internalId],
    );
  }
  const q = new URL(plural.href, "https://local.test").searchParams.get("q")!;
  const page = querySourceProgrammeIndex(index, { q });
  assert.equal(page.total, plural.total);
  assert.deepEqual(
    page.activities.map((row) => row.internalId),
    plural.records.map((row) => row.internalId),
  );
  const second = searchSavedSchedule(index, "p", 4, {
    query: "chillers",
    offset: 1,
    limit: 1,
  });
  assert.equal(second.total, 2);
  assert.equal(second.nextOffset, null);
  assert.equal(second.records[0].internalId, plural.records[1].internalId);
  assert(
    singular.records.every(
      (row) =>
        new URL(row.href, "https://local.test").searchParams.get(
          "projectId",
        ) === "p",
    ),
  );
  const text = savedScheduleSearchReply(singular);
  assert(text.includes("no AI generation"));
  assert(text.includes("Showing 1"));
  assert(text.includes("separate populations"));
});
test("individual Schedule links focus on one exact managed identity while the aggregate retains substring matches", () => {
  const index = scheduleRegister({
    ...commissioning(),
    schedule: [
      { activityId: "P-1", name: "Valve witness" },
      { activityId: "P-10", name: "Witness extension" },
    ],
  });
  const projectId = "project & 1";
  const result = searchSavedSchedule(index, projectId, 5, { query: "P-1" });
  const aggregate = new URL(result.href, "https://local.test").searchParams;
  assert.equal(aggregate.get("q"), "p-1");
  assert.equal(
    querySourceProgrammeIndex(index, { q: aggregate.get("q")! }).total,
    2,
  );
  assert.deepEqual(
    result.records.map((r) => r.activityId),
    ["P-1", "P-10"],
  );
  for (const row of result.records) {
    const params = new URL(row.href, "https://local.test").searchParams;
    assert.equal(params.get("projectId"), projectId);
    assert.equal(params.get("focus"), "managed:" + row.activityId);
    assert.deepEqual(
      querySourceProgrammeIndex(index, {
        focus: params.get("focus")!,
      }).activities.map((r) => r.activityId),
      [row.activityId],
    );
  }
  const single = searchSavedSchedule(index, projectId, 5, {
    query: "Valve witness",
  });
  const reply = savedScheduleSearchReply(single);
  assert(
    reply.includes(
      "[Open this Schedule record](" + single.records[0].href + ")",
    ),
  );
  assert(
    reply.includes("[open matching Schedule activities](" + single.href + ")"),
  );
});
test("empty Schedule search distinguishes zero matching activity names from empty equipment inventory", () => {
  const result = searchSavedSchedule(source(80), "p", 1, {
    query: "no-matching-name",
  });
  assert.equal(result.total, 0);
  assert.equal(result.population, 80);
  assert(
    savedScheduleSearchReply(result).includes(
      "does not establish that no such equipment exists",
    ),
  );
});
test("Schedule destination and assistant share literal ID/name matching, including internal aliases, without matching across unrelated fields", () => {
  const index = source(3);
  index.activities[0].activityId = "ALIAS-12";
  index.activities[0].name = "Inspect pumps";
  for (const query of [
    "0",
    "ALIAS-12",
    "pumps",
    "ALIAS-12 Inspect",
    "chillers",
  ]) {
    const result = searchSavedSchedule(index, "p", 1, { query });
    const displayed = querySourceProgrammeIndex(index, { q: query });
    assert.equal(displayed.total, result.total, query);
    assert.deepEqual(
      displayed.activities.map((row) => row.internalId),
      result.records.map((row) => row.internalId),
      query,
    );
  }
  assert.equal(
    matchesSavedScheduleQuery(index.activities[0], "ALIAS-12 Inspect"),
    false,
  );
});
test("a saved lookahead reply matches the deterministic report window/total, preserves missing mappings and explicitly labels zero", () => {
  const state = {
    ...commissioning(),
    schedule: [
      { activityId: "undated", name: "Undated" },
      {
        activityId: "old",
        name: "Overdue",
        start: "2026-01-01",
        finish: "2026-01-02",
      },
    ],
  };
  const data = {
    ...structuredClone(emptyData),
    projects: [
      {
        id: "p",
        name: "Local",
        location: "",
        companyId: "c",
        commissioning: state,
      },
    ],
  };
  const report = buildProjectReport(
    data,
    "p",
    { report: "lookahead" },
    { now },
  );
  assert.equal(report.total, 0);
  assert.equal(report.coverage.undatedActivities, 1);
  assert.equal(report.coverage.overdueActivities, 1);
  const text = savedLookaheadReply(report);
  assert(text.includes("2026-11-16–2026-11-29"));
  assert(text.includes("0 matching saved activities"));
  assert(text.includes("does not mean the project has no work"));
  assert(text.includes("1 undated and 1 open overdue"));
  const complete = buildProjectReport(
    data,
    "p",
    { report: "lookahead" },
    { now, sourceIndex: source() },
  );
  assert.equal(complete.coverage.activities, 16971);
  assert.equal(complete.total, 16969);
  assert.equal(complete.rows.length, 20);
  assert.equal(complete.coverage.activitiesWithoutAssetLinks, 16969);
  assert.equal(complete.coverage.activitiesMissingVendor, 16969);
  assert(
    savedLookaheadReply(complete).includes("16969 matching saved activities"),
  );
});
