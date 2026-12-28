import { actorLabel, requirePermission } from '../../services/accessControl';

export const REDACTION_REVIEW_STATES = Object.freeze([
  'draft',
  'pending-review',
  'approved-for-publication',
  'needs-correction',
  'rejected',
]);

export const REDACTION_RETENTION_HOURS = 24;

export function summarizeFindingCategories(findings = []) {
  const counts = {};
  for (const finding of findings) {
    const key = String(finding.category || 'unknown');
    counts[key] = (counts[key] || 0) + 1;
  }
  return counts;
}

export function createRedactionDraft(input, id = 'redaction-draft-' + Date.now()) {
  if (!input?.sourceId) return { ok: false, error: 'A source provenance record is required.' };
  if (!String(input?.redactedText || '').trim()) return { ok: false, error: 'Redacted text is required.' };
  if (Object.prototype.hasOwnProperty.call(input, 'originalText')) {
    return { ok: false, error: 'Original source text must never be included in the review record.' };
  }
  if (!Array.isArray(input?.findings)) return { ok: false, error: 'Redaction findings are required.' };
  const counts = summarizeFindingCategories(input.findings);
  return {
    ok: true,
    draft: {
      id,
      sourceId: input.sourceId,
      redactedText: input.redactedText,
      redactionSummary: {
        total: input.findings.length,
        categories: counts,
        policyVersion: input.policyVersion || 'unknown',
      },
      submitter: String(input.submitter || 'Anonymous submitter').slice(0, 80),
      status: 'pending-review',
      revision: 1,
      submittedAt: new Date().toISOString(),
      reviewHistory: [],
      correctionRequests: [],
      publicationStatus: 'not-published',
    },
  };
}

export function reviewRedactionDraft(draft, decision, reason) {
  requirePermission('grievanceRedaction.review');
  if (!draft?.id) return { ok: false, error: 'Redaction draft not found.' };
  if (!['approved-for-publication', 'needs-correction', 'rejected'].includes(decision)) {
    return { ok: false, error: 'Choose a supported review decision.' };
  }
  if (!String(reason || '').trim()) return { ok: false, error: 'A review reason is required.' };
  const entry = {
    decision,
    reason: String(reason).trim().slice(0, 800),
    reviewer: actorLabel(),
    reviewedAt: new Date().toISOString(),
    revisionReviewed: draft.revision,
  };
  return {
    ok: true,
    draft: {
      ...draft,
      status: decision,
      publicationStatus: decision === 'approved-for-publication' ? 'approved-not-published' : 'not-published',
      reviewHistory: [...(draft.reviewHistory || []), entry],
      updatedAt: new Date().toISOString(),
    },
  };
}

export function createCorrectionAppeal(draft, input, id = 'redaction-correction-' + Date.now()) {
  if (!draft?.id) return { ok: false, error: 'Choose a redaction draft.' };
  if (!input?.reason?.trim() || input.reason.length > 500) return { ok: false, error: 'Enter a correction reason of 500 characters or fewer.' };
  if (!['missed-private-data', 'over-redaction', 'source-correction', 'other'].includes(input.category)) {
    return { ok: false, error: 'Choose a correction category.' };
  }
  return {
    ok: true,
    appeal: {
      id,
      draftId: draft.id,
      category: input.category,
      reason: input.reason.trim(),
      status: 'pending-review',
      submittedAt: new Date().toISOString(),
      resolutionHistory: [],
    },
  };
}

export function resolveCorrectionAppeal(appeal, decision, reason) {
  requirePermission('grievanceRedaction.review');
  if (!appeal?.id) return { ok: false, error: 'Correction request not found.' };
  if (!['accepted', 'declined', 'more-information-needed'].includes(decision)) {
    return { ok: false, error: 'Choose a supported correction decision.' };
  }
  if (!String(reason || '').trim()) return { ok: false, error: 'A correction decision reason is required.' };
  const entry = {
    decision,
    reason: String(reason).trim().slice(0, 500),
    reviewer: actorLabel(),
    resolvedAt: new Date().toISOString(),
  };
  return {
    ok: true,
    appeal: {
      ...appeal,
      status: decision,
      resolutionHistory: [...(appeal.resolutionHistory || []), entry],
    },
  };
}

