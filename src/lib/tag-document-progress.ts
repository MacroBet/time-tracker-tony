import type { ChecksheetInstance, ChecksheetResponse } from "./checksheets";
import {
  documentsForTag,
  hasModule,
  type Commissioning,
  type DocumentRequirements,
  type Level,
} from "./commissioning";
import type { ChecksheetRequirement } from "./checksheet-requirement";
import type { Task, User } from "./domain";
import { tagTemplateId } from "./tag-requirements";

type DocumentRequirement = NonNullable<DocumentRequirements[Level]>[number];
export const TAG_DOCUMENT_STATUSES = [
  "missing",
  "in-review",
  "approved",
  "returned",
  "not-applicable",
] as const;
export type TagDocumentStatus = (typeof TAG_DOCUMENT_STATUSES)[number];

export type TagDocumentCounts = {
  required: number;
  submitted: number;
  inReview: number;
  approved: number;
  optional: number;
  notApplicable: number;
  percent: number | null;
};

export type TagDocumentRow = DocumentRequirement & {
  status: TagDocumentStatus;
  sheetId?: string;
  stepId?: string;
  sourceSheetId?: string;
};

export type TagDocumentProgress = TagDocumentCounts & {
  assetId: string;
  level: Level;
  documents: TagDocumentRow[];
};

const documentPrefix = "document:";

export function tagWorkDocumentStepId(documentId: string) {
  return `${documentPrefix}${documentId}`;
}

export function isTagDocumentStep(stepId: string) {
  return /^document:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    stepId,
  );
}

export function tagDocumentChecklistId(level: Level) {
  return `fieldtrack-tag-documents:${level}`;
}

export function isTagDocumentSheet(
  sheet: Pick<ChecksheetInstance, "templateId" | "level" | "documentEvidence">,
) {
  return (
    sheet.documentEvidence === true &&
    !!sheet.level &&
    sheet.templateId === tagDocumentChecklistId(sheet.level)
  );
}

export function isTrackedTagDocumentStep(
  sheet: ChecksheetInstance,
  step: Pick<ChecksheetRequirement, "id" | "evidenceRequired">,
) {
  return (
    isTagDocumentStep(step.id) &&
    (isTagDocumentSheet(sheet) ||
      (!!step.evidenceRequired &&
        !!sheet.level &&
        !!sheet.configuredForTag &&
        sheet.templateId === tagTemplateId(sheet.level)))
  );
}

export function protectsTagDocumentHistory(
  sheet: Pick<
    ChecksheetInstance,
    "raciAssignment" | "raciApproval" | "signatures"
  >,
) {
  return !!(
    sheet.raciAssignment ||
    sheet.raciApproval ||
    sheet.signatures.length
  );
}

export function isClosedTagDocumentTask(task: Pick<Task, "cx" | "status">) {
  return (
    task.cx?.kind === "tag" &&
    (task.status === "completed" ||
      task.status === "not-applicable" ||
      task.cx.tagReview === "approved" ||
      task.cx.tagReview === "approved-comments")
  );
}

export function canWorkOnTagDocuments(
  assetId: string,
  level: Level | undefined,
  user: User,
  tasks: readonly Pick<Task, "cx" | "assignedTo">[],
) {
  return (
    user.role !== "worker" ||
    tasks.some(
      (task) =>
        task.assignedTo === user.id &&
        task.cx?.assetId === assetId &&
        (!level || !task.cx.level || task.cx.level === level),
    )
  );
}

export function canEditTagDocumentSheet(
  sheet: ChecksheetInstance,
  tasks: readonly Pick<Task, "cx" | "status">[],
) {
  return (
    isTagDocumentSheet(sheet) ||
    !!sheet.raciAssignment ||
    (!protectsTagDocumentHistory(sheet) &&
      !tasks.some(
        (task) =>
          task.cx?.assetId === sheet.assetId &&
          task.cx.level === sheet.level &&
          isClosedTagDocumentTask(task),
      ))
  );
}

export function canReviewChecksheetStep(
  sheet: ChecksheetInstance,
  step: ChecksheetRequirement,
  user: User,
) {
  if (step.verifierId) return step.verifierId === user.id;
  return (
    isTrackedTagDocumentStep(sheet, step) &&
    !protectsTagDocumentHistory(sheet) &&
    (user.role === "admin" || user.role === "manager") &&
    hasModule(user, "tasks")
  );
}

export function tagDocumentResponseStatus(
  response?: ChecksheetResponse,
): TagDocumentStatus {
  if (
    !response?.answer.trim() ||
    (response.result !== "not-applicable" && !response.evidenceId)
  )
    return "missing";
  if (response.review?.decision === "returned") return "returned";
  if (response.review?.decision !== "accepted") return "in-review";
  return response.result === "not-applicable" ? "not-applicable" : "approved";
}

export function summarizeTagDocumentSteps(sheet: ChecksheetInstance) {
  const steps = sheet.requirements.filter((step) =>
    isTrackedTagDocumentStep(sheet, step),
  );
  if (!steps.length) return undefined;
  const responses = new Map(
    sheet.responses.map((response) => [response.stepId, response]),
  );
  return {
    protected: protectsTagDocumentHistory(sheet),
    dedicated: isTagDocumentSheet(sheet),
    steps: steps.map(({ id }) => {
      const response = responses.get(id);
      return {
        id,
        status: tagDocumentResponseStatus(response),
        updatedAt: response?.review?.at ?? response?.updatedAt,
      };
    }),
  };
}

function documentPercent(required: number, approved: number, inReview: number) {
  if (!required) return null;
  if (approved === required) return 100;
  return Math.min(99, Math.ceil(((2 * approved + inReview) * 50) / required));
}

