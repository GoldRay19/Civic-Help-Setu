/**
 * @file pdsWeighingScaleService.js
 * @description Core domain logic for the Public Distribution Shop Weighing Scale
 * Verification and Complaint Tracker (#6122).
 *
 * Enforces:
 * - Schema validation (sources, citizen evidence/timeline entries, scale checks)
 * - Strict jurisdiction boundary separation (national/state/district/municipal/agency)
 * - Freshness, staleness, superseded, conflicting, incomplete, and unavailable detection
 * - Duplicate detection for both public records and user-entered chronology items
 * - PII & credential detection/redaction reusing repo utilities (`dataMinimization.js`)
 * - Strict separation of `user_entered` notes from `official_published` records
 * - Permission-gated reviewer actions (`accessControl.js`) with required reviewer notes
 * - Hash-chained auditable change history for public records
 * - Advisory-only receipt-vs-scale arithmetic (never declares fraud/tampering/outcome)
 * - Printable plain-text / Markdown summary with citations and disclaimers
 */

import {
  DEFAULT_REFERENCE_DATE,
  DEFAULT_REVIEW_INTERVAL_DAYS,
  EVIDENCE_CHECKLIST_ITEMS,
  INITIAL_CHANGE_LOG,
  JURISDICTION_LEVELS,
  OFFICIAL_SOURCE_RECORDS,
  PLATFORM_DISCLAIMER,
  RECORD_PROVENANCE,
  SCHEMA_VERSION,
  SOURCE_SCHEMA_VERSION,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_META,
} from '../data/pdsWeighingScaleData.js';
import { requirePermission } from './accessControl.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';

export {
  DEFAULT_REFERENCE_DATE,
  DEFAULT_REVIEW_INTERVAL_DAYS,
  EVIDENCE_CHECKLIST_ITEMS,
  INITIAL_CHANGE_LOG,
  JURISDICTION_LEVELS,
  OFFICIAL_SOURCE_RECORDS,
  PLATFORM_DISCLAIMER,
  RECORD_PROVENANCE,
  SCHEMA_VERSION,
  SOURCE_SCHEMA_VERSION,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_META,
};

const VALID_LEVELS = new Set(JURISDICTION_LEVELS.map((l) => l.id));
const VALID_STATUSES = new Set(Object.values(VERIFICATION_STATUSES));
const VALID_PROVENANCE = new Set(Object.values(RECORD_PROVENANCE));
const REVIEW_DECISIONS = new Set([
  VERIFICATION_STATUSES.VERIFIED,
  VERIFICATION_STATUSES.INCOMPLETE,
  VERIFICATION_STATUSES.CONFLICTING,
  VERIFICATION_STATUSES.STALE,
  VERIFICATION_STATUSES.SUPERSEDED,
  VERIFICATION_STATUSES.UNAVAILABLE,
  VERIFICATION_STATUSES.UNVERIFIED,
]);