export function canPublishRedactionDraft(draft) {
  return Boolean(
    draft
    && draft.status === 'approved-for-publication'
    && draft.publicationStatus === 'approved-not-published'
    && draft.reviewHistory?.some((entry) => entry.decision === 'approved-for-publication')
  );
}

export function buildRedactionAuditExport(draft, source) {
  if (!draft?.id) return { ok: false, error: 'Redaction draft not found.' };
  return {
    ok: true,
    export: {
      schemaVersion: '1.0',
      exportedAt: new Date().toISOString(),
      draftId: draft.id,
      source: source ? {
        portalName: source.portalName,
        jurisdiction: source.jurisdiction,
        sourceType: source.sourceType,
        sourceUrl: source.sourceUrl,
        effectiveFrom: source.effectiveFrom,
        effectiveTo: source.effectiveTo,
        lastVerifiedAt: source.lastVerifiedAt,
        sourceVersion: source.sourceVersion,
      } : null,
      status: draft.status,
      publicationStatus: draft.publicationStatus,
      revision: draft.revision,
      redactionSummary: draft.redactionSummary,
      reviewHistory: (draft.reviewHistory || []).map((entry) => ({
        decision: entry.decision,
        reason: entry.reason,
        reviewer: entry.reviewer,
        reviewedAt: entry.reviewedAt,
        revisionReviewed: entry.revisionReviewed,
      })),
      correctionRequests: (draft.correctionRequests || []).map((item) => ({
        id: item.id,
        category: item.category,
        reason: item.reason,
        status: item.status,
        submittedAt: item.submittedAt,
      })),
      privacy: {
        originalTextIncluded: false,
        detectedValuesIncluded: false,
        redactedTextIncluded: false,
      },
    },
  };
}

export function getRetentionState(createdAt, now = Date.now()) {
  const created = Date.parse(createdAt || '');
  if (!Number.isFinite(created)) return { expired: true, status: 'invalid', label: 'Retention timestamp invalid' };
  const ageHours = (now - created) / 3600000;
  if (ageHours < 0) return { expired: true, status: 'invalid', label: 'Creation timestamp is in the future' };
  if (ageHours > REDACTION_RETENTION_HOURS) return { expired: true, status: 'expired', label: 'Session retention period elapsed' };
  return { expired: false, status: 'active', label: 'Session remains in page memory', ageHours };
}

export function clearRedactionWorkspace() {
  return {
    sourceText: '',
    findings: [],
    customTerms: [],
    redactedText: '',
    draft: null,
    source: null,
    correctionRequests: [],
    auditEvents: [],
    createdAt: new Date().toISOString(),
  };
}

export function createLocalAuditEvent(action, details = {}) {
  return {
    id: 'redaction-audit-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8),
    action,
    actor: String(details.actor || 'Current session user').slice(0, 80),
    occurredAt: new Date().toISOString(),
    findingCount: Number.isFinite(details.findingCount) ? details.findingCount : 0,
    categories: Array.isArray(details.categories) ? [...new Set(details.categories)] : [],
    sourceId: details.sourceId || null,
  };
}

export function buildAuditEventExport(events = []) {
  return {
    schemaVersion: '1.0',
    exportedAt: new Date().toISOString(),
    events: events.map((event) => ({
      action: event.action,
      actor: event.actor,
      occurredAt: event.occurredAt,
      findingCount: event.findingCount,
      categories: event.categories,
      sourceId: event.sourceId,
    })),
    privacy: {
      sourceTextIncluded: false,
      detectedValuesIncluded: false,
      originalDocumentsIncluded: false,
    },
  };
}
