/**
 * Pure domain engine for the University Migration Certificate Inter-State
 * Recognition Checklist (#6097).
 *
 * Keeps filtering, transition checklist generation, provenance-aware printable
 * exports, permission-gated amendments, review flags, and resilient sync
 * state handling fully testable without DOM APIs.
 */

import { EVIDENCE_CHECKLIST_ITEMS } from './catalog.js';
import {
  JURISDICTION_LABELS,
  PERMISSIONS,
  RECORD_LAYERS,
  VERIFICATION_STATUS_LABELS,
  appendAuditEntry,
  checkJurisdictionSeparation,
  createReviewerNote,
  evaluateRecordHealth,
  findDuplicateRecords,
  hasPermission,
  normalizeText,
  resolveRole,
  validateRuleRecord,
} from './schemas.js';

/**
 * Enriches each rule record with live freshness, validation, and health flags.
 */
export function evaluateCatalog(records = [], now = new Date()) {
  return records.map((record) => ({
    ...record,
    health: evaluateRecordHealth(record, now),
  }));
}

/**
 * Filters evaluated rules while keeping jurisdiction tiers and superseded history explicit.
 */
export function filterRules(evaluatedRecords = [], filters = {}) {
  const {
    jurisdictionLevel = 'all',
    verificationStatus = 'all',
    sourceTier = 'all',
    transitionType = 'all',
    query = '',
    includeSuperseded = false,
  } = filters;

  const q = normalizeText(query);

  return evaluatedRecords.filter((record) => {
    const effective = record.health?.effectiveStatus || record.verificationStatus;
    if (!includeSuperseded && effective === 'superseded' && verificationStatus !== 'superseded') {
      return false;
    }
    if (jurisdictionLevel !== 'all' && record.jurisdictionLevel !== jurisdictionLevel) {
      return false;
    }
    if (
      verificationStatus !== 'all' &&
      effective !== verificationStatus &&
      !(record.health?.flags || []).includes(verificationStatus)
    ) {
      return false;
    }
    if (sourceTier !== 'all' && record.sourceTier !== sourceTier) {
      return false;
    }
    if (
      transitionType !== 'all' &&
      Array.isArray(record.transitionTypes) &&
      !record.transitionTypes.includes(transitionType)
    ) {
      return false;
    }
    if (q) {
      const haystack = normalizeText(
        [
          record.title,
          record.issuingAuthority,
          record.jurisdictionName,
          record.certificateType,
          record.programmeScope,
          record.summary,
          record.plainLanguage,
        ].join(' ')
      );
      if (!haystack.includes(q)) return false;
    }
    return true;
  });
}

/**
 * Builds the guided evidence checklist grouped by required / conditional / optional
 * for the selected transition type, plus progress stats and jurisdiction buckets.
 */
export function buildTransitionChecklist({
  evaluatedRecords = [],
  transitionType = 'inter_state_university',
  checkedIds = [],
  fromState = '',
  toState = '',
}) {
  const applicableEvidence = EVIDENCE_CHECKLIST_ITEMS.filter(
    (item) => item.transitions.includes(transitionType)
  );
  const groupedEvidence = {
    required: applicableEvidence.filter((item) => item.requirement === 'required'),
    conditional: applicableEvidence.filter((item) => item.requirement === 'conditional'),
    optional: applicableEvidence.filter((item) => item.requirement === 'optional'),
  };

  const checkedSet = new Set(checkedIds);
  const totalCount = applicableEvidence.length;
  const completedCount = applicableEvidence.filter((item) => checkedSet.has(item.id)).length;
  const requiredCompletedCount = groupedEvidence.required.filter((item) => checkedSet.has(item.id)).length;
  const requiredTotalCount = groupedEvidence.required.length;

  const matchingRules = filterRules(evaluatedRecords, {
    transitionType,
    includeSuperseded: false,
  });

  const jurisdictionView = checkJurisdictionSeparation(matchingRules);
  const crossState =
    Boolean(fromState.trim()) &&
    Boolean(toState.trim()) &&
    normalizeText(fromState) !== normalizeText(toState);

  return {
    applicableEvidence,
    groupedEvidence,
    progress: {
      totalCount,
      completedCount,
      percent: totalCount ? Math.round((completedCount / totalCount) * 100) : 0,
      requiredCompletedCount,
      requiredTotalCount,
      requiredPercent: requiredTotalCount
        ? Math.round((requiredCompletedCount / requiredTotalCount) * 100)
        : 0,
    },
    jurisdictionView,
    crossState,
  };
}

/**
 * Submits a reviewer note / review flag against a public record without altering official fields.
 */