function emptyCounts(): TagDocumentCounts {
  return {
    required: 0,
    submitted: 0,
    inReview: 0,
    approved: 0,
    optional: 0,
    notApplicable: 0,
    percent: null,
  };
}

export function sumTagDocumentCounts(rows: Iterable<TagDocumentCounts>) {
  const counts = emptyCounts();
  for (const row of rows) {
    counts.required += row.required;
    counts.submitted += row.submitted;
    counts.inReview += row.inReview;
    counts.approved += row.approved;
    counts.optional += row.optional;
    counts.notApplicable += row.notApplicable;
  }
  counts.percent = documentPercent(
    counts.required,
    counts.approved,
    counts.inReview,
  );
  return counts;
}

function countDocuments(rows: readonly TagDocumentRow[]) {
  const counts = emptyCounts();
  for (const { required, status } of rows) {
    if (!required) counts.optional++;
    else if (status === "not-applicable") counts.notApplicable++;
    else {
      counts.required++;
      if (status !== "missing") counts.submitted++;
      if (status === "in-review") counts.inReview++;
      if (status === "approved") counts.approved++;
    }
  }
  counts.percent = documentPercent(
    counts.required,
    counts.approved,
    counts.inReview,
  );
  return counts;
}

type DocumentStepSource = {
  sheetId: string;
  id: string;
  status: TagDocumentStatus;
  updatedAt?: string;
  protected: boolean;
  dedicated: boolean;
};

function latestDocumentSource(
  current: DocumentStepSource | undefined,
  candidate: DocumentStepSource,
) {
  if (!current) return candidate;
  const left = Date.parse(current.updatedAt ?? "") || 0;
  const right = Date.parse(candidate.updatedAt ?? "") || 0;
  if (left !== right) return right > left ? candidate : current;
  if (current.dedicated !== candidate.dedicated)
    return candidate.dedicated ? candidate : current;
  return candidate.sheetId > current.sheetId ? candidate : current;
}

export function buildTagDocumentIndex(
  state: Pick<Commissioning, "assets" | "checksheets"> & {
    config: Pick<Commissioning["config"], "levels" | "documentRequirements">;
  },
  tasks: readonly Pick<Task, "cx" | "status">[] = [],
) {
  const configured = state.config.documentRequirements ?? {};
  const columns = (level: Level) => configured[level] ?? [];
  const assets = new Map(state.assets.map((asset) => [asset.id, asset]));
  const active = new Set(state.config.levels);
  const closedTags = new Set(
    tasks.flatMap((task) =>
      isClosedTagDocumentTask(task) && task.cx?.assetId && task.cx.level
        ? [`${task.cx.assetId}\0${task.cx.level}`]
        : [],
    ),
  );
  const sources = new Map<
    string,
    { latest?: DocumentStepSource; editable?: DocumentStepSource }
  >();
  const sourceKey = (assetId: string, level: Level, stepId: string) =>
    `${assetId}\0${level}\0${stepId}`;
  const sheets =
    active.size && [...active].some((level) => columns(level).length)
      ? (state.checksheets?.summaries ??
        state.checksheets?.sheets
          .filter(
            (sheet) =>
              sheet.level &&
              active.has(sheet.level) &&
              columns(sheet.level).length,
          )
          .map((sheet) => ({
            id: sheet.id,
            assetId: sheet.assetId,
            level: sheet.level,
            documents: summarizeTagDocumentSteps(sheet),
          })) ??
        [])
      : [];

  for (const sheet of sheets) {
    if (!sheet.level || !sheet.documents || !columns(sheet.level).length)
      continue;
    for (const step of sheet.documents.steps) {
      const key = sourceKey(sheet.assetId, sheet.level, step.id);
      const candidate = {
        ...step,
        sheetId: sheet.id,
        dedicated: sheet.documents.dedicated,
        protected:
          sheet.documents.protected ||
          (!sheet.documents.dedicated &&
            closedTags.has(`${sheet.assetId}\0${sheet.level}`)),
      };
      const entry = sources.get(key) ?? {};
      entry.latest = latestDocumentSource(entry.latest, candidate);
      if (!candidate.protected)
        entry.editable = latestDocumentSource(entry.editable, candidate);
      sources.set(key, entry);
    }
  }

  const tags = new Map<string, TagDocumentProgress | undefined>();
  const forTag = (assetId: string, level: Level) => {
    const key = `${assetId}\0${level}`;
    if (tags.has(key)) return tags.get(key);
    const asset = assets.get(assetId);
    if (!active.has(level) || !asset?.levels.includes(level)) return undefined;
    const requirements = documentsForTag(configured, level, asset.phase);
    const docRows: TagDocumentRow[] = requirements.map((doc) => {
      const id = tagWorkDocumentStepId(doc.id);
      const { latest, editable } =
        sources.get(sourceKey(assetId, level, id)) ?? {};
      const status = latest?.status ?? "missing";
      const opened =
        status === "approved" || status === "not-applicable"
          ? latest
          : editable;
      return {
        ...doc,
        status,
        sheetId: opened?.sheetId,
        stepId: opened?.id,
        sourceSheetId: latest?.updatedAt ? latest.sheetId : undefined,
      };
    });
    const result = docRows.length
      ? { assetId, level, documents: docRows, ...countDocuments(docRows) }
      : undefined;
    tags.set(key, result);
    return result;
  };
  const forAsset = (assetId: string) => {
    const rows = assets.get(assetId)?.levels.flatMap((level) => {
      const row = forTag(assetId, level);
      return row ? [row] : [];
    });
    return rows?.length ? sumTagDocumentCounts(rows) : undefined;
  };
  return { columns, forTag, forAsset };
}
