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
  const reviewProgress = { approved: 0, inReview: 0, waived: 0 };
  let latestOutcome: string | undefined;
  for (const step of sheet.requirements) {
    if (documentIds?.has(step.id)) continue;
    const response = answers.get(step.id);
    const hasAnswer = !!response?.answer.trim();
    if (hasAnswer) answered++;
    if (!step.required) continue;
    required++;
    if (response && hasAnswer) {
      requiredAnswered++;
      if (
        response.review?.decision !== "returned" &&
        (!step.evidenceRequired ||
          response.evidenceId ||
          response.result === "not-applicable")
      ) {
        if (response.review?.decision === "accepted") {
          if (response.result === "not-applicable") reviewProgress.waived++;
          else reviewProgress.approved++;
        } else if (step.verifierId) reviewProgress.inReview++;
        else if (
          response.result === "not-applicable" &&
          !(sheet.raciAssignment && step.verificationRole)
        )
          reviewProgress.waived++;
      }
    }
    if (response?.result === "not-applicable") notApplicable++;
    else if (response?.result === "passed" && hasAnswer) passed++;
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
    ...(sheet.level && { reviewProgress }),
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
