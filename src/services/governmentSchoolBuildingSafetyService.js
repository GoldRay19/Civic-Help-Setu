/**
 * @file governmentSchoolBuildingSafetyService.js
 * @description Core domain, privacy/PII minimization, editable summary generation,
 * correction/appeal validation, and RBAC-enforced maintainer governance engine
 * for Government School Building Safety and Essential Facilities Audit (#4290).
 */

import {
  GOV_SCHOOL_AUDIT_CATALOG_SCHEMA_VERSION,
  INSPECTION_DIMENSIONS,
  DIMENSION_META,
  VERIFICATION_STATUSES,
  AUDIT_STATUS_LABELS,
  NON_LEGAL_FAULT_DISCLAIMER,
  EXTERNAL_SUBMISSION_NOTICE,
  isValidIsoDate,
} from '../features/government-school-building-safety/schemas/governmentSchoolBuildingSafetySchema.js';
import {
  INITIAL_SAFETY_SOURCE_CATALOG,
  STATE_OPTIONS,
} from '../features/government-school-building-safety/data/governmentSchoolBuildingSources.js';
import {
  evaluateSourceFreshnessPolicy,
  ingestSourceRecords,
  searchAndFilterSources,
  calculateOverallReadiness,
} from '../features/government-school-building-safety/utils/sourceUtils.js';
import { inspectStringForPII } from './piiLeakageGuardService.js';
import { requirePermission, getCurrentActor, actorLabel } from './accessControl.js';
import { sanitizePlainText, safeHttpUrl } from '../utils/safeContent.js';

export const DISCLAIMER_TEXT = NON_LEGAL_FAULT_DISCLAIMER;
export const EXTERNAL_DESTINATION_NOTICE = EXTERNAL_SUBMISSION_NOTICE;
export const USER_OBSERVATION_LABEL = 'USER-ENTERED OBSERVATION — NOT AN OFFICIAL FINDING';

