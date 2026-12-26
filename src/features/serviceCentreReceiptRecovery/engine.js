/**
 * @file engine.js
 * @description Domain engine for Government Service Centre Transaction Receipt
 * and Failed Application Recovery (#6134):
 * - Record validation and provenance completeness checks
 * - Source freshness / expiry evaluation (reusing parseUtcDateOnly)
 * - Jurisdiction boundary filtering, grouping, and mismatch detection
 * - Duplicate detection for drafts and public rule records
 * - Honest failed-vs-pending submission classification (never fabricates live status)
 * - Checklist progress and separated evidence chronology builder
 * - Role-gated reviewer notes, flags, amendment history, and audit logging
 * - Redacted plain-text printable recovery summary builder
 */

import { parseUtcDateOnly } from '../../services/contentFreshnessBadgeService.js';
import {
  DEFAULT_SOURCE_MAX_AGE_DAYS,
  EVIDENCE_CHECKLIST_ITEMS,
  JURISDICTION_SCOPES,
  JURISDICTION_SCOPE_LABELS,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_META,
} from './catalog.js';
import {
  inspectSourceUrl,
  maskTransactionRef,
  redactSensitiveText,
  sanitizePlainText,
  scanSensitiveInput,
} from './privacy.js';

export const REVIEWER_ROLES = Object.freeze(['reviewer', 'maintainer', 'officer', 'admin']);
const MS_PER_DAY = 86_400_000;

/**
 * Evaluates whether a rule record's last-verified timestamp is past the
 * configured expiry window, and identifies all provenance flags needing review.
 */
export function evaluateRuleFreshness(
  rule,
  { now = new Date(), maxAgeDays = DEFAULT_SOURCE_MAX_AGE_DAYS } = {},
) {
  const safeNow = parseUtcDateOnly(now) ?? parseUtcDateOnly(new Date());
  const verifiedEpoch = parseUtcDateOnly(rule?.lastVerifiedAt);
  const effectiveEpoch = parseUtcDateOnly(rule?.effectiveDate);
  const publicationEpoch = parseUtcDateOnly(rule?.publicationDate);

  const ageDays =
    verifiedEpoch !== null && safeNow !== null
      ? Math.max(0, Math.floor((safeNow - verifiedEpoch) / MS_PER_DAY))
      : null;

  const isExpired = ageDays !== null && ageDays > maxAgeDays;
  const missingDate = verifiedEpoch === null;
  const missingEffectiveDate = effectiveEpoch === null;
  const missingPublicationDate = publicationEpoch === null;
  const urlCheck = inspectSourceUrl(rule?.sourceUrl);

  const flags = [];
  if (rule?.verificationStatus === 'superseded') flags.push('superseded');
  if (rule?.verificationStatus === 'conflicting') flags.push('conflicting');
  if (rule?.verificationStatus === 'unavailable') flags.push('unavailable');
  if (rule?.verificationStatus === 'unverified') flags.push('unverified');
  if (rule?.verificationStatus === 'stale' || isExpired) flags.push('stale');
  if (
    rule?.verificationStatus === 'incomplete' ||
    missingDate ||
    missingEffectiveDate ||
    missingPublicationDate ||
    !urlCheck.safeUrl
  ) {
    flags.push('incomplete');
  }

  const effectiveStatus = flags.includes('superseded')
    ? 'superseded'
    : flags.includes('conflicting')
      ? 'conflicting'
      : flags.includes('unavailable')
        ? 'unavailable'
        : flags.includes('stale')
          ? 'stale'
          : flags.includes('incomplete')
            ? 'incomplete'
            : flags.includes('unverified')
              ? 'unverified'
              : 'verified';

  return {
    effectiveStatus,
    meta: VERIFICATION_STATUS_META[effectiveStatus] || VERIFICATION_STATUS_META.unverified,
    ageDays,
    isExpired,
    needsReview: effectiveStatus !== 'verified',
    flags: [...new Set(flags)],
    urlCheck,
  };
}

/**
 * Convenience helper for expiry-only checks.
 */
export function isSourceExpired(rule, options = {}) {
  return evaluateRuleFreshness(rule, options).isExpired;
}

/**
 * Validates a public recovery rule record for required provenance metadata,
 * valid jurisdiction level, safe official URL, and valid verification status.
 */