export function submitReviewFlag({ role, records = [], auditHistory = [], recordId, noteText, flagType = 'needs_reverification', now = new Date() }) {
  const resolvedRole = resolveRole(role);
  if (!hasPermission(resolvedRole, PERMISSIONS.SUBMIT_REVIEW_FLAG)) {
    return { ok: false, error: 'Insufficient permission to submit a review flag.' };
  }

  const target = records.find((r) => r.id === recordId);
  if (!target) {
    return { ok: false, error: 'Target record not found.' };
  }

  const created = createReviewerNote({
    role: resolvedRole,
    authorLabel: resolvedRole === 'reviewer' || resolvedRole === 'editor' ? 'Editorial Reviewer' : 'Citizen Flag',
    note: noteText,
    statusFlag: flagType,
    now,
  });
  if (!created.ok) return created;

  const nextRecords = records.map((r) =>
    r.id === recordId
      ? {
          ...r,
          reviewerNotes: [created.note, ...(r.reviewerNotes || [])],
        }
      : r
  );

  const nextAudit = appendAuditEntry(
    auditHistory,
    {
      actorRole: resolvedRole,
      action: 'review_note_added',
      recordId,
      summary: `Flagged (${flagType}): ${created.note.text}`,
      before: { noteCount: (target.reviewerNotes || []).length },
      after: { noteCount: (target.reviewerNotes || []).length + 1, statusFlag: flagType },
    },
    now
  );

  return {
    ok: true,
    records: nextRecords,
    auditHistory: nextAudit,
    note: created.note,
  };
}

/**
 * Validates and proposes a public rule amendment with duplicate checks,
 * version-history preservation, and append-only audit logging.
 */
export function applyPublicRuleAmendment({
  role,
  records = [],
  auditHistory = [],
  candidate,
  changeSummary = 'Amended published reference',
  now = new Date(),
}) {
  const resolvedRole = resolveRole(role);
  if (!hasPermission(resolvedRole, PERMISSIONS.AMEND_PUBLIC_RECORD)) {
    return {
      ok: false,
      error: `Role "${resolvedRole}" cannot amend public records. Switch to Editor role for the client-side preview (server-verified auth required in production).`,
    };
  }

  const validation = validateRuleRecord(candidate);
  if (!validation.valid) {
    return {
      ok: false,
      error: 'Validation failed before publishing amendment.',
      validationErrors: validation.errors,
    };
  }

  const duplicates = findDuplicateRecords(candidate, records);
  const existing = records.find((r) => r.id === candidate.id);
  const timestamp = now instanceof Date ? now.toISOString() : String(now);
  const dateStr = timestamp.slice(0, 10);

  if (!existing && duplicates.length > 0) {
    return {
      ok: false,
      error: 'Possible duplicate record detected.',
      duplicates,
    };
  }

  if (!existing) {
    const newRecord = {
      ...candidate,
      version: candidate.version || '1.0',
      versionHistory: [
        {
          version: candidate.version || '1.0',
          effectiveDate: candidate.effectiveDate,
          amendedAt: dateStr,
          changeType: 'initial',
          summary: changeSummary,
        },
      ],
      reviewerNotes: candidate.reviewerNotes || [],
    };
    return {
      ok: true,
      mode: 'created',
      records: [newRecord, ...records],
      auditHistory: appendAuditEntry(
        auditHistory,
        {
          actorRole: resolvedRole,
          action: 'created_record',
          recordId: newRecord.id,
          summary: changeSummary,
          before: null,
          after: { version: newRecord.version, verificationStatus: newRecord.verificationStatus },
        },
        now
      ),
    };
  }

  const nextVersionNumber = (Number.parseFloat(existing.version || '1.0') + 0.1).toFixed(1);
  const nextHistory = [
    ...(existing.versionHistory || []),
    {
      version: nextVersionNumber,
      effectiveDate: candidate.effectiveDate || existing.effectiveDate,
      amendedAt: dateStr,
      changeType: 'amendment',
      supersedesVersion: existing.version || '1.0',
      summary: changeSummary,
    },
  ];
  const updated = {
    ...existing,
    ...candidate,
    version: nextVersionNumber,
    versionHistory: nextHistory,
  };

  return {
    ok: true,
    mode: 'amended',
    records: records.map((r) => (r.id === existing.id ? updated : r)),
    auditHistory: appendAuditEntry(
      auditHistory,
      {
        actorRole: resolvedRole,
        action: 'amended_record',
        recordId: existing.id,
        summary: changeSummary,
        before: { version: existing.version, verificationStatus: existing.verificationStatus },
        after: { version: updated.version, verificationStatus: updated.verificationStatus },
      },
      now
    ),
  };
}

