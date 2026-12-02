import type { ChecksheetInstance, ProjectChecksheetState } from "./checksheets";
import { summarizeTagDocumentSteps } from "./tag-document-progress";

export function summarizeChecksheet(sheet: ChecksheetInstance) {
  const documents = summarizeTagDocumentSteps(sheet);
  const documentIds =
    documents && new Set(documents.steps.map((step) => step.id));
  const answers = new Map(
    sheet.responses.map((response) => [response.stepId, response]),
  );
  let required = 0,
    notApplicable = 0,
    passed = 0,
    answered = 0,
    requiredAnswered = 0;
  let latestOutcome: string | undefined;
  for (const step of sheet.requirements) {
    if (documentIds?.has(step.id)) continue;
    const response = answers.get(step.id);
    if (response?.answer.trim()) answered++;
    if (!step.required) continue;
    required++;
    if (response?.answer.trim()) requiredAnswered++;
    if (response?.result === "not-applicable") notApplicable++;
    else if (response?.result === "passed" && response.answer.trim()) passed++;
    else continue;
    if (
      Number.isFinite(Date.parse(response.updatedAt)) &&
      (!latestOutcome || response.updatedAt > latestOutcome)
    )
      latestOutcome = response.updatedAt;
  }
  return {
    id: sheet.id,
    assetId: sheet.assetId,
    level: sheet.level,
    total: sheet.requirements.length - (documentIds?.size ?? 0),
    required,
    notApplicable,
    passed,
    answered,
    requiredAnswered,
    latestOutcome,
    ...(sheet.raciAssignment
      ? {
          raci: {
            sheetId: sheet.id,
            started: sheet.responses.some((r) => !!r.answer.trim()),
            approvedAt: sheet.raciApproval?.at,
          },
        }
      : {}),
    activeSignatures: sheet.signatures.filter(
      (signature) => !signature.invalidatedAt,
    ).length,
    ...(documents && { documents }),
  };
}

export function checksheetSummaries(
  state?: ProjectChecksheetState,
  assetId?: string,
) {
  const visible = (sheet: { assetId: string }) =>
    !assetId || sheet.assetId === assetId;
  return (
    state?.summaries?.filter(visible) ??
    state?.sheets.filter(visible).map(summarizeChecksheet) ??
    []
  );
}

export function linkedWorks(state?: ProjectChecksheetState) {
  return state?.workLinks ?? state?.worksToGo ?? [];
}