const EXTRA_PII_PATTERNS = [
  { id: 'JWT_TOKEN', label: 'auth token', regex: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{8,}/g },
  { id: 'PASSWORD_OR_CREDENTIAL', label: 'password/passcode', regex: /\b(?:password|passwd|pwd|passcode|mpin|cvv)\s*[:=]\s*\S+/gi },
  { id: 'OTP_CODE', label: 'OTP code', regex: /\botp\s*[:=\-#]?\s*\d{4,8}\b/gi },
  { id: 'IFSC_CODE', label: 'IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  { id: 'UPI_HANDLE', label: 'UPI handle', regex: /\b[A-Za-z0-9._-]{2,}@(?:okicici|okhdfcbank|oksbi|ybl|paytm|upi)\b/gi },
  { id: 'BANK_ACCOUNT', label: 'bank account number', regex: /\b(?:a\/c|account(?:\s*no\.?|\s*number)?|bank|card)\s*[:=#]?\s*\d{9,18}\b/gi },
  { id: 'EMAIL_ADDRESS', label: 'email address', regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { id: 'PHONE_NUMBER', label: 'phone number', regex: /(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g },
  { id: 'AADHAAR_TWELVE_DIGITS', label: '12-digit ID / Aadhaar', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  {
    id: 'STUDENT_PII',
    label: 'student name, face, or roll number',
    regex: /\b(?:student\s+name|child\s+name|minor\s+name|roll\s*no\.?\s*\d+|admission\s*no\.?\s*\d+|student\s+face|minor\s+photo)\b/gi,
  },
];

const STAFF_ALLEGATION_REGEX =
  /\b(?:teacher|headmaster|headmistress|principal|guruji|shikshak|peon|clerk|adhikari)\s+[A-Z][a-z]{2,}\b|\b(?:corrupt|bribe|stole|embezzled|guilty|fraudulent)\b/i;

function collectStrings(node, out = [], depth = 0) {
  if (depth > 8 || node === null || node === undefined) return out;
  if (typeof node === 'string') {
    if (node.trim()) out.push(node);
    return out;
  }
  if (Array.isArray(node)) {
    for (const item of node) collectStrings(item, out, depth + 1);
    return out;
  }
  if (typeof node === 'object') {
    for (const val of Object.values(node)) collectStrings(val, out, depth + 1);
  }
  return out;
}

/**
 * Inspects arbitrary input (string, array, object) for prohibited personal,
 * credential, payment, or student identity details.
 */
export function detectSchoolSafetyPii(input) {
  const strings = collectStrings(input);
  const matches = [];
  const seen = new Set();

  for (const text of strings) {
    const baseCheck = inspectStringForPII(text);
    if (!baseCheck.clean) {
      for (const v of baseCheck.violations) {
        if (!seen.has(v.type)) {
          seen.add(v.type);
          matches.push({ id: v.type, label: v.type.toLowerCase().replace(/_/g, ' ') });
        }
      }
    }

    for (const rule of EXTRA_PII_PATTERNS) {
      rule.regex.lastIndex = 0;
      if (rule.regex.test(text) && !seen.has(rule.id)) {
        seen.add(rule.id);
        matches.push({ id: rule.id, label: rule.label });
      }
      rule.regex.lastIndex = 0;
    }
  }

  return {
    hasSensitiveData: matches.length > 0,
    matches,
  };
}

export function redactSchoolSafetyText(input, maxLength = 800) {
  if (input === null || input === undefined) return '';
  let text = sanitizePlainText(String(input), { max: maxLength * 2 });
  for (const rule of EXTRA_PII_PATTERNS) {
    rule.regex.lastIndex = 0;
    text = text.replace(rule.regex, `[REDACTED_${rule.id}]`);
    rule.regex.lastIndex = 0;
  }
  return text.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

/**
 * Validates user observation text for zero PII and neutral, non-accusatory phrasing.
 */
export function validateNeutralObservationText(text = '') {
  const clean = sanitizePlainText(text, { max: 1000 });
  const pii = detectSchoolSafetyPii(clean);
  const hasStaffAllegation = STAFF_ALLEGATION_REGEX.test(clean);

  const errors = [];
  const warnings = [];

  if (pii.hasSensitiveData) {
    errors.push(
      `Personal or sensitive details detected (${pii.matches.map((m) => m.label).join(', ')}). Remove names, Aadhaar, phone numbers, emails, passwords, OTPs, and payment credentials.`
    );
  }
  if (hasStaffAllegation) {
    warnings.push(
      'Use neutral infrastructure phrasing (describe physical defects and dates rather than naming staff or asserting misconduct).'
    );
  }

  return {
    valid: errors.length === 0,
    cleanText: clean,
    errors,
    warnings,
    hasStaffAllegation,
  };
}

/**
 * Generates an editable plain-text audit summary preserving source context,
 * dates, evidence inventory, and explicit non-official status caveats.
 */
export function buildEditableAuditSummary({
  schoolAlias = '',
  udiseCode = '',
  stateCode = 'ALL',
  districtOrWard = '',
  schoolType = 'government',
  auditDate = new Date().toISOString().slice(0, 10),
  dimensions = {},
  flaggedChecks = [],
  observations = {},
  evidenceInventory = [],
  status = 'reported',
  statusHistory = [],
  selectedSources = INITIAL_SAFETY_SOURCE_CATALOG.slice(0, 4),
  appeals = [],
  referenceDate = new Date(),
} = {}) {
  const cleanSchool = redactSchoolSafetyText(schoolAlias || 'Public School (User Alias)', 100);
  const cleanUdise = /^\d{11}$/.test(String(udiseCode || '').trim())
    ? String(udiseCode).trim()
    : 'Not provided / unverified';
  const cleanArea = redactSchoolSafetyText(districtOrWard || 'Not specified', 80);
  const stateLabel = STATE_OPTIONS.find((s) => s.code === stateCode)?.label || stateCode;
  const readiness = calculateOverallReadiness(dimensions);

  const lines = [
    `GOVERNMENT SCHOOL BUILDING SAFETY & ESSENTIAL FACILITIES AUDIT SUMMARY`,
    `Schema Version: ${GOV_SCHOOL_AUDIT_CATALOG_SCHEMA_VERSION} | Date: ${auditDate} | Readiness Index (User Checklist): ${readiness}/100`,
    `Notice: ${USER_OBSERVATION_LABEL}. ${DISCLAIMER_TEXT}`,
    `External Submission Notice: ${EXTERNAL_SUBMISSION_NOTICE}`,
    ``,
    `1. SCHOOL & JURISDICTION CONTEXT (USER-ENTERED)`,
    `- School Alias: ${cleanSchool}`,
    `- UDISE+ Code: ${cleanUdise}`,
    `- State / UT: ${stateLabel} | Block / Ward / District: ${cleanArea} | Management Type: ${schoolType}`,
    `- Follow-up Status (User Record): ${AUDIT_STATUS_LABELS[status] || status}`,
    ``,
    `2. INSPECTION CATEGORIES & OBSERVATIONS`,
  ];

  for (const dim of INSPECTION_DIMENSIONS) {
    const meta = DIMENSION_META[dim];
    const score = dimensions[dim];
    const note = observations[dim] ? redactSchoolSafetyText(observations[dim], 220) : '';
    const dimFlags = (Array.isArray(flaggedChecks) ? flaggedChecks : []).filter((f) => f.dimension === dim);
    lines.push(
      `- ${meta.label}: ${score !== undefined && score !== null ? `${score}/100` : 'Not assessed'}${dimFlags.length ? ` [Flagged gaps: ${dimFlags.map((f) => f.label).join('; ')}]` : ''}${note ? ` — Observation: ${note}` : ''}`
    );
  }

  lines.push(``, `3. EVIDENCE INVENTORY (PRIVACY-SAFE METADATA ONLY)`);
  if (!evidenceInventory.length) {
    lines.push(`- No local evidence files attached in this checklist.`);
  } else {
    for (const item of evidenceInventory) {
      lines.push(
        `- ${item.displayName} (${item.mime}, ${item.bytes} B, SHA-256 ${String(item.sha256 || '').slice(0, 12)}…, metadata stripped: ${item.metadataRemoved?.length ? item.metadataRemoved.join(', ') : 'none'}${item.warnings?.length ? `, caveats: ${item.warnings.join(', ')}` : ''})`
      );
    }
  }

  if (Array.isArray(appeals) && appeals.length > 0) {
    lines.push(``, `4. USER CLASSIFICATION APPEALS / OVERRIDES`);
    for (const a of appeals) {
      lines.push(
        `- [${a.dimensionId}] Proposed override: ${a.requestedSeverity || 'unchanged'} / ${a.requestedTier || 'unchanged'} — Reason: ${redactSchoolSafetyText(a.reason, 180)}`
      );
    }
  }

  if (Array.isArray(statusHistory) && statusHistory.length > 0) {
    lines.push(``, `5. USER-RECORDED FOLLOW-UP CHRONOLOGY`);
    for (const entry of statusHistory.slice(-10)) {
      lines.push(
        `- ${entry.timestamp || entry.date || auditDate}: ${AUDIT_STATUS_LABELS[entry.status] || entry.status} (${redactSchoolSafetyText(entry.notes || '', 160)})`
      );
    }
  }

  lines.push(``, `6. PRESERVED OFFICIAL SOURCES & VERIFICATION CONTEXT`);
  for (const src of Array.isArray(selectedSources) ? selectedSources : []) {
    const freshness = evaluateSourceFreshnessPolicy(src, referenceDate);
    const pubLabel = src.publicationDate || 'Not stated on source';
    const verLabel = src.lastVerifiedDate || src.reviewedAt || 'Unknown';
    lines.push(
      `- [${src.id}] ${src.title} | Authority: ${src.issuingAuthority || src.authorityName} | Jurisdiction: ${src.jurisdiction} (${src.jurisdictionLevel || 'unspecified'}) | URL: ${src.url || 'Unavailable'} | Published: ${pubLabel} | Last Verified: ${verLabel} | Status: ${freshness.displayStatus}${freshness.canPresentAsCurrentVerified ? '' : ' (DO NOT TREAT AS CURRENT VERIFIED FACT WITHOUT RE-CHECK)'}`
    );
  }

  return {
    text: lines.join('\n'),
    requiresUserReview: true,
    generatedAt: new Date().toISOString(),
  };
}

const ALLOWED_CORRECTION_REASONS = new Set([
  'broken_url',
  'outdated_circular',
  'wrong_jurisdiction',
  'missing_authority',
  'classification_appeal',
  'other_factual_mismatch',
]);

/**
 * Validates public zero-PII correction requests and classification appeals.
 */
export function validateCorrectionOrAppealPayload(payload = {}) {
  const errors = [];
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { valid: false, errors: ['Payload must be an object.'] };
  }

  const piiCheck = detectSchoolSafetyPii(payload);
  if (piiCheck.hasSensitiveData) {
    return {
      valid: false,
      errors: [
        `Personal details or student identifiers are prohibited (${piiCheck.matches.map((m) => m.label).join(', ')}).`,
      ],
    };
  }

  const targetType = payload.targetType === 'automated_classification' ? 'automated_classification' : 'source_record';
  const recordId = sanitizePlainText(payload.recordId || '', { max: 80, multiline: false });
  const reason = sanitizePlainText(payload.reason || '', { max: 60, multiline: false });
  const note = sanitizePlainText(payload.note || '', { max: 600 });
  const suggestedUrlRaw = typeof payload.suggestedUrl === 'string' ? payload.suggestedUrl.trim() : '';

  if (targetType === 'source_record' && !recordId) {
    errors.push('recordId is required when reporting a source correction.');
  }
  if (!ALLOWED_CORRECTION_REASONS.has(reason)) {
    errors.push('Choose a valid correction or appeal reason.');
  }
  if (!note || note.length < 12) {
    errors.push('Provide a factual note of at least 12 characters without personal details.');
  }
  if (STAFF_ALLEGATION_REGEX.test(note)) {
    errors.push('Use neutral factual language; do not include named staff allegations.');
  }

  let suggestedUrl = '';
  if (suggestedUrlRaw) {
    const safe = safeHttpUrl(suggestedUrlRaw);
    if (!safe || !safe.startsWith('https://')) {
      errors.push('Suggested official URL must be a valid https:// address.');
    } else {
      suggestedUrl = safe;
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      targetType,
      recordId: recordId || 'automated-classification',
      reason,
      note,
      suggestedUrl,
      dimensionId: sanitizePlainText(payload.dimensionId || '', { max: 40, multiline: false }),
      requestedSeverity: sanitizePlainText(payload.requestedSeverity || '', { max: 24, multiline: false }),
      requestedTier: sanitizePlainText(payload.requestedTier || '', { max: 24, multiline: false }),
    },
  };
}

/**
 * Computes field-level diff for maintainer audit trails (who, what, when, reason).
 */
export function computeRecordDiff(before = {}, after = {}) {
  const fields = [
    'title',
    'issuingAuthority',
    'jurisdictionLevel',
    'jurisdiction',
    'url',
    'publicationDate',
    'lastVerifiedDate',
    'verificationStatus',
    'availabilityState',
    'volatilityTier',
    'maintainerNotes',
  ];
  const changes = {};
  for (const key of fields) {
    const prevVal = before?.[key] ?? null;
    const nextVal = after?.[key] ?? null;
    if (JSON.stringify(prevVal) !== JSON.stringify(nextVal)) {
      changes[key] = { from: prevVal, to: nextVal };
    }
  }
  return changes;
}

const ACTION_TO_STATUS = {
  approve: VERIFICATION_STATUSES.VERIFIED,
  correct: VERIFICATION_STATUSES.VERIFIED,
  flag_conflict: VERIFICATION_STATUSES.CONFLICTING,
  flag_stale: VERIFICATION_STATUSES.STALE,
  needs_correction: VERIFICATION_STATUSES.NEEDS_CORRECTION,
  retire: VERIFICATION_STATUSES.RETIRED,
  reopen: VERIFICATION_STATUSES.UNVERIFIED,
};

/**
 * Validates maintainer state transitions & edits with optimistic concurrency and jurisdiction checks.
 */
export function validateReviewTransition({
  record,
  currentReview,
  action,
  reason,
  expectedRevision,
  isJurisdictionAllowed = true,
  patch = {},
  referenceDate = new Date(),
} = {}) {
  const errors = [];
  if (!record) {
    return { valid: false, status: 404, errors: ['Referenced source record not found.'] };
  }
  if (!isJurisdictionAllowed) {
    return { valid: false, status: 403, errors: ['Maintainer jurisdiction scope does not cover this record.'] };
  }
  if (!Object.hasOwn(ACTION_TO_STATUS, action)) {
    return { valid: false, status: 400, errors: ['Invalid review action.'] };
  }

  const cleanReason = sanitizePlainText(reason || '', { max: 300, multiline: false });
  if (cleanReason.length < 6) {
    errors.push('Review reason must be at least 6 characters.');
  }

  const piiCheck = detectSchoolSafetyPii({ reason: cleanReason, patch });
  if (piiCheck.hasSensitiveData) {
    return {
      valid: false,
      status: 400,
      errors: ['Maintainer notes and updates must not contain PII.'],
    };
  }

  const currentRevision = currentReview?.revision ?? record.revision ?? 0;
  if (expectedRevision !== undefined && Number(expectedRevision) !== currentRevision) {
    return {
      valid: false,
      status: 409,
      errors: [`Revision conflict: expected ${expectedRevision}, current is ${currentRevision}. Reload queue first.`],
    };
  }

  if (patch.url !== undefined && patch.url !== '') {
    const safe = safeHttpUrl(patch.url);
    if (!safe || !safe.startsWith('https://')) {
      errors.push('Updated source URL must be a valid https:// address.');
    }
  }
  if (patch.lastVerifiedDate !== undefined && !isValidIsoDate(patch.lastVerifiedDate)) {
    errors.push('Updated lastVerifiedDate must be YYYY-MM-DD.');
  }
  if (patch.publicationDate !== undefined && patch.publicationDate !== null && patch.publicationDate !== '' && !isValidIsoDate(patch.publicationDate)) {
    errors.push('Updated publicationDate must be YYYY-MM-DD or null.');
  }

  if (errors.length > 0) {
    return { valid: false, status: 400, errors };
  }

  const nextStatus = ACTION_TO_STATUS[action];
  const todayStr = (referenceDate instanceof Date ? referenceDate : new Date(referenceDate))
    .toISOString()
    .slice(0, 10);

  const nextRecord = {
    ...record,
    ...currentReview,
    ...(patch.title ? { title: sanitizePlainText(patch.title, { max: 200, multiline: false }) } : {}),
    ...(patch.url !== undefined ? { url: patch.url ? safeHttpUrl(patch.url) : '' } : {}),
    ...(patch.publicationDate !== undefined ? { publicationDate: patch.publicationDate || null } : {}),
    ...(patch.availabilityState ? { availabilityState: patch.availabilityState } : {}),
    ...(patch.maintainerNotes !== undefined
      ? { maintainerNotes: sanitizePlainText(patch.maintainerNotes, { max: 400 }) }
      : {}),
    verificationStatus: nextStatus,
    lastVerifiedDate:
      patch.lastVerifiedDate ||
      (action === 'approve' || action === 'correct'
        ? todayStr
        : currentReview?.lastVerifiedDate || record.lastVerifiedDate),
    reviewedAt:
      patch.lastVerifiedDate ||
      (action === 'approve' || action === 'correct'
        ? todayStr
        : currentReview?.reviewedAt || record.reviewedAt),
    revision: currentRevision + 1,
  };

  const changes = computeRecordDiff(
    { ...record, ...currentReview },
    nextRecord
  );

  return {
    valid: true,
    status: 200,
    nextStatus,
    nextRevision: currentRevision + 1,
    cleanReason,
    nextRecord,
    changes,
  };
}

function hashAuditEntry(prevHash, payload) {
  const seed = `${prevHash}|${JSON.stringify(payload)}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `gsb-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function verifyAuditChain(entries = []) {
  let prevHash = 'GENESIS';
  for (const entry of entries) {
    const { hash, ...body } = entry;
    const expected = hashAuditEntry(prevHash, body);
    if (hash !== expected) {
      return { valid: false, brokenAtId: entry.id || null };
    }
    prevHash = hash;
  }
  return { valid: true, count: entries.length };
}

/**
 * In-browser / unit-test governance engine enforcing `accessControl.js` roles
 * and recording who, what changed, when, and reason on every source update.
 */
export function createSchoolBuildingSafetyGovernanceEngine({
  initialRecords = INITIAL_SAFETY_SOURCE_CATALOG,
  enforceClientPermission = true,
  referenceDate = new Date(),
  now = () => new Date(),
} = {}) {
  const records = new Map(
    initialRecords.map((r) => [r.id, { ...r, revision: r.revision ?? 1 }])
  );
  const corrections = [];
  const auditLog = [];
  let lastHash = 'GENESIS';

  const appendAudit = ({ actorId, recordId, action, previousStatus, nextStatus, changes, reason }) => {
    const at = now().toISOString();
    const id = `aud-${auditLog.length + 1}`;
    const body = { id, actorId, recordId, action, previousStatus, nextStatus, changes, reason, at };
    const hash = hashAuditEntry(lastHash, body);
    lastHash = hash;
    const entry = { ...body, hash };
    auditLog.push(entry);
    return entry;
  };

  return {
    listRecords(options = {}) {
      return searchAndFilterSources([...records.values()], {
        referenceDate,
        ...options,
      });
    },

    listAllRawRecords() {
      return [...records.values()];
    },

    ingestBatch(candidates) {
      if (enforceClientPermission) requirePermission('schoolBuildingSafety.review');
      const actor = getCurrentActor();
      const result = ingestSourceRecords(candidates, [...records.values()], referenceDate);
      for (const rec of result.accepted) {
        records.set(rec.id, { ...rec, revision: 1 });
        appendAudit({
          actorId: actor?.id || actorLabel('Maintainer'),
          recordId: rec.id,
          action: 'ingest',
          previousStatus: null,
          nextStatus: rec.verificationStatus,
          changes: { id: { from: null, to: rec.id } },
          reason: 'Validated ingestion batch',
        });
      }
      return result;
    },

    reviewRecord({ recordId, action = 'approve', reason, expectedRevision, patch = {} } = {}) {
      if (enforceClientPermission) requirePermission('schoolBuildingSafety.review');
      const actor = getCurrentActor();
      const current = records.get(recordId);
      const outcome = validateReviewTransition({
        record: current,
        currentReview: current,
        action,
        reason,
        expectedRevision,
        patch,
        referenceDate: now(),
      });
      if (!outcome.valid) {
        throw new Error(outcome.errors.join(' '));
      }
      records.set(recordId, outcome.nextRecord);
      const auditEntry = appendAudit({
        actorId: actor?.id || actorLabel('Maintainer'),
        recordId,
        action,
        previousStatus: current.verificationStatus,
        nextStatus: outcome.nextStatus,
        changes: outcome.changes,
        reason: outcome.cleanReason,
      });
      return { record: outcome.nextRecord, auditEntry };
    },

    submitCorrectionOrAppeal(payload) {
      const validation = validateCorrectionOrAppealPayload(payload);
      if (!validation.valid) {
        return { ok: false, errors: validation.errors };
      }
      const receiptCode = `GSB-COR-${String(corrections.length + 1).padStart(4, '0')}`;
      const item = {
        receiptCode,
        ...validation.sanitized,
        status: 'pending_review',
        createdAt: now().toISOString(),
      };
      corrections.push(item);
      return { ok: true, item };
    },

    getReviewQueue() {
      if (enforceClientPermission) requirePermission('schoolBuildingSafety.review');
      return {
        records: [...records.values()],
        corrections: corrections.map((c) => ({ ...c })),
      };
    },

    resolveCorrectionOrAppeal({ receiptCode, decision, reason }) {
      if (enforceClientPermission) requirePermission('schoolBuildingSafety.review');
      const actor = getCurrentActor();
      const item = corrections.find((c) => c.receiptCode === receiptCode);
      if (!item) throw new Error('Correction or appeal receipt not found.');
      if (!['resolved', 'dismissed'].includes(decision)) {
        throw new Error('Decision must be resolved or dismissed.');
      }
      const cleanReason = sanitizePlainText(reason || '', { max: 300, multiline: false });
      if (cleanReason.length < 6) throw new Error('Resolution reason must be at least 6 characters.');
      const prevStatus = item.status;
      item.status = decision;
      item.resolvedBy = actor?.id || actorLabel('Maintainer');
      item.resolvedAt = now().toISOString();
      item.resolutionNote = cleanReason;
      appendAudit({
        actorId: item.resolvedBy,
        recordId: item.recordId,
        action: `correction_${decision}`,
        previousStatus: prevStatus,
        nextStatus: decision,
        changes: { correctionStatus: { from: prevStatus, to: decision }, receiptCode: { from: receiptCode, to: receiptCode } },
        reason: cleanReason,
      });
      return { ...item };
    },

    getAuditLog() {
      if (enforceClientPermission) requirePermission('schoolBuildingSafety.audit');
      return auditLog.map((e) => ({ ...e }));
    },
  };
}