/**
 * Loads remote reference updates safely while preserving offline/error/empty/retry states.
 * Never fabricates live government application status.
 */
export async function loadReferenceFeed({ fetchImpl, isOnline = true, fallbackRecords = [] } = {}) {
  if (!isOnline) {
    return {
      status: 'offline',
      records: fallbackRecords,
      message: 'Offline mode active. Showing local published references without live link refresh.',
    };
  }

  if (typeof fetchImpl !== 'function') {
    return {
      status: fallbackRecords.length ? 'ready' : 'empty',
      records: fallbackRecords,
      message: 'Using bundled published references. Live remote sync is not configured in this environment.',
    };
  }

  try {
    const response = await fetchImpl();
    if (!response || !response.ok) {
      return {
        status: 'error',
        records: fallbackRecords,
        message: 'Reference sync temporarily unavailable. Showing saved references; you can retry.',
      };
    }
    const payload = await response.json();
    const list = Array.isArray(payload?.records) ? payload.records : fallbackRecords;
    return {
      status: list.length ? 'ready' : 'empty',
      records: list,
      message: list.length ? 'Published reference metadata refreshed.' : 'No reference records returned.',
    };
  } catch {
    return {
      status: 'error',
      records: fallbackRecords,
      message: 'Network error during reference refresh. Showing saved references; you can retry.',
    };
  }
}

/**
 * Generates a plain-text printable/downloadable summary that strictly separates
 * OFFICIAL PUBLISHED REFERENCES from CITIZEN-ENTERED NOTES (NOT OFFICIAL STATUS).
 */
export function buildPrintableSummary({ draft, checklist, evaluatedRecords = [] }) {
  const checkedSet = new Set(draft?.checkedEvidenceIds || []);
  const lines = [
    'University Migration Certificate — Inter-State Recognition Checklist',
    '====================================================================',
    'Notice: Civic Help Setu is an independent civic-information platform.',
    'This summary is NOT an official application, approval, eligibility decision, or live status.',
    '',
    'SECTION A: YOUR TRANSITION CONTEXT (USER-ENTERED)',
    `Transition type: ${draft?.transitionType || 'Not selected'}`,
    `Leaving State/UT: ${draft?.fromState || 'Not provided'}`,
    `Receiving State/UT: ${draft?.toState || 'Not provided'}`,
    `Checklist progress: ${checklist?.progress?.completedCount || 0}/${checklist?.progress?.totalCount || 0} (${checklist?.progress?.percent || 0}%)`,
    '',
    'SECTION B: EVIDENCE CHECKLIST (REQUIRED / CONDITIONAL / OPTIONAL)',
    ...['required', 'conditional', 'optional'].flatMap((tier) => [
      `-- ${tier.toUpperCase()} --`,
      ...(checklist?.groupedEvidence?.[tier] || []).map(
        (item) => `${checkedSet.has(item.id) ? '[x]' : '[ ]'} ${item.label}`
      ),
    ]),
    '',
    'SECTION C: PUBLISHED OFFICIAL & GUIDANCE REFERENCES (BY JURISDICTION)',
    ...evaluatedRecords.map((record) => {
      const status = record.health?.effectiveStatus || record.verificationStatus;
      const statusLabel = VERIFICATION_STATUS_LABELS[status] || status;
      const tierLabel = JURISDICTION_LABELS[record.jurisdictionLevel] || record.jurisdictionLevel;
      return [
        `- [${tierLabel} | ${record.jurisdictionName}] ${record.title}`,
        `  Authority: ${record.issuingAuthority}`,
        `  Source URL: ${record.sourceUrl || 'Unavailable'}`,
        `  Effective: ${record.effectiveDate || 'Missing'} | Last verified: ${record.lastVerifiedAt || 'Missing'} | Status: ${statusLabel}`,
      ].join('\n');
    }),
    '',
    `SECTION D: CITIZEN-ENTERED NOTES & CHRONOLOGY (${RECORD_LAYERS.CITIZEN} — NOT OFFICIAL STATUS)`,
    ...(draft?.evidenceChronology?.length
      ? draft.evidenceChronology.map(
          (entry) => `- ${entry.date || 'Undated'} [User-entered, NOT official status]: ${entry.summary}`
        )
      : ['- No citizen-entered chronology entries recorded.']),
    '',
    'General notes (non-sensitive only):',
    draft?.citizenNotes || 'None',
    '',
    'Privacy reminder: Never record Aadhaar numbers, OTPs, passwords, bank details, or full ID numbers.',
  ];
  return lines.join('\n');
}