export function validateRecoveryRuleRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Rule record must be an object.'], warnings };
  }

  if (!String(record.id || '').trim()) errors.push('Record ID is required.');
  if (!String(record.title || '').trim()) errors.push('Record title is required.');
  if (!String(record.issuingAuthority || '').trim()) errors.push('Issuing authority is required.');
  if (!JURISDICTION_SCOPES.includes(record.jurisdictionLevel)) {
    errors.push(
      `Jurisdiction level must be one of: ${JURISDICTION_SCOPES.join(', ')}.`,
    );
  }
  if (!String(record.jurisdictionName || '').trim()) {
    errors.push('Jurisdiction name is required.');
  }

  const urlCheck = inspectSourceUrl(record.sourceUrl);
  if (!urlCheck.safeUrl) {
    errors.push('A valid http(s) official source URL is required.');
  } else if (!urlCheck.isOfficialDomain) {
    warnings.push(`Source host "${urlCheck.host}" is not a .gov.in or .nic.in domain.`);
  }

  if (!VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.push(
      `Verification status must be one of: ${VERIFICATION_STATUSES.join(', ')}.`,
    );
  }

  if (!parseUtcDateOnly(record.publicationDate)) {
    warnings.push('Publication date is missing or invalid (expected YYYY-MM-DD).');
  }
  if (!parseUtcDateOnly(record.effectiveDate)) {
    warnings.push('Effective date is missing or invalid (expected YYYY-MM-DD).');
  }
  if (!parseUtcDateOnly(record.lastVerifiedAt)) {
    warnings.push('Last-verified timestamp is missing or invalid (expected YYYY-MM-DD).');
  }

  const piiCheck = scanSensitiveInput(
    `${record.title || ''} ${record.summary || ''} ${record.contactGuidance || ''}`,
  );
  if (piiCheck.blocked) {
    errors.push(`Public record contains sensitive data (${piiCheck.labels.join(', ')}).`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Validates a citizen-entered receipt draft and checks for prohibited PII / credentials.
 */
export function validateReceiptDraft(draft = {}) {
  const errors = [];
  const warnings = [];
  const piiFields = [];

  const serviceName = sanitizePlainText(draft.serviceName, { max: 160, multiline: false });
  const centreName = sanitizePlainText(draft.centreName, { max: 160, multiline: false });
  const transactionRef = sanitizePlainText(draft.transactionRef, { max: 80, multiline: false });
  const attemptDate = String(draft.attemptDate || '').trim();
  const paymentMode = String(draft.paymentMode || 'unknown').trim();
  const failureMessage = sanitizePlainText(draft.failureMessage, { max: 300, multiline: true });
  const userNote = sanitizePlainText(draft.userNote, { max: 500, multiline: true });

  if (!serviceName) errors.push('Service name is required.');
  if (!JURISDICTION_SCOPES.includes(draft.jurisdictionLevel)) {
    errors.push('Select the jurisdiction level (national, state, district, municipal, or agency).');
  }
  if (!attemptDate || !parseUtcDateOnly(attemptDate)) {
    errors.push('Enter a valid date of attempt (YYYY-MM-DD).');
  }
  if (!transactionRef) {
    warnings.push('No transaction reference entered yet; keep the printed slip if available.');
  }

  const checked = [
    ['Service name', serviceName],
    ['Centre name', centreName],
    ['Transaction reference', transactionRef],
    ['Failure message', failureMessage],
    ['Personal note', userNote],
  ];

  for (const [label, value] of checked) {
    const scan = scanSensitiveInput(value);
    if (scan.blocked) {
      piiFields.push({ field: label, categories: scan.categories, labels: scan.labels });
      errors.push(`${label} appears to contain prohibited data (${scan.labels.join(', ')}). Remove or redact it before saving.`);
    }
  }

  if (paymentMode === 'unknown') {
    warnings.push('Payment status is marked unknown — verify bank or slip records offline without entering credentials.');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    piiFields,
    normalized: {
      serviceName,
      centreName,
      jurisdictionLevel: draft.jurisdictionLevel,
      attemptDate,
      paymentMode,
      transactionRefMasked: transactionRef ? maskTransactionRef(transactionRef) : 'REF-UNSPECIFIED',
      rawRefFingerprint: normalizeRefFingerprint(transactionRef),
      failureMessage: redactSensitiveText(failureMessage).text,
      userNote: redactSensitiveText(userNote).text,
      submissionSignal: draft.submissionSignal || 'unknown',
      entryOrigin: 'user_entered',
      isOfficialStatus: false,
    },
  };
}

function normalizeRefFingerprint(ref) {
  return String(ref || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Filters recovery rules strictly by jurisdiction level and optional search query.
 */
export function filterRulesByJurisdiction(rules = [], { level = 'all', query = '' } = {}) {
  const cleanQuery = String(query || '').trim().toLowerCase();
  return rules.filter((rule) => {
    if (level !== 'all' && rule.jurisdictionLevel !== level) return false;
    if (!cleanQuery) return true;
    const haystack = [
      rule.title,
      rule.jurisdictionName,
      rule.issuingAuthority,
      rule.summary,
      JURISDICTION_SCOPE_LABELS[rule.jurisdictionLevel] || '',
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(cleanQuery);
  });
}

/**
 * Groups rules into strictly separate jurisdiction buckets.
 */
export function groupRulesByJurisdiction(rules = []) {
  return JURISDICTION_SCOPES.map((level) => ({
    level,
    label: JURISDICTION_SCOPE_LABELS[level],
    rules: rules.filter((rule) => rule.jurisdictionLevel === level),
  }));
}

/**
 * Checks whether a citizen's selected jurisdiction matches the chosen authority rule.
 */
export function checkJurisdictionMismatch(selectedLevel, rule) {
  if (!rule || !selectedLevel) {
    return { mismatch: false, message: '' };
  }
  if (selectedLevel === rule.jurisdictionLevel) {
    return { mismatch: false, message: '' };
  }
  return {
    mismatch: true,
    message: `Jurisdiction boundary notice: your entry is tagged "${JURISDICTION_SCOPE_LABELS[selectedLevel] || selectedLevel}", while this source rule applies to "${JURISDICTION_SCOPE_LABELS[rule.jurisdictionLevel] || rule.jurisdictionLevel}" (${rule.jurisdictionName}). Confirm with the issuing authority before filing.`,
  };
}

/**
 * Detects duplicate or overlapping citizen receipt drafts by reference fingerprint
 * or by matching service + centre + date + jurisdiction.
 */
export function detectDuplicateReceipts(candidate, existingDrafts = []) {
  if (!candidate || !Array.isArray(existingDrafts) || existingDrafts.length === 0) {
    return { isDuplicate: false, matchType: null, matches: [] };
  }
  const candFp =
    candidate.rawRefFingerprint || normalizeRefFingerprint(candidate.transactionRef);
  const candKey = [
    candidate.jurisdictionLevel,
    String(candidate.serviceName || '').trim().toLowerCase(),
    String(candidate.centreName || '').trim().toLowerCase(),
    String(candidate.attemptDate || '').trim(),
  ].join('|');

  const matches = [];
  let matchType = null;

  for (const item of existingDrafts) {
    if (candidate.id && item.id === candidate.id) continue;
    const itemFp = item.rawRefFingerprint || normalizeRefFingerprint(item.transactionRefMasked);
    const sameRef = candFp && candFp.length >= 4 && itemFp === candFp;
    const itemKey = [
      item.jurisdictionLevel,
      String(item.serviceName || '').trim().toLowerCase(),
      String(item.centreName || '').trim().toLowerCase(),
      String(item.attemptDate || '').trim(),
    ].join('|');
    const sameVisit =
      candidate.serviceName &&
      candidate.attemptDate &&
      itemKey === candKey;

    if (sameRef) {
      matchType = 'reference';
      matches.push(item);
    } else if (sameVisit) {
      if (!matchType) matchType = 'service_date';
      matches.push(item);
    }
  }

  return {
    isDuplicate: matches.length > 0,
    matchType,
    matches,
  };
}

/**
 * Detects duplicate public rule records sharing the same issuing authority +
 * jurisdiction + normalized URL or title.
 */
export function detectDuplicateRules(rules = []) {
  const seen = new Map();
  const duplicates = [];

  for (const rule of rules) {
    const key = [
      rule.jurisdictionLevel,
      String(rule.title || '').trim().toLowerCase(),
      String(rule.sourceUrl || '').trim().toLowerCase(),
    ].join('|');
    if (seen.has(key)) {
      duplicates.push({ firstId: seen.get(key), duplicateId: rule.id, key });
    } else {
      seen.set(key, rule.id);
    }
  }
  return duplicates;
}

/**
 * Plain-language triage helper distinguishing failed vs. pending vs.
 * debited-without-receipt submissions strictly from user-reported indicators.
 * Never claims or fabricates live portal status.
 */
export function classifySubmissionState({
  gotAcknowledgement = false,
  paymentDebited = false,
  sawErrorMessage = false,
  markedRejected = false,
} = {}) {
  const disclaimer =
    'Indicator based only on what you reported — not a live government portal status check.';

  if (markedRejected) {
    return {
      code: 'rejected_or_returned',
      label: 'Reported rejected or returned',
      tone: 'danger',
      explanation:
        'You indicated the portal or centre showed the submission as rejected or returned for correction. Check the official reason directly before re-filing.',
      safeNextAction:
        'Keep the original masked reference and check the authority portal for the official objection or resubmission rule.',
      doNotPayAgainWarning: false,
      isLiveOfficialStatus: false,
      disclaimer,
    };
  }

  if (paymentDebited && !gotAcknowledgement) {
    return {
      code: 'debited_no_receipt',
      label: 'Payment reported without receipt',
      tone: 'warn',
      explanation:
        'Money appears to have been paid or debited, but no acknowledgement receipt was issued. Do not assume the application failed permanently.',
      safeNextAction:
        'Avoid making a duplicate payment until the official portal or service centre confirms reconciliation status.',
      doNotPayAgainWarning: true,
      isLiveOfficialStatus: false,
      disclaimer,
    };
  }

  if (sawErrorMessage && !paymentDebited && !gotAcknowledgement) {
    return {
      code: 'likely_failed',
      label: 'Likely failed attempt (confirm officially)',
      tone: 'warn',
      explanation:
        'An error or timeout occurred without payment debit or an acknowledgement slip. Still check whether a draft or partial token was created.',
      safeNextAction:
        'Save the wording of the error message and check your official account or counter log before submitting again.',
      doNotPayAgainWarning: false,
      isLiveOfficialStatus: false,
      disclaimer,
    };
  }

  if (gotAcknowledgement) {
    return {
      code: 'likely_pending',
      label: 'Acknowledgement reported (pending official review)',
      tone: 'ok',
      explanation:
        'An acknowledgement slip or reference ID was received. This indicates submission entered a queue, not final approval.',
      safeNextAction:
        'Keep the masked reference safe and check status only on the official authority portal.',
      doNotPayAgainWarning: true,
      isLiveOfficialStatus: false,
      disclaimer,
    };
  }

  return {
    code: 'needs_official_check',
    label: 'Unclear — confirm with issuing authority',
    tone: 'muted',
    explanation:
      'There are not enough indicators to separate a failed attempt from a pending submission.',
    safeNextAction:
      'Contact the official service centre or portal using the verified source link for your jurisdiction.',
    doNotPayAgainWarning: true,
    isLiveOfficialStatus: false,
    disclaimer,
  };
}

/**
 * Computes required vs. optional checklist progress.
 */
export function computeChecklistProgress(checkedIds = [], items = EVIDENCE_CHECKLIST_ITEMS) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const requiredItems = items.filter((item) => item.required);
  const optionalItems = items.filter((item) => !item.required);

  const requiredDone = requiredItems.filter((item) => checkedSet.has(item.id)).length;
  const optionalDone = optionalItems.filter((item) => checkedSet.has(item.id)).length;
  const totalDone = requiredDone + optionalDone;
  const requiredPercent = requiredItems.length
    ? Math.round((requiredDone / requiredItems.length) * 100)
    : 0;
  const overallPercent = items.length ? Math.round((totalDone / items.length) * 100) : 0;

  return {
    requiredDone,
    requiredTotal: requiredItems.length,
    optionalDone,
    optionalTotal: optionalItems.length,
    totalDone,
    totalItems: items.length,
    requiredPercent,
    overallPercent,
    allRequiredComplete: requiredDone === requiredItems.length,
  };
}

/**
 * Builds a unified chronology strictly labelling each entry's provenance so
 * user-entered updates are never presented as official case status.
 */
export function buildEvidenceChronology(drafts = [], selectedRule = null) {
  const entries = [];

  for (const draft of drafts) {
    entries.push({
      id: `user-${draft.id}`,
      date: draft.attemptDate || draft.updatedAt || '',
      origin: 'user_entered',
      originLabel: 'User-entered update (unofficial)',
      isOfficial: false,
      title: `${draft.serviceName || 'Unnamed service'} — ${draft.transactionRefMasked || 'REF-UNSPECIFIED'}`,
      detail: [
        draft.centreName ? `Centre: ${draft.centreName}` : null,
        `Jurisdiction: ${JURISDICTION_SCOPE_LABELS[draft.jurisdictionLevel] || draft.jurisdictionLevel}`,
        draft.failureMessage ? `Reported message: ${draft.failureMessage}` : null,
        draft.userNote ? `Note: ${draft.userNote}` : null,
      ]
        .filter(Boolean)
        .join(' · '),
    });
  }

  if (selectedRule) {
    entries.push({
      id: `official-${selectedRule.id}-${selectedRule.version}`,
      date: selectedRule.lastVerifiedAt || selectedRule.effectiveDate || selectedRule.publicationDate || '',
      origin: 'official_source',
      originLabel: 'Published source guidance (official reference)',
      isOfficial: true,
      title: `${selectedRule.title} (v${selectedRule.version})`,
      detail: `Authority: ${selectedRule.issuingAuthority}. Status: ${VERIFICATION_STATUS_META[selectedRule.verificationStatus]?.label || selectedRule.verificationStatus}.`,
      sourceUrl: inspectSourceUrl(selectedRule.sourceUrl).safeUrl,
    });
  }

  return entries.sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

/**
 * Checks role and jurisdiction authorization for reviewer/maintenance mutations.
 */
export function authorizeReviewerAction(actor, targetJurisdiction = null) {
  if (!actor || !actor.role) {
    return {
      authorized: false,
      status: 401,
      error: 'Reviewer sign-in role required for public record updates.',
    };
  }
  const role = String(actor.role).toLowerCase();
  if (!REVIEWER_ROLES.includes(role)) {
    return {
      authorized: false,
      status: 403,
      error: `Role "${actor.role}" cannot modify public rules or flag review states.`,
    };
  }
  if (
    targetJurisdiction &&
    role !== 'admin' &&
    actor.jurisdictionLevel &&
    actor.jurisdictionLevel !== 'all' &&
    actor.jurisdictionLevel !== targetJurisdiction
  ) {
    return {
      authorized: false,
      status: 403,
      error: `Jurisdiction boundary error: reviewer scoped to "${actor.jurisdictionLevel}" cannot edit "${targetJurisdiction}" records.`,
    };
  }
  return { authorized: true, role };
}

/**
 * Flags a public recovery rule for review (stale, conflicting, incomplete,
 * unavailable, superseded) and returns updated rule + audit log payload.
 */
export function flagRuleForReview(rule, { nextStatus, reason, actor }) {
  const auth = authorizeReviewerAction(actor, rule?.jurisdictionLevel);
  if (!auth.authorized) {
    const err = new Error(auth.error);
    err.status = auth.status;
    throw err;
  }
  if (!VERIFICATION_STATUSES.includes(nextStatus)) {
    const err = new Error(`Invalid verification status "${nextStatus}".`);
    err.status = 400;
    throw err;
  }
  const cleanReason = sanitizePlainText(reason, { max: 400, multiline: false });
  if (cleanReason.length < 5) {
    const err = new Error('Enter a review reason (at least 5 characters).');
    err.status = 400;
    throw err;
  }
  const pii = scanSensitiveInput(cleanReason);
  if (pii.blocked) {
    const err = new Error(`Review reason must not include personal data (${pii.labels.join(', ')}).`);
    err.status = 400;
    err.code = 'pii_rejected';
    throw err;
  }

  const nowIso = new Date().toISOString();
  const prevStatus = rule.verificationStatus;
  const noteEntry = {
    id: `rn-${Date.now().toString(36)}`,
    authorRole: auth.role,
    note: `[Flagged: ${prevStatus} -> ${nextStatus}] ${cleanReason}`,
    createdAt: nowIso,
  };
  const updatedRule = {
    ...rule,
    verificationStatus: nextStatus,
    reviewNotes: [noteEntry, ...(Array.isArray(rule.reviewNotes) ? rule.reviewNotes : [])],
  };

  return {
    updatedRule,
    auditEntry: {
      timestamp: nowIso,
      action: 'STATUS_FLAGGED',
      ruleId: rule.id,
      actorRole: auth.role,
      jurisdictionLevel: rule.jurisdictionLevel,
      previousStatus: prevStatus,
      nextStatus,
      version: rule.version,
      summary: cleanReason,
    },
  };
}

/**
 * Adds a permission-checked reviewer note without altering official status.
 */
export function addReviewerNote(rule, { note, actor }) {
  const auth = authorizeReviewerAction(actor, rule?.jurisdictionLevel);
  if (!auth.authorized) {
    const err = new Error(auth.error);
    err.status = auth.status;
    throw err;
  }
  const cleanNote = sanitizePlainText(note, { max: 400, multiline: true });
  if (cleanNote.length < 4) {
    const err = new Error('Reviewer note must be at least 4 characters.');
    err.status = 400;
    throw err;
  }
  const pii = scanSensitiveInput(cleanNote);
  if (pii.blocked) {
    const err = new Error(`Reviewer note must not include personal data (${pii.labels.join(', ')}).`);
    err.status = 400;
    err.code = 'pii_rejected';
    throw err;
  }

  const nowIso = new Date().toISOString();
  const entry = {
    id: `rn-${Date.now().toString(36)}`,
    authorRole: auth.role,
    note: cleanNote,
    createdAt: nowIso,
  };
  return {
    updatedRule: {
      ...rule,
      reviewNotes: [entry, ...(Array.isArray(rule.reviewNotes) ? rule.reviewNotes : [])],
    },
    auditEntry: {
      timestamp: nowIso,
      action: 'REVIEWER_NOTE_ADDED',
      ruleId: rule.id,
      actorRole: auth.role,
      jurisdictionLevel: rule.jurisdictionLevel,
      version: rule.version,
      summary: cleanNote,
    },
  };
}

/**
 * Appends a versioned amendment while preserving prior version history.
 */
export function appendRuleAmendment(rule, { version, summary, sourceUrl, status = 'verified', actor }) {
  const auth = authorizeReviewerAction(actor, rule?.jurisdictionLevel);
  if (!auth.authorized) {
    const err = new Error(auth.error);
    err.status = auth.status;
    throw err;
  }
  const cleanVersion = sanitizePlainText(version, { max: 20, multiline: false });
  const cleanSummary = sanitizePlainText(summary, { max: 350, multiline: true });
  const urlCheck = inspectSourceUrl(sourceUrl || rule.sourceUrl);
  if (!cleanVersion) {
    const err = new Error('Amendment version label is required.');
    err.status = 400;
    throw err;
  }
  if (cleanSummary.length < 5) {
    const err = new Error('Amendment summary must be at least 5 characters.');
    err.status = 400;
    throw err;
  }
  if (!urlCheck.safeUrl) {
    const err = new Error('Amendment requires a valid http(s) official source URL.');
    err.status = 400;
    throw err;
  }
  const pii = scanSensitiveInput(cleanSummary);
  if (pii.blocked) {
    const err = new Error(`Amendment summary must not include personal data (${pii.labels.join(', ')}).`);
    err.status = 400;
    err.code = 'pii_rejected';
    throw err;
  }

  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);
  const priorHistory = (Array.isArray(rule.amendmentHistory) ? rule.amendmentHistory : []).map(
    (entry) =>
      entry.status === 'verified' ? { ...entry, status: 'superseded' } : entry,
  );
  const newEntry = {
    version: cleanVersion,
    date: today,
    status,
    summary: cleanSummary,
    sourceUrl: urlCheck.safeUrl,
  };

  return {
    updatedRule: {
      ...rule,
      version: cleanVersion,
      sourceUrl: urlCheck.safeUrl,
      verificationStatus: status,
      lastVerifiedAt: today,
      amendmentHistory: [newEntry, ...priorHistory],
    },
    auditEntry: {
      timestamp: nowIso,
      action: 'AMENDMENT_RECORDED',
      ruleId: rule.id,
      actorRole: auth.role,
      jurisdictionLevel: rule.jurisdictionLevel,
      previousStatus: rule.verificationStatus,
      nextStatus: status,
      version: cleanVersion,
      summary: cleanSummary,
    },
  };
}

/**
 * Generates a redacted, plain-text printable recovery summary clearly
 * separating citizen-entered notes from published official source references.
 */
export function buildPrintableRecoverySummary({
  drafts = [],
  checkedEvidenceIds = [],
  selectedRule = null,
  triage = null,
  generatedAt = new Date().toISOString(),
} = {}) {
  const progress = computeChecklistProgress(checkedEvidenceIds);
  const lines = [
    'CIVIC HELP SETU — SERVICE CENTRE RECEIPT & RECOVERY SUMMARY',
    'NOTICE: Independent civic-information platform. This document is NOT an official government receipt, status decision, or guarantee of outcome.',
    `Generated (UTC): ${generatedAt}`,
    '',
    '=== 1. FAILED VS. PENDING INDICATOR (NOT LIVE STATUS) ===',
    triage
      ? `${triage.label} — ${triage.explanation} Next step: ${triage.safeNextAction}`
      : 'Not evaluated yet. Confirm live status directly with the issuing authority.',
    '',
    `=== 2. EVIDENCE CHECKLIST (${progress.requiredDone}/${progress.requiredTotal} required, ${progress.optionalDone}/${progress.optionalTotal} optional) ===`,
    ...EVIDENCE_CHECKLIST_ITEMS.map((item) => {
      const done = checkedEvidenceIds.includes(item.id);
      const req = item.required ? 'REQUIRED' : 'OPTIONAL';
      return `[${done ? 'X' : ' '}] (${req}) ${item.label}`;
    }),
    '',
    '=== 3. USER-ENTERED RECEIPT NOTES (UNOFFICIAL — REDACTED) ===',
  ];

  if (!drafts.length) {
    lines.push('No user-entered receipt drafts recorded.');
  } else {
    for (const draft of drafts) {
      lines.push(
        `- ${redactSensitiveText(draft.serviceName || 'Unnamed service').text} | Ref: ${maskTransactionRef(draft.transactionRefMasked)} | Date: ${draft.attemptDate || 'N/A'} | Jurisdiction: ${JURISDICTION_SCOPE_LABELS[draft.jurisdictionLevel] || draft.jurisdictionLevel}`,
      );
      if (draft.centreName) {
        lines.push(`  Centre: ${redactSensitiveText(draft.centreName).text}`);
      }
      if (draft.failureMessage) {
        lines.push(`  Reported message (user-entered): ${redactSensitiveText(draft.failureMessage).text}`);
      }
      if (draft.userNote) {
        lines.push(`  Personal note (unofficial): ${redactSensitiveText(draft.userNote).text}`);
      }
    }
  }

  lines.push('');
  lines.push('=== 4. SELECTED OFFICIAL SOURCE REFERENCE ===');
  if (selectedRule) {
    const safeUrl = inspectSourceUrl(selectedRule.sourceUrl).safeUrl || 'URL unavailable';
    lines.push(`Title: ${selectedRule.title} (v${selectedRule.version})`);
    lines.push(`Issuing Authority: ${selectedRule.issuingAuthority}`);
    lines.push(`Jurisdiction: ${JURISDICTION_SCOPE_LABELS[selectedRule.jurisdictionLevel]} — ${selectedRule.jurisdictionName}`);
    lines.push(`Status: ${VERIFICATION_STATUS_META[selectedRule.verificationStatus]?.label || selectedRule.verificationStatus}`);
    lines.push(`Published: ${selectedRule.publicationDate || 'Not recorded'} | Effective: ${selectedRule.effectiveDate || 'Not recorded'} | Last verified: ${selectedRule.lastVerifiedAt || 'Not recorded'}`);
    lines.push(`Official URL: ${safeUrl}`);
  } else {
    lines.push('No official source rule selected.');
  }

  lines.push('');
  lines.push('Never write passwords, OTPs, full Aadhaar/PAN numbers, or bank credentials on this sheet.');
  return lines.join('\n');
}