const EXTRA_SENSITIVE_PATTERNS = Object.freeze([
  { id: 'email', label: 'email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z]{2,}\b/i },
  { id: 'phone', label: 'phone number', regex: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { id: 'aadhaar', label: '12-digit Aadhaar-like number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { id: 'pan', label: 'PAN number', regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  { id: 'ifsc', label: 'IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  { id: 'bank_account', label: 'long bank/card number', regex: /\b(?![6-9]\d{9}\b)\d{9,18}\b/ },
  { id: 'otp_or_password', label: 'OTP / password / PIN', regex: /\b(?:otp|password|passcode|pin(?:\s*code)?|cvv)\s*[:=]\s*\S+/i },
  { id: 'jwt', label: 'access token', regex: /\beyJ[A-Za-z0-9_-]{6,}\.[A-Za-z0-9_-]+/ },
  { id: 'ration_card_full', label: 'full ration card identifier', regex: /\b(?:rc|ration\s*card)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9-]{8,}\b/i },
]);

const ACCUSATORY_TERMS = Object.freeze([
  { term: 'fraud', regex: /\bfraud(?:ulent|ster)?\b/i, suggestion: 'weight discrepancy concern' },
  { term: 'cheat', regex: /\bcheat(?:ing|ed|s|er)?\b/i, suggestion: 'observed reading difference' },
  { term: 'scam', regex: /\bscam(?:mer|ming|s)?\b/i, suggestion: 'unverified weighing issue' },
  { term: 'rigged', regex: /\brigged\b/i, suggestion: 'scale verification check requested' },
  { term: 'tampered', regex: /\btamper(?:ed|ing)?\b/i, suggestion: 'seal or stamp inspection requested' },
  { term: 'corrupt', regex: /\bcorrupt(?:ion)?\b/i, suggestion: 'procedural compliance question' },
  { term: 'stole/thief', regex: /\b(?:thief|thieves|stealing|stole|stolen)\b/i, suggestion: 'observed quantity shortfall' },
]);

const isValidIsoDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
};

const normalizeToken = (value) =>
  sanitizePlainText(String(value || ''), { max: 300, multiline: false })
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export function computeRecordHash(payload = '', previousHash = 'GENESIS') {
  const input = `${previousHash}|${typeof payload === 'string' ? payload : JSON.stringify(payload)}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv-${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function detectSensitiveData(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  const hits = [];
  for (const rule of EXTRA_SENSITIVE_PATTERNS) {
    if (rule.regex.test(text)) hits.push(rule.label);
  }
  return hits;
}

export function redactSensitiveInput(text = '') {
  let out = minimizeForExternal(String(text ?? ''));
  out = out.replace(/\b(?:otp|password|passcode|pin(?:\s*code)?|cvv)\s*[:=]\s*\S+/gi, '[REDACTED_SECRET]');
  out = out.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]');
  out = out.replace(/\b(?:rc|ration\s*card)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Z0-9-]{8,}\b/gi, '[REDACTED_RATION_ID]');
  out = out.replace(/\b(?![6-9]\d{9}\b)\d{9,18}\b/g, '[REDACTED_ACCOUNT]');
  return out;
}

export function checkNeutralLanguage(text = '') {
  const value = String(text ?? '');
  return ACCUSATORY_TERMS
    .filter((entry) => entry.regex.test(value))
    .map((entry) => ({ term: entry.term, suggestion: entry.suggestion }));
}

export function validateSourceRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object' || Array.isArray(record)) {
    return { isValid: false, errors: ['Source record must be a non-null object.'], warnings };
  }

  if (record.schemaVersion && record.schemaVersion !== SOURCE_SCHEMA_VERSION) {
    errors.push(`Unsupported schemaVersion: ${sanitizePlainText(String(record.schemaVersion))}`);
  }
  if (!record.id || !/^[a-z0-9][a-z0-9-]{2,80}$/.test(String(record.id))) {
    errors.push('Record id must be a lowercase slug (at least 3 characters).');
  }
  if (!sanitizePlainText(record.title || '')) {
    errors.push('Title is required.');
  }
  if (!sanitizePlainText(record.issuingAuthority || '')) {
    errors.push('Issuing authority is required.');
  }
  if (!VALID_LEVELS.has(record.jurisdictionLevel)) {
    errors.push('jurisdictionLevel must be one of national, state, district, municipal, or agency.');
  }
  if (!sanitizePlainText(record.jurisdiction || '')) {
    errors.push('Jurisdiction label is required.');
  }
  if (record.verificationStatus && !VALID_STATUSES.has(record.verificationStatus)) {
    errors.push(`Unknown verificationStatus: ${String(record.verificationStatus)}`);
  }
  if (record.provenance && !VALID_PROVENANCE.has(record.provenance)) {
    errors.push(`Unknown provenance: ${String(record.provenance)}`);
  }

  // URL rules: unavailable records may leave url empty, otherwise require https://
  if (record.url) {
    const safeUrl = safeHttpUrl(record.url);
    if (!safeUrl || !safeUrl.startsWith('https://')) {
      errors.push('Source URL must be a valid https:// URL without embedded credentials.');
    }
  } else if (record.verificationStatus !== VERIFICATION_STATUSES.UNAVAILABLE) {
    warnings.push('Source URL is missing; mark record as incomplete or unavailable.');
  }

  if (record.publicationDate !== null && record.publicationDate !== undefined && record.publicationDate !== '' && !isValidIsoDate(record.publicationDate)) {
    errors.push('publicationDate must be YYYY-MM-DD or null.');
  }
  if (record.effectiveDate !== null && record.effectiveDate !== undefined && record.effectiveDate !== '' && !isValidIsoDate(record.effectiveDate)) {
    errors.push('effectiveDate must be YYYY-MM-DD or null.');
  }
  if (!isValidIsoDate(record.lastVerifiedAt)) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  if (record.recordVersion !== undefined && (!Number.isInteger(record.recordVersion) || record.recordVersion < 1)) {
    errors.push('recordVersion must be a positive integer.');
  }
  if (!Array.isArray(record.amendmentHistory) || record.amendmentHistory.length === 0) {
    warnings.push('No amendmentHistory entries attached; version provenance is incomplete.');
  }

  const piiHits = detectSensitiveData({
    title: record.title,
    summary: record.summary,
    plainAction: record.plainAction,
    issuingAuthority: record.issuingAuthority,
  });
  if (piiHits.length > 0) {
    errors.push(`Sensitive personal data detected in public record: ${piiHits.join(', ')}.`);
  }

  return { isValid: errors.length === 0, errors, warnings };
}

export function evaluateSourceFreshness(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  if (!record || typeof record !== 'object') {
    return { effectiveStatus: VERIFICATION_STATUSES.INCOMPLETE, ageDays: null, isStale: false, needsReview: true, flags: ['invalid_record'] };
  }

  const flags = [];
  if (record.verificationStatus === VERIFICATION_STATUSES.SUPERSEDED) flags.push('superseded');
  if (record.verificationStatus === VERIFICATION_STATUSES.CONFLICTING) flags.push('conflicting');
  if (record.verificationStatus === VERIFICATION_STATUSES.UNAVAILABLE) flags.push('unavailable');
  if (record.verificationStatus === VERIFICATION_STATUSES.UNVERIFIED) flags.push('unverified');
  if (record.verificationStatus === VERIFICATION_STATUSES.INCOMPLETE) flags.push('incomplete');

  const hasMissingCritical = !record.issuingAuthority || !record.jurisdiction || (!record.url && record.verificationStatus !== VERIFICATION_STATUSES.UNAVAILABLE);
  if (hasMissingCritical && !flags.includes('incomplete')) flags.push('incomplete');

  let ageDays = null;
  let isStale = false;
  const interval = Number(record.reviewIntervalDays) > 0 ? Number(record.reviewIntervalDays) : DEFAULT_REVIEW_INTERVAL_DAYS;
  if (isValidIsoDate(record.lastVerifiedAt) && isValidIsoDate(referenceDate)) {
    const verifiedMs = Date.parse(`${record.lastVerifiedAt}T00:00:00Z`);
    const refMs = Date.parse(`${referenceDate}T00:00:00Z`);
    ageDays = Math.floor((refMs - verifiedMs) / 86400000);
    if (ageDays < 0) {
      flags.push('future_dated');
    } else if (ageDays > interval) {
      isStale = true;
      flags.push('stale');
    }
  } else {
    flags.push('unknown_verification_date');
  }

  let effectiveStatus = record.verificationStatus || VERIFICATION_STATUSES.UNVERIFIED;
  if (effectiveStatus === VERIFICATION_STATUSES.VERIFIED && isStale) {
    effectiveStatus = VERIFICATION_STATUSES.STALE;
  } else if (effectiveStatus === VERIFICATION_STATUSES.VERIFIED && hasMissingCritical) {
    effectiveStatus = VERIFICATION_STATUSES.INCOMPLETE;
  }

  const needsReview = flags.length > 0;
  return { effectiveStatus, ageDays, isStale, reviewIntervalDays: interval, needsReview, flags };
}

export function buildSourceFingerprint(record = {}) {
  const urlNorm = safeHttpUrl(record.url || '').toLowerCase().replace(/\/+$/, '');
  const titleNorm = normalizeToken(record.title || '');
  const levelNorm = normalizeToken(record.jurisdictionLevel || '');
  const stateNorm = normalizeToken(record.stateScope || record.jurisdiction || '');
  return `${levelNorm}|${stateNorm}|${urlNorm || 'no-url'}|${titleNorm}`;
}

export function detectDuplicateSources(candidate, existingRecords = OFFICIAL_SOURCE_RECORDS) {
  const candidateFp = buildSourceFingerprint(candidate);
  const candidateTitle = normalizeToken(candidate?.title || '');
  const candidateId = String(candidate?.id || '').trim();
  const matches = [];

  for (const existing of existingRecords) {
    if (!existing) continue;
    if (existing.verificationStatus === VERIFICATION_STATUSES.SUPERSEDED) continue;
    const sameId = candidateId && existing.id === candidateId;
    const sameFp = buildSourceFingerprint(existing) === candidateFp;
    const sameTitleSameJurisdiction =
      candidateTitle.length > 8 &&
      normalizeToken(existing.title) === candidateTitle &&
      existing.jurisdictionLevel === candidate?.jurisdictionLevel &&
      (existing.stateScope || existing.jurisdiction) === (candidate?.stateScope || candidate?.jurisdiction);

    if (sameId || sameFp || sameTitleSameJurisdiction) {
      matches.push({
        id: existing.id,
        title: existing.title,
        reason: sameId ? 'matching_id' : sameFp ? 'matching_fingerprint' : 'matching_title_and_jurisdiction',
      });
    }
  }

  return { isDuplicate: matches.length > 0, matches, fingerprint: candidateFp };
}

export function filterAndGroupSources(
  records = OFFICIAL_SOURCE_RECORDS,
  {
    query = '',
    jurisdictionLevel = 'all',
    stateScope = 'all',
    statusFilter = 'all',
    includeSuperseded = false,
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = {}
) {
  const needle = normalizeToken(query);
  const enriched = records
    .map((record) => ({
      ...record,
      freshness: evaluateSourceFreshness(record, referenceDate),
    }))
    .filter((record) => {
      if (!includeSuperseded && statusFilter !== 'superseded' && record.freshness.effectiveStatus === VERIFICATION_STATUSES.SUPERSEDED) {
        return false;
      }
      if (jurisdictionLevel !== 'all' && record.jurisdictionLevel !== jurisdictionLevel) {
        return false;
      }
      if (stateScope !== 'all') {
        const isAllIndiaScope = record.stateScope === 'All';
        if (record.jurisdictionLevel === 'state' && record.stateScope !== stateScope) {
          return false;
        }
        if (record.jurisdictionLevel !== 'state' && !isAllIndiaScope && record.stateScope !== stateScope) {
          return false;
        }
      }
      if (statusFilter === 'needs_review') {
        if (!record.freshness.needsReview) return false;
      } else if (statusFilter !== 'all' && record.freshness.effectiveStatus !== statusFilter) {
        return false;
      }
      if (!needle) return true;
      const haystack = normalizeToken([
        record.title,
        record.issuingAuthority,
        record.jurisdiction,
        record.jurisdictionLevel,
        record.summary,
        record.plainAction,
        record.category,
      ].join(' '));
      return haystack.includes(needle);
    });

  const grouped = {};
  for (const level of JURISDICTION_LEVELS) {
    grouped[level.id] = enriched
      .filter((r) => r.jurisdictionLevel === level.id)
      .sort((a, b) => a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  }

  return {
    items: enriched,
    grouped,
    counts: {
      total: enriched.length,
      needsReview: enriched.filter((r) => r.freshness.needsReview).length,
      byLevel: Object.fromEntries(JURISDICTION_LEVELS.map((l) => [l.id, grouped[l.id].length])),
    },
  };
}

export function compareReceiptVsScale({ receiptKg, scaleKg, tareZeroed = 'unsure', commodity = '' } = {}) {
  const cleanCommodity = sanitizePlainText(commodity, { max: 80, multiline: false });
  if (receiptKg === '' || receiptKg === null || receiptKg === undefined || scaleKg === '' || scaleKg === null || scaleKg === undefined) {
    return {
      status: 'incomplete',
      differenceKg: null,
      absoluteDifferenceKg: null,
      percentDifference: null,
      advisoryNote: 'Enter both the printed receipt weight and the observed scale reading (in kg) to see an advisory arithmetic comparison.',
      disclaimer: 'Advisory arithmetic only — does not establish legal Maximum Permissible Error (MPE) breach, tampering, or liability.',
    };
  }

  const r = Number(receiptKg);
  const s = Number(scaleKg);
  if (!Number.isFinite(r) || !Number.isFinite(s) || r < 0 || s < 0 || r > 500 || s > 500) {
    return {
      status: 'invalid',
      differenceKg: null,
      absoluteDifferenceKg: null,
      percentDifference: null,
      advisoryNote: 'Weights must be valid numbers between 0 and 500 kg.',
      disclaimer: 'Advisory arithmetic only — does not establish legal MPE breach.',
    };
  }

  const differenceKg = Math.round((r - s) * 1000) / 1000;
  const absoluteDifferenceKg = Math.round(Math.abs(differenceKg) * 1000) / 1000;
  const percentDifference = r > 0 ? Math.round((absoluteDifferenceKg / r) * 10000) / 100 : null;

  let summary;
  if (absoluteDifferenceKg === 0) {
    summary = `Receipt weight (${r} kg) and observed scale reading (${s} kg)${cleanCommodity ? ` for ${cleanCommodity}` : ''} match exactly.`;
  } else if (differenceKg > 0) {
    summary = `Observed scale reading (${s} kg) is ${absoluteDifferenceKg} kg lower than the receipt weight (${r} kg)${percentDifference !== null ? ` (${percentDifference}%)` : ''}.`;
  } else {
    summary = `Observed scale reading (${s} kg) is ${absoluteDifferenceKg} kg higher than the receipt weight (${r} kg)${percentDifference !== null ? ` (${percentDifference}%)` : ''}.`;
  }

  const tareHint =
    tareZeroed === 'no'
      ? ' Note: you marked that the container weight (tare) was not zeroed, which can affect the comparison.'
      : tareZeroed === 'unsure'
        ? ' Note: tare-zero status is unknown; mention that factually if asking for an inspection.'
        : '';

  return {
    status: absoluteDifferenceKg === 0 ? 'matched' : 'difference_noted',
    receiptKg: r,
    scaleKg: s,
    differenceKg,
    absoluteDifferenceKg,
    percentDifference,
    advisoryNote: `${summary}${tareHint}`,
    disclaimer:
      'Advisory arithmetic only. Small variations can fall within legal tolerance (Maximum Permissible Error) or container tare. Only an authorised Legal Metrology Inspector using certified test weights can make a formal finding.',
  };
}

export function validateChronologyEntry(entry = {}, existingEntries = []) {
  const errors = [];
  const date = String(entry.date || '').trim();
  const title = sanitizePlainText(entry.title || '', { max: 140, multiline: false });
  const detail = sanitizePlainText(entry.detail || '', { max: 600, multiline: true });

  if (!isValidIsoDate(date)) {
    errors.push('Date must be a valid YYYY-MM-DD value.');
  }
  if (title.length < 3) {
    errors.push('Short title is required (at least 3 characters).');
  }

  const piiHits = detectSensitiveData(`${title} ${detail}`);
  if (piiHits.length > 0) {
    errors.push(`Remove sensitive data before saving: ${piiHits.join(', ')}.`);
  }

  const neutralityWarnings = checkNeutralLanguage(`${title} ${detail}`);

  const fingerprint = `${date}|${normalizeToken(title)}|${normalizeToken(detail).slice(0, 80)}`;
  const duplicate = existingEntries.find(
    (item) => `${item.date}|${normalizeToken(item.title)}|${normalizeToken(item.detail).slice(0, 80)}` === fingerprint
  );
  if (duplicate) {
    errors.push('Duplicate entry detected: an identical date and note is already in your chronology.');
  }

  return {
    isValid: errors.length === 0,
    errors,
    neutralityWarnings,
    normalized: {
      id: entry.id || `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      date,
      title,
      detail,
      provenance: RECORD_PROVENANCE.USER_ENTERED,
      officialConfirmation: false,
      label: 'User-entered note (not official case status)',
    },
  };
}

