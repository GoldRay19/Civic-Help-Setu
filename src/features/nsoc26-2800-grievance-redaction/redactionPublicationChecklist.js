import { scanForSensitiveInformation } from './redactionPolicy';
import { canPublishRedactionDraft } from './redactionReviewWorkflow';
import { getSourceFreshness } from './redactionSourceRegistry';

export const PUBLICATION_CHECKLIST = Object.freeze([
  'Confirm the source authority, jurisdiction and effective date.',
  'Check whether the source is current and whether a newer notice supersedes it.',
  'Review every detected high-confidence identifier and every contextual match.',
  'Manually inspect the complete redacted text for names, indirect identifiers and contextual clues.',
  'Run a second scan on the redacted output and resolve every remaining finding.',
  'Confirm that public-interest facts and allegations have not been removed unnecessarily.',
  'Confirm the draft has an explicit human approval decision and remains unpublished until the portal operator publishes it.',
  'Export only redacted output and non-sensitive audit metadata.',
]);

export function validateRedactedOutput(text) {
  const residualFindings = scanForSensitiveInformation(text || '');
  return {
    ok: residualFindings.length === 0,
    residualFindings,
    count: residualFindings.length,
    message: residualFindings.length
      ? 'The second scan found possible identifiers in the redacted output. Review again before publication.'
      : 'The second scan found no supported patterns. Human review is still required.',
  };
}

export function validatePublicationReadiness(input) {
  const issues = [];
  if (!input?.draft || !canPublishRedactionDraft(input.draft)) issues.push('A human reviewer has not approved this draft for publication.');
  if (input?.draft?.correctionRequests?.some((item) => item.status !== 'declined')) issues.push('Correction requests remain open or require a revised draft and fresh review.');
  const sourceState = getSourceFreshness(input?.source, input?.selectedDate);
  if (sourceState.status !== 'current') issues.push('Source provenance is not current and effective for the selected date.');
  if (input?.sourceSuperseded) issues.push('The selected source was marked superseded in the source-conflict review. Select a current source version.');
  if (!input?.manualReviewCompleted) issues.push('A human has not confirmed the complete redacted text.');
  if (!input?.reviewerChecklistCompleted) issues.push('The pre-publication checklist is incomplete.');
  if (!String(input?.redactedText || '').trim()) issues.push('Redacted output is empty.');
  const residual = validateRedactedOutput(input?.redactedText || '');
  if (!residual.ok) issues.push(residual.message);
  if (input?.unresolvedSourceConflicts > 0) issues.push('Source version conflicts remain unresolved.');
  if (input?.unreviewedFindings > 0) issues.push('Some detection findings have not been reviewed.');
  return {
    ready: issues.length === 0,
    issues,
    sourceState,
    residualScan: residual,
    status: issues.length === 0 ? 'ready-for-portal-operator' : 'blocked-pending-review',
  };
}

export function createPublicationPackage(input) {
  const readiness = validatePublicationReadiness(input);
  if (!readiness.ready) return { ok: false, readiness };
  return {
    ok: true,
    package: {
      schemaVersion: '1.0',
      preparedAt: new Date().toISOString(),
      draftId: input.draft.id,
      redactedText: input.redactedText,
      sourceProvenance: {
        portalName: input.source.portalName,
        jurisdiction: input.source.jurisdiction,
        sourceUrl: input.source.sourceUrl,
        effectiveFrom: input.source.effectiveFrom,
        effectiveTo: input.source.effectiveTo,
        lastVerifiedAt: input.source.lastVerifiedAt,
      },
      reviewer: input.draft.reviewHistory[input.draft.reviewHistory.length - 1],
      publicationState: 'prepared-not-published',
      residualPatternCount: 0,
      originalTextIncluded: false,
    },
  };
}

export function getPublicationBoundaryNotice() {
  return 'Approval in this tool only marks a redacted draft as ready for the portal operator. It does not publish content, submit a grievance or change the official record.';
}