export function createChangeLogEntry({ action, targetId, note, actorRole = 'citizen', previousLog = INITIAL_CHANGE_LOG, timestamp = new Date().toISOString() }) {
  const last = previousLog[previousLog.length - 1];
  const previousHash = last?.hash || 'GENESIS';
  const safeNote = redactSensitiveInput(sanitizePlainText(note || '', { max: 400, multiline: false }));
  const body = {
    id: `chg-${previousLog.length + 1}-${Math.abs(computeRecordHash(safeNote).length)}`,
    timestamp,
    actorRole: sanitizePlainText(actorRole, { max: 40, multiline: false }) || 'citizen',
    action: sanitizePlainText(action, { max: 60, multiline: false }),
    targetId: sanitizePlainText(targetId, { max: 90, multiline: false }),
    note: safeNote,
    previousHash,
  };
  return {
    ...body,
    hash: computeRecordHash(body, previousHash),
  };
}

export function verifyChangeLogIntegrity(log = []) {
  if (!Array.isArray(log)) return { valid: false, brokenAt: 0, reason: 'Change log must be an array.' };
  for (let i = 1; i < log.length; i += 1) {
    const prev = log[i - 1];
    const curr = log[i];
    if (curr.previousHash !== prev.hash) {
      return { valid: false, brokenAt: i, reason: `Hash chain break at index ${i} (${curr.id}).` };
    }
    const { hash, ...rest } = curr;
    if (computeRecordHash(rest, curr.previousHash) !== hash) {
      return { valid: false, brokenAt: i, reason: `Tampered hash at index ${i} (${curr.id}).` };
    }
  }
  return { valid: true, brokenAt: null, reason: 'Hash chain verified.' };
}

export function submitPublicSourceProposal(proposal = {}, existingRecords = OFFICIAL_SOURCE_RECORDS, existingLog = INITIAL_CHANGE_LOG, referenceDate = DEFAULT_REFERENCE_DATE) {
  const candidate = {
    schemaVersion: SOURCE_SCHEMA_VERSION,
    recordVersion: 1,
    id: proposal.id || `sub-${normalizeToken(proposal.title || 'source').replace(/\s+/g, '-').slice(0, 40)}-${Math.floor(Math.random() * 900 + 100)}`,
    title: sanitizePlainText(proposal.title || '', { max: 180, multiline: false }),
    issuingAuthority: sanitizePlainText(proposal.issuingAuthority || '', { max: 180, multiline: false }),
    jurisdictionLevel: proposal.jurisdictionLevel,
    jurisdiction: sanitizePlainText(proposal.jurisdiction || '', { max: 120, multiline: false }),
    stateScope: proposal.stateScope || (proposal.jurisdictionLevel === 'state' ? sanitizePlainText(proposal.jurisdiction || '', { max: 80, multiline: false }) : 'All'),
    category: sanitizePlainText(proposal.category || 'scale_verification', { max: 60, multiline: false }),
    provenance: RECORD_PROVENANCE.UNVERIFIED_SUBMISSION,
    url: sanitizePlainText(proposal.url || '', { max: 400, multiline: false }),
    publicationDate: proposal.publicationDate || null,
    effectiveDate: proposal.effectiveDate || null,
    lastVerifiedAt: referenceDate,
    reviewIntervalDays: DEFAULT_REVIEW_INTERVAL_DAYS,
    verificationStatus: VERIFICATION_STATUSES.UNVERIFIED,
    bindingNature: 'unverified_submission',
    summary: sanitizePlainText(proposal.summary || 'Pending reviewer verification.', { max: 600, multiline: true }),
    plainAction: 'Submitted for review — do not treat as verified official guidance until approved by a maintainer.',
    amendmentHistory: [
      {
        version: 1,
        changedAt: referenceDate,
        changeType: 'submitted',
        note: 'Flagged as unverified submission awaiting maintainer review.',
      },
    ],
  };

  const validation = validateSourceRecord(candidate);
  if (!validation.isValid) {
    return { ok: false, errors: validation.errors, warnings: validation.warnings, record: null, records: existingRecords, changeLog: existingLog };
  }

  const duplicate = detectDuplicateSources(candidate, existingRecords);
  if (duplicate.isDuplicate) {
    return {
      ok: false,
      errors: [`Duplicate record detected (${duplicate.matches.map((m) => `${m.id}: ${m.reason}`).join(', ')}). Update the existing record version instead.`],
      duplicate,
      record: null,
      records: existingRecords,
      changeLog: existingLog,
    };
  }

  const logEntry = createChangeLogEntry({
    action: 'SOURCE_PROPOSED_UNVERIFIED',
    targetId: candidate.id,
    note: `Proposed "${candidate.title}" (${candidate.jurisdictionLevel} / ${candidate.jurisdiction}) — awaiting review.`,
    actorRole: 'citizen',
    previousLog: existingLog,
    timestamp: `${referenceDate}T10:00:00.000Z`,
  });

  return {
    ok: true,
    errors: [],
    warnings: validation.warnings,
    record: candidate,
    records: [candidate, ...existingRecords],
    changeLog: [...existingLog, logEntry],
  };
}

/**
 * Permission-gated reviewer action for public records.
 * Uses central `requirePermission('pdsWeighingScale.review')` from `accessControl.js`.
 */
export function reviewPublicSourceRecord({
  recordId,
  decision,
  reviewerNote,
  records = OFFICIAL_SOURCE_RECORDS,
  changeLog = INITIAL_CHANGE_LOG,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  requirePermission('pdsWeighingScale.review');

  if (!REVIEW_DECISIONS.has(decision)) {
    return { ok: false, error: `Unsupported review decision: ${String(decision)}`, records, changeLog };
  }

  const cleanNote = redactSensitiveInput(sanitizePlainText(reviewerNote || '', { max: 400, multiline: false }));
  if (cleanNote.length < 8) {
    return { ok: false, error: 'Reviewer note is required (at least 8 characters) for an auditable decision.', records, changeLog };
  }

  const idx = records.findIndex((r) => r.id === recordId);
  if (idx === -1) {
    return { ok: false, error: `Source record not found: ${sanitizePlainText(String(recordId || ''))}`, records, changeLog };
  }

  const target = records[idx];
  const nextVersion = (Number(target.recordVersion) || 1) + 1;
  const updated = {
    ...target,
    recordVersion: nextVersion,
    verificationStatus: decision,
    provenance: decision === VERIFICATION_STATUSES.VERIFIED ? RECORD_PROVENANCE.OFFICIAL_PUBLISHED : target.provenance,
    lastVerifiedAt: decision === VERIFICATION_STATUSES.VERIFIED ? referenceDate : target.lastVerifiedAt,
    reviewerNote: cleanNote,
    amendmentHistory: [
      ...(Array.isArray(target.amendmentHistory) ? target.amendmentHistory : []),
      {
        version: nextVersion,
        changedAt: referenceDate,
        changeType: `reviewed_${decision}`,
        note: cleanNote,
      },
    ],
  };

  const nextRecords = [...records];
  nextRecords[idx] = updated;

  const logEntry = createChangeLogEntry({
    action: `SOURCE_REVIEW_${decision.toUpperCase()}`,
    targetId: recordId,
    note: cleanNote,
    actorRole: 'admin',
    previousLog: changeLog,
    timestamp: `${referenceDate}T12:00:00.000Z`,
  });

  return { ok: true, error: null, record: updated, records: nextRecords, changeLog: [...changeLog, logEntry] };
}

export function exportAuditLogForReviewer(changeLog = INITIAL_CHANGE_LOG) {
  requirePermission('pdsWeighingScale.audit');
  const integrity = verifyChangeLogIntegrity(changeLog);
  return {
    integrity,
    entries: changeLog.map((entry) => ({
      ...entry,
      note: redactSensitiveInput(entry.note || ''),
    })),
  };
}

export function buildPrintableSummary({
  state = '',
  district = '',
  shopArea = '',
  visitDate = '',
  commodity = '',
  receiptKg = '',
  scaleKg = '',
  tareZeroed = 'unsure',
  verificationMark = 'unsure',
  complaintStage = 'observing',
  checkedEvidence = {},
  chronology = [],
  sources = OFFICIAL_SOURCE_RECORDS,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const comparison = compareReceiptVsScale({ receiptKg, scaleKg, tareZeroed, commodity });
  const requiredItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.required);
  const completedRequired = requiredItems.filter((i) => Boolean(checkedEvidence[i.id])).length;
  const applicableSources = filterAndGroupSources(sources, {
    stateScope: state || 'all',
    includeSuperseded: false,
    referenceDate,
  }).items;

  const lines = [
    '# PDS Weighing Scale Verification & Complaint Preparation Summary',
    '',
    `> ${PLATFORM_DISCLAIMER}`,
    '',
    `Schema Version: ${SCHEMA_VERSION}`,
    `Prepared On (reference): ${referenceDate}`,
    `User-Reported Stage (NOT official status): ${complaintStage}`,
    '',
    '## Shop & Visit Context (User-Entered)',
    `- State / UT: ${redactSensitiveInput(state || 'Not provided')}`,
    `- District: ${redactSensitiveInput(district || 'Not provided')}`,
    `- Area / Landmark: ${redactSensitiveInput(shopArea || 'Not provided')}`,
    `- Visit Date: ${redactSensitiveInput(visitDate || 'Not provided')}`,
    `- Verification Mark Observation: ${verificationMark}`,
    `- Commodity: ${redactSensitiveInput(commodity || 'Not provided')}`,
    '',
    '## Receipt vs. Scale Reading (Advisory Only)',
    `- Printed Receipt Weight (kg): ${receiptKg !== '' ? receiptKg : 'Not entered'}`,
    `- Observed Scale Reading (kg): ${scaleKg !== '' ? scaleKg : 'Not entered'}`,
    `- Tare Zeroed Before Weighing: ${tareZeroed}`,
    `- Advisory Note: ${comparison.advisoryNote}`,
    `- Caveat: ${comparison.disclaimer}`,
    '',
    `## Evidence Checklist (${completedRequired}/${requiredItems.length} required reviewed)`,
    ...EVIDENCE_CHECKLIST_ITEMS.map((item) =>
      `- [${checkedEvidence[item.id] ? 'x' : ' '}] (${item.required ? 'Required' : 'Optional'}) ${item.label}`
    ),
    '',
    '## Personal Chronology (User-Entered — NOT Official Case Status)',
    ...(chronology.length === 0
      ? ['- No user-entered chronology notes recorded yet.']
      : chronology.map((entry) =>
          `- ${entry.date} | ${redactSensitiveInput(entry.title)} — ${redactSensitiveInput(entry.detail)} [user-entered, unverified]`
        )),
    '',
    '## Applicable Published Sources & Freshness',
    ...applicableSources.map((src) => {
      const statusLabel = VERIFICATION_STATUS_META[src.freshness.effectiveStatus]?.label || src.freshness.effectiveStatus;
      return `- [${src.jurisdictionLevel.toUpperCase()}] ${src.title} | Authority: ${src.issuingAuthority} | Jurisdiction: ${src.jurisdiction} | Status: ${statusLabel} | Last Verified: ${src.lastVerifiedAt} | Pub/Effective: ${src.publicationDate || 'Not stated'} / ${src.effectiveDate || 'Not stated'} | URL: ${src.url || 'Unavailable'}`;
    }),
    '',
    '---',
    'Civic Help Setu does not submit complaints or confirm official status. Retain redacted originals privately when filing through the official authority.',
  ];

  const text = redactSensitiveInput(lines.join('\n'));
  return {
    text,
    completedRequired,
    totalRequired: requiredItems.length,
    sourceCount: applicableSources.length,
  };
}
