/**
 * @file publicHousingAllotmentService.js
 * @description Domain engine for the Public Housing Allotment Draw Result and
 * Waitlist Correction Explorer (#6130).
 *
 * Reuses repository utilities:
 * - safeHttpUrl, sanitizePlainText from ../utils/safeContent.js
 * - minimizeForExternal from ../utils/dataMinimization.js
 * - requirePermission from ./accessControl.js
 *
 * Pure browser + Node ESM module (no Node-only imports).
 */

import {
  CITIZEN_JOURNEY_STEPS,
  CONTENT_KINDS,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  GLOSSARY_TERMS,
  INDEPENDENT_DISCLAIMER,
  JURISDICTION_TIERS,
  NO_LIVE_DATA_NOTICE,
  PRIVACY_NOTICE,
  PUBLIC_HOUSING_RECORDS,
  RECORD_CATEGORIES,
  SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  USER_NOTE_BADGE_LABEL,
  VERIFICATION_STATUSES,
} from '../data/publicHousingAllotmentData.js';
import { requirePermission } from './accessControl.js';
import { minimizeForExternal } from '../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../utils/safeContent.js';

export {
  CITIZEN_JOURNEY_STEPS,
  CONTENT_KINDS,
  DEFAULT_REFERENCE_DATE,
  EVIDENCE_CHECKLIST_ITEMS,
  GLOSSARY_TERMS,
  INDEPENDENT_DISCLAIMER,
  JURISDICTION_TIERS,
  NO_LIVE_DATA_NOTICE,
  PRIVACY_NOTICE,
  PUBLIC_HOUSING_RECORDS,
  RECORD_CATEGORIES,
  SCHEMA_VERSION,
  SUPPORTED_SCHEMA_VERSIONS,
  USER_NOTE_BADGE_LABEL,
  VERIFICATION_STATUSES,
};

const ISO_DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const VALID_TIERS = new Set(JURISDICTION_TIERS.map((t) => t.id));
const VALID_CATEGORIES = new Set(RECORD_CATEGORIES.map((c) => c.id));
const VALID_STATUSES = new Set(Object.values(VERIFICATION_STATUSES));
const VALID_CONTENT_KINDS = new Set(Object.values(CONTENT_KINDS));

/**
 * Extra credential & financial patterns beyond dataMinimization.js so passwords,
 * OTPs, IFSC codes, and 11-18 digit bank accounts are always blocked/redacted.
 */
const SENSITIVE_CHECKS = Object.freeze([
  { id: 'aadhaar', label: '12-digit Aadhaar-like number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/i },
  { id: 'pan', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/i },
  { id: 'ifsc', label: 'IFSC bank code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  { id: 'bank_or_long_id', label: '11–18 digit account/ID number', regex: /\b\d{11,18}\b/ },
  { id: 'phone', label: 'Phone number', regex: /(?<![\d])(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/ },
  { id: 'email', label: 'Email address', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i },
  { id: 'credential', label: 'Password / OTP / PIN / MPIN / CVV', regex: /\b(?:otp|password|passcode|mpin|cvv|biometric)\b\s*[:=#-]?\s*\S+/i },
  { id: 'jwt', label: 'Auth token / JWT', regex: /\beyJ[A-Za-z0-9_-]{6,}(?:\.[A-Za-z0-9_-]+){0,2}/ },
]);

/**
 * Checks whether free text contains prohibited PII or credentials.
 */
export function detectSensitiveData(value) {
  const findings = [];
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  for (const check of SENSITIVE_CHECKS) {
    if (check.regex.test(text)) {
      findings.push(check.label);
    }
  }
  return {
    hasSensitiveData: findings.length > 0,
    findings,
  };
}

/**
 * Redacts personal data and credentials for logs, previews, and exports.
 * Reuses repository `minimizeForExternal` and layers extra IFSC/OTP/bank redaction.
 */
export function redactSensitiveText(text = '') {
  if (text === null || text === undefined) return '';
  let out = minimizeForExternal(String(text));
  out = out.replace(/\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, '[REDACTED_IFSC]');
  out = out.replace(/\b(?:otp|password|passcode|mpin|cvv|biometric)\b\s*[:=#-]?\s*\S+/gi, '[REDACTED_CREDENTIAL]');
  out = out.replace(/\b\d{11,18}\b/g, '[REDACTED_ACCOUNT]');
  return out;
}

/**
 * Parse YYYY-MM-DD strictly as UTC midnight timestamp (or null if invalid).
 */
export function parseIsoDate(dateStr) {
  if (typeof dateStr !== 'string') return null;
  const match = ISO_DAY_RE.exec(dateStr.trim());
  if (!match) return null;
  const [, y, m, d] = match;
  const ms = Date.UTC(Number(y), Number(m) - 1, Number(d));
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== Number(y) ||
    check.getUTCMonth() + 1 !== Number(m) ||
    check.getUTCDate() !== Number(d)
  ) {
    return null;
  }
  return ms;
}

/**
 * Compute days between two YYYY-MM-DD dates (positive if `endStr` is after `startStr`).
 */
export function daysBetween(startStr, endStr) {
  const s = parseIsoDate(startStr);
  const e = parseIsoDate(endStr);
  if (s === null || e === null) return null;
  return Math.floor((e - s) / 86400000);
}

/**
 * Pure deterministic hash string for browser + Node ESM audit chaining.
 * Not used for passwords/encryption; strictly tamper-evident change-history linkage.
 */
function computeChainHash(prevHash, payload) {
  const input = `${prevHash}|${JSON.stringify(payload)}`;
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

/**
 * Computes effective freshness & review status for a public record.
 * Never masks `superseded`, `conflicting`, `incomplete`, `unavailable`, or `unverified` statuses.
 */
export function evaluateRecordFreshness(record, referenceDate = DEFAULT_REFERENCE_DATE) {
  const rawStatus = record?.verificationStatus || VERIFICATION_STATUSES.UNVERIFIED;
  const intervalDays = Number(record?.reviewIntervalDays) > 0 ? Number(record.reviewIntervalDays) : 90;
  const ageDays = daysBetween(record?.lastVerifiedAt, referenceDate);

  const missingFields = [];
  if (!safeHttpUrl(record?.sourceUrl)) missingFields.push('sourceUrl');
  if (parseIsoDate(record?.publicationDate) === null) missingFields.push('publicationDate');
  if (parseIsoDate(record?.effectiveDate) === null) missingFields.push('effectiveDate');

  const combinedMissing = Array.from(new Set([...(record?.missingFields || []), ...missingFields]));
  const isStale = ageDays === null || ageDays > intervalDays;

  let effectiveStatus = rawStatus;
  let reviewRequired = false;
  let reason = 'Verified within review window.';

  if (rawStatus === VERIFICATION_STATUSES.SUPERSEDED) {
    effectiveStatus = VERIFICATION_STATUSES.SUPERSEDED;
    reviewRequired = false;
    reason = record?.supersededById
      ? `Superseded by ${record.supersededById}. Kept for amendment history.`
      : 'Superseded by a newer record.';
  } else if (rawStatus === VERIFICATION_STATUSES.CONFLICTING) {
    effectiveStatus = VERIFICATION_STATUSES.CONFLICTING;
    reviewRequired = true;
    reason = record?.conflictNote || 'Conflicting source claims flagged for reviewer resolution.';
  } else if (rawStatus === VERIFICATION_STATUSES.UNAVAILABLE) {
    effectiveStatus = VERIFICATION_STATUSES.UNAVAILABLE;
    reviewRequired = true;
    reason = record?.unavailableNote || 'Referenced source is currently unavailable.';
  } else if (rawStatus === VERIFICATION_STATUSES.INCOMPLETE || combinedMissing.length > 0) {
    effectiveStatus = VERIFICATION_STATUSES.INCOMPLETE;
    reviewRequired = true;
    reason = `Missing required provenance fields: ${combinedMissing.join(', ')}.`;
  } else if (rawStatus === VERIFICATION_STATUSES.UNVERIFIED) {
    effectiveStatus = VERIFICATION_STATUSES.UNVERIFIED;
    reviewRequired = true;
    reason = record?.contentKind === CONTENT_KINDS.GENERAL_GUIDANCE
      ? 'General civic guidance — not a verified official source.'
      : 'Unverified record awaiting reviewer confirmation.';
  } else if (isStale) {
    effectiveStatus = VERIFICATION_STATUSES.STALE;
    reviewRequired = true;
    reason = ageDays === null
      ? 'Last-verified timestamp is missing or invalid.'
      : `Last verified ${ageDays} days ago (exceeds ${intervalDays}-day review interval).`;
  }

  return {
    effectiveStatus,
    rawStatus,
    isStale,
    ageDays,
    reviewIntervalDays: intervalDays,
    missingFields: combinedMissing,
    reviewRequired,
    reason,
  };
}

/**
 * Validates a public housing allotment / waitlist notice record.
 * Rejects missing required metadata, unsafe URLs, invalid date order, and prohibited PII/credentials.
 */
export function validatePublicHousingRecord(record) {
  const errors = [];
  const warnings = [];

  if (!record || typeof record !== 'object') {
    return { valid: false, errors: ['Record must be an object.'], warnings: [], missingFields: [] };
  }

  const title = sanitizePlainText(record.title || '', { max: 200, multiline: false });
  const authority = sanitizePlainText(record.issuingAuthority || '', { max: 200, multiline: false });
  const level = record?.jurisdiction?.level || '';
  const region = sanitizePlainText(record?.jurisdiction?.region || '', { max: 120, multiline: false });
  const category = record?.category || '';
  const contentKind = record?.contentKind || CONTENT_KINDS.OFFICIAL_SOURCE;
  const status = record?.verificationStatus || VERIFICATION_STATUSES.UNVERIFIED;
  const missingFields = [];

  if (!title || title.length < 5) errors.push('Title must be at least 5 characters.');
  if (!authority || authority.length < 3) errors.push('Issuing authority is required.');
  if (!VALID_TIERS.has(level)) errors.push(`Jurisdiction level must be one of: ${Array.from(VALID_TIERS).join(', ')}.`);
  if (!region) errors.push('Jurisdiction region/state is required.');
  if (category && !VALID_CATEGORIES.has(category)) {
    errors.push(`Category must be one of: ${Array.from(VALID_CATEGORIES).join(', ')}.`);
  }
  if (!VALID_CONTENT_KINDS.has(contentKind)) {
    errors.push('Content kind must be official_source or general_guidance.');
  }
  if (!VALID_STATUSES.has(status)) {
    errors.push('Verification status is invalid.');
  }

  const rawUrl = typeof record.sourceUrl === 'string' ? record.sourceUrl.trim() : '';
  if (!rawUrl) {
    missingFields.push('sourceUrl');
    if (status === VERIFICATION_STATUSES.VERIFIED) {
      errors.push('Verified records require a valid HTTPS/HTTP source URL.');
    } else {
      warnings.push('Source URL is missing; record will be flagged incomplete.');
    }
  } else {
    const safeUrl = safeHttpUrl(rawUrl);
    if (!safeUrl) {
      errors.push('Source URL must be a valid http(s) URL without credentials.');
    } else if (!safeUrl.startsWith('https://')) {
      warnings.push('Source URL uses HTTP instead of HTTPS.');
    }
  }

  const pubMs = parseIsoDate(record.publicationDate);
  const effMs = parseIsoDate(record.effectiveDate);
  const verMs = parseIsoDate(record.lastVerifiedAt);

  if (!record.publicationDate) {
    missingFields.push('publicationDate');
    if (status === VERIFICATION_STATUSES.VERIFIED) {
      errors.push('Verified records require a valid publicationDate (YYYY-MM-DD).');
    }
  } else if (pubMs === null) {
    errors.push('publicationDate must be a valid YYYY-MM-DD date.');
  }

  if (!record.effectiveDate) {
    missingFields.push('effectiveDate');
    if (status === VERIFICATION_STATUSES.VERIFIED) {
      errors.push('Verified records require a valid effectiveDate (YYYY-MM-DD).');
    }
  } else if (effMs === null) {
    errors.push('effectiveDate must be a valid YYYY-MM-DD date.');
  }

  if (record.lastVerifiedAt && verMs === null) {
    errors.push('lastVerifiedAt must be a valid YYYY-MM-DD date.');
  }
  if (pubMs !== null && effMs !== null && effMs < pubMs) {
    errors.push('effectiveDate cannot be earlier than publicationDate.');
  }
  if (pubMs !== null && verMs !== null && verMs < pubMs) {
    warnings.push('lastVerifiedAt is earlier than publicationDate.');
  }

  const piiCheck = detectSensitiveData(record);
  if (piiCheck.hasSensitiveData) {
    errors.push(`Sensitive data detected and blocked: ${piiCheck.findings.join(', ')}.`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    missingFields,
  };
}

function normalizeTokenSet(text = '') {
  return new Set(
    String(text)
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((tok) => tok.length >= 3)
  );
}

function tokenJaccard(setA, setB) {
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const tok of setA) {
    if (setB.has(tok)) intersection += 1;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Duplicate detection comparing authority, jurisdiction level/region, notice code,
 * source URL, and title similarity.
 */
export function detectDuplicateRecords(candidate, existingRecords = []) {
  if (!candidate || typeof candidate !== 'object') {
    return { isDuplicate: false, matches: [] };
  }

  const candCode = String(candidate.noticeCode || '').trim().toUpperCase();
  const candLevel = String(candidate?.jurisdiction?.level || '').trim().toLowerCase();
  const candRegion = String(candidate?.jurisdiction?.region || '').trim().toLowerCase();
  const candAuthority = String(candidate.issuingAuthority || '').trim().toLowerCase();
  const candUrl = safeHttpUrl(candidate.sourceUrl || '').toLowerCase();
  const candTokens = normalizeTokenSet(candidate.title || '');

  const matches = [];

  for (const existing of existingRecords) {
    if (!existing || (candidate.id && existing.id === candidate.id)) continue;

    const exCode = String(existing.noticeCode || '').trim().toUpperCase();
    const exLevel = String(existing?.jurisdiction?.level || '').trim().toLowerCase();
    const exRegion = String(existing?.jurisdiction?.region || '').trim().toLowerCase();
    const exAuthority = String(existing.issuingAuthority || '').trim().toLowerCase();
    const exUrl = safeHttpUrl(existing.sourceUrl || '').toLowerCase();
    const exTokens = normalizeTokenSet(existing.title || '');

    const reasons = [];
    let score = 0;

    if (candCode && exCode && candCode === exCode) {
      reasons.push('Identical notice code');
      score = Math.max(score, 1.0);
    }

    const sameJurisdiction = candLevel && exLevel && candLevel === exLevel && candRegion === exRegion;
    const titleSim = tokenJaccard(candTokens, exTokens);

    if (sameJurisdiction && candAuthority && exAuthority && candAuthority === exAuthority && titleSim >= 0.45) {
      reasons.push(`Same authority & jurisdiction with similar title (${Math.round(titleSim * 100)}% overlap)`);
      score = Math.max(score, Number(titleSim.toFixed(2)));
    } else if (sameJurisdiction && candUrl && exUrl && candUrl === exUrl && titleSim >= 0.55) {
      reasons.push('Same jurisdiction, source URL, and very similar title');
      score = Math.max(score, Number(titleSim.toFixed(2)));
    } else if (sameJurisdiction && titleSim >= 0.7) {
      reasons.push(`Very high title similarity in same jurisdiction (${Math.round(titleSim * 100)}%)`);
      score = Math.max(score, Number(titleSim.toFixed(2)));
    }

    if (reasons.length > 0) {
      matches.push({
        existingId: existing.id,
        noticeCode: existing.noticeCode || '',
        title: existing.title || '',
        jurisdictionLevel: existing?.jurisdiction?.level || '',
        score,
        reasons,
      });
    }
  }

  matches.sort((a, b) => b.score - a.score);
  return {
    isDuplicate: matches.length > 0,
    matches,
  };
}

/**
 * Filter and sort public housing records while strictly respecting jurisdiction boundaries.
 */
export function filterPublicHousingRecords(
  records = PUBLIC_HOUSING_RECORDS,
  {
    tier = 'all',
    category = 'all',
    status = 'all',
    contentKind = 'all',
    region = 'all',
    query = '',
    referenceDate = DEFAULT_REFERENCE_DATE,
  } = {}
) {
  const q = String(query || '').trim().toLowerCase();

  return records
    .map((record) => ({
      ...record,
      freshness: evaluateRecordFreshness(record, referenceDate),
    }))
    .filter((record) => {
      if (tier !== 'all' && record.jurisdiction?.level !== tier) return false;
      if (category !== 'all' && record.category !== category) return false;
      if (contentKind !== 'all' && record.contentKind !== contentKind) return false;
      if (region !== 'all' && record.jurisdiction?.region !== region) return false;
      if (status !== 'all' && record.freshness.effectiveStatus !== status) return false;
      if (q) {
        const haystack = [
          record.noticeCode,
          record.title,
          record.plainTitle,
          record.issuingAuthority,
          record.jurisdiction?.level,
          record.jurisdiction?.region,
          record.jurisdiction?.district,
          record.jurisdiction?.localBody,
          record.summary,
          record.plainSummary,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      const orderA = JURISDICTION_TIERS.find((t) => t.id === a.jurisdiction?.level)?.order ?? 99;
      const orderB = JURISDICTION_TIERS.find((t) => t.id === b.jurisdiction?.level)?.order ?? 99;
      if (orderA !== orderB) return orderA - orderB;
      return String(b.lastVerifiedAt || '').localeCompare(String(a.lastVerifiedAt || ''));
    });
}

/**
 * Group filtered records cleanly by jurisdiction tier so rules never blur across levels.
 */
export function groupRecordsByJurisdiction(records = []) {
  return JURISDICTION_TIERS.map((tier) => ({
    tier,
    records: records.filter((rec) => rec.jurisdiction?.level === tier.id),
  })).filter((group) => group.records.length > 0);
}

/**
 * Create a sanitized user-entered note explicitly tagged as non-official.
 */
export function createUserNote({ text, referenceSuffix = '', stepId = '', createdAt = new Date().toISOString() } = {}) {
  const cleanText = sanitizePlainText(text || '', { max: 600, multiline: true });
  const cleanSuffix = sanitizePlainText(referenceSuffix || '', { max: 12, multiline: false });

  const sensitive = detectSensitiveData(`${cleanText} ${cleanSuffix}`);
  if (sensitive.hasSensitiveData) {
    return {
      ok: false,
      reason: 'SENSITIVE_DATA_BLOCKED',
      findings: sensitive.findings,
    };
  }
  if (!cleanText) {
    return {
      ok: false,
      reason: 'EMPTY_NOTE',
      findings: [],
    };
  }
  if (cleanSuffix && cleanSuffix.length > 6) {
    return {
      ok: false,
      reason: 'SUFFIX_TOO_LONG',
      findings: ['Keep reference suffix to 6 characters or fewer (e.g., last 4 chars).'],
    };
  }

  return {
    ok: true,
    note: {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sourceKind: 'user_note',
      isOfficialStatus: false,
      officialLabel: USER_NOTE_BADGE_LABEL,
      stepId: sanitizePlainText(stepId || '', { max: 60, multiline: false }),
      referenceSuffix: cleanSuffix,
      text: cleanText,
      createdAt,
    },
  };
}

/**
 * Compute guided journey & evidence checklist progress without making eligibility determinations.
 */
export function evaluateJourneyProgress({ completedSteps = [], checkedEvidence = [], userNotes = [] } = {}) {
  const totalSteps = CITIZEN_JOURNEY_STEPS.length;
  const doneSteps = CITIZEN_JOURNEY_STEPS.filter((s) => completedSteps.includes(s.id)).length;

  const requiredItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.requirement === 'required');
  const optionalItems = EVIDENCE_CHECKLIST_ITEMS.filter((i) => i.requirement === 'optional');

  const requiredDone = requiredItems.filter((i) => checkedEvidence.includes(i.id)).length;
  const optionalDone = optionalItems.filter((i) => checkedEvidence.includes(i.id)).length;

  const stepPercent = totalSteps > 0 ? Math.round((doneSteps / totalSteps) * 100) : 0;
  const requiredPercent = requiredItems.length > 0 ? Math.round((requiredDone / requiredItems.length) * 100) : 0;
  const overallPercent = Math.round((stepPercent + requiredPercent) / 2);

  return {
    totalSteps,
    completedStepsCount: doneSteps,
    stepPercent,
    requiredTotal: requiredItems.length,
    requiredDone,
    requiredPercent,
    optionalTotal: optionalItems.length,
    optionalDone,
    userNotesCount: Array.isArray(userNotes) ? userNotes.length : 0,
    overallPercent,
    readyForOfficialSubmissionCheck: requiredDone === requiredItems.length && doneSteps >= 3,
  };
}

/**
 * Build a plain-text printable summary strictly separating verified official sources,
 * general guidance, and user-entered personal notes.
 */
export function buildPrintableSummary({
  selectedRecord = null,
  completedSteps = [],
  checkedEvidence = [],
  userNotes = [],
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const lines = [
    'PUBLIC HOUSING ALLOTMENT DRAW & WAITLIST CORRECTION — CITIZEN PREPARATION SUMMARY',
    `Generated locally on: ${referenceDate}`,
    '',
    'INDEPENDENT PLATFORM NOTICE:',
    INDEPENDENT_DISCLAIMER,
    NO_LIVE_DATA_NOTICE,
    '',
  ];

  if (selectedRecord) {
    const freshness = evaluateRecordFreshness(selectedRecord, referenceDate);
    lines.push('--- SELECTED REFERENCE RECORD ---');
    lines.push(`Kind: ${selectedRecord.contentKind === CONTENT_KINDS.OFFICIAL_SOURCE ? 'Official Source Reference' : 'General Guidance (Non-binding)'}`);
    lines.push(`Notice Code: ${selectedRecord.noticeCode || 'N/A'}`);
    lines.push(`Title: ${redactSensitiveText(selectedRecord.title)}`);
    lines.push(`Jurisdiction Level: ${selectedRecord.jurisdiction?.level || 'N/A'}`);
    lines.push(`Region / Local Body: ${selectedRecord.jurisdiction?.region || 'N/A'}${selectedRecord.jurisdiction?.district ? ` / ${selectedRecord.jurisdiction.district}` : ''}${selectedRecord.jurisdiction?.localBody ? ` / ${selectedRecord.jurisdiction.localBody}` : ''}`);
    lines.push(`Issuing Authority: ${redactSensitiveText(selectedRecord.issuingAuthority)}`);
    lines.push(`Source URL: ${safeHttpUrl(selectedRecord.sourceUrl) || 'Missing / Not available'}`);
    lines.push(`Publication Date: ${selectedRecord.publicationDate || 'Not recorded'}`);
    lines.push(`Effective Date: ${selectedRecord.effectiveDate || 'Not recorded'}`);
    lines.push(`Last Verified: ${selectedRecord.lastVerifiedAt || 'Not recorded'}`);
    lines.push(`Verification / Freshness Status: ${freshness.effectiveStatus.toUpperCase()} (${freshness.reason})`);
    lines.push(`Official Next Step: ${redactSensitiveText(selectedRecord.nextStepGuidance || '')}`);
    lines.push('');
  }

  const progress = evaluateJourneyProgress({ completedSteps, checkedEvidence, userNotes });
  lines.push('--- GUIDED JOURNEY PROGRESS ---');
  lines.push(`Steps completed: ${progress.completedStepsCount}/${progress.totalSteps}`);
  lines.push(`Required evidence items ready: ${progress.requiredDone}/${progress.requiredTotal}`);
  lines.push(`Optional evidence items ready: ${progress.optionalDone}/${progress.optionalTotal}`);
  lines.push('');

  lines.push('--- EVIDENCE CHECKLIST ---');
  for (const item of EVIDENCE_CHECKLIST_ITEMS) {
    const mark = checkedEvidence.includes(item.id) ? '[x]' : '[ ]';
    lines.push(`${mark} (${item.requirement.toUpperCase()}) ${item.label}`);
  }
  lines.push('');

  lines.push(`--- ${USER_NOTE_BADGE_LABEL.toUpperCase()} ---`);
  if (!userNotes || userNotes.length === 0) {
    lines.push('No personal notes recorded.');
  } else {
    for (const note of userNotes) {
      const ref = note.referenceSuffix ? ` [Ref suffix: ${redactSensitiveText(note.referenceSuffix)}]` : '';
      lines.push(`- (${note.createdAt || 'undated'})${ref} ${redactSensitiveText(note.text)}`);
    }
  }
  lines.push('');
  lines.push('DISCLAIMER: Personal notes above are user-entered and do NOT represent official case status, eligibility confirmation, or submission proof.');

  return lines.join('\n');
}

/**
 * Governance engine supporting reviewer notes, duplicate-aware submissions,
 * versioned amendments, status transitions, and hash-chained auditable change history.
 *
 * Uses central `requirePermission` from `./accessControl.js`.
 */
export function createAllotmentGovernanceEngine({
  initialRecords = PUBLIC_HOUSING_RECORDS,
  enforceClientPermission = true,
  referenceDate = DEFAULT_REFERENCE_DATE,
} = {}) {
  const records = initialRecords.map((r) => ({
    ...r,
    jurisdiction: { ...(r.jurisdiction || {}) },
    versionHistory: Array.isArray(r.versionHistory) ? r.versionHistory.map((v) => ({ ...v })) : [],
    amendments: Array.isArray(r.amendments) ? r.amendments.map((a) => ({ ...a })) : [],
    reviewerNotes: Array.isArray(r.reviewerNotes) ? r.reviewerNotes.map((n) => ({ ...n })) : [],
    missingFields: Array.isArray(r.missingFields) ? [...r.missingFields] : [],
  }));

  const auditLog = [];

  function appendAudit({ actorId, action, targetId, previousStatus, nextStatus, note }) {
    const prevHash = auditLog.length > 0 ? auditLog[auditLog.length - 1].entryHash : 'GENESIS';
    const entryBase = {
      id: `aud-${auditLog.length + 1}`,
      actorRef: sanitizePlainText(actorId || 'unknown', { max: 40, multiline: false }),
      action,
      targetId,
      previousStatus: previousStatus || null,
      nextStatus: nextStatus || null,
      note: redactSensitiveText(sanitizePlainText(note || '', { max: 400, multiline: true })),
      timestamp: new Date().toISOString(),
      prevHash,
    };
    const entryHash = computeChainHash(prevHash, entryBase);
    const entry = { ...entryBase, entryHash };
    auditLog.push(entry);
    return entry;
  }

  function assertReviewPermission(actor) {
    if (enforceClientPermission) {
      requirePermission('publicHousingAllotment.review');
    } else if (!actor || actor.role !== 'admin') {
      const err = new Error('Reviewer/admin permission required.');
      err.code = 'PERMISSION_DENIED';
      throw err;
    }
  }

  function assertAuditPermission(actor) {
    if (enforceClientPermission) {
      requirePermission('publicHousingAllotment.audit');
    } else if (!actor || actor.role !== 'admin') {
      const err = new Error('Audit permission required.');
      err.code = 'PERMISSION_DENIED';
      throw err;
    }
  }

  return {
    listRecords() {
      return records.map((r) => ({
        ...r,
        freshness: evaluateRecordFreshness(r, referenceDate),
      }));
    },

    reviewRecord(actor, { recordId, decision, note, conflictNote = '', supersededById = null } = {}) {
      assertReviewPermission(actor);

      const cleanNote = sanitizePlainText(note || '', { max: 400, multiline: true });
      if (cleanNote.length < 5) {
        return { ok: false, reason: 'REASON_REQUIRED', message: 'Reviewer note must be at least 5 characters.' };
      }

      const sensitive = detectSensitiveData(`${cleanNote} ${conflictNote}`);
      if (sensitive.hasSensitiveData) {
        return { ok: false, reason: 'SENSITIVE_DATA_BLOCKED', findings: sensitive.findings };
      }

      const target = records.find((r) => r.id === recordId);
      if (!target) {
        return { ok: false, reason: 'NOT_FOUND', message: 'Record not found.' };
      }

      if (!VALID_STATUSES.has(decision)) {
        return { ok: false, reason: 'INVALID_STATUS', message: 'Unsupported moderation decision.' };
      }

      const freshness = evaluateRecordFreshness(target, referenceDate);

      if (decision === VERIFICATION_STATUSES.VERIFIED) {
        if (target.verificationStatus === VERIFICATION_STATUSES.CONFLICTING && !conflictNote) {
          return {
            ok: false,
            reason: 'UNRESOLVED_CONFLICT',
            message: 'Resolve conflict before marking record as verified (provide resolution note).',
          };
        }
        if (freshness.missingFields.length > 0) {
          return {
            ok: false,
            reason: 'INCOMPLETE_RECORD',
            message: `Cannot verify incomplete record. Missing: ${freshness.missingFields.join(', ')}.`,
          };
        }
      }

      const prevStatus = target.verificationStatus;
      target.verificationStatus = decision;
      if (decision === VERIFICATION_STATUSES.VERIFIED) {
        target.conflictNote = '';
        target.unavailableNote = '';
        target.lastVerifiedAt = referenceDate;
      } else if (decision === VERIFICATION_STATUSES.CONFLICTING) {
        target.conflictNote = sanitizePlainText(conflictNote || cleanNote, { max: 300 });
      } else if (decision === VERIFICATION_STATUSES.SUPERSEDED) {
        target.supersededById = supersededById || target.supersededById || null;
      }

      target.reviewerNotes.push({
        id: `rn-${target.reviewerNotes.length + 1}`,
        authorRole: actor?.role || 'admin',
        note: redactSensitiveText(cleanNote),
        recordedAt: referenceDate,
      });

      const nextVerNum = target.versionHistory.length + 1;
      target.versionHistory.push({
        version: `v${nextVerNum}.0`,
        date: referenceDate,
        summary: `Status updated from ${prevStatus} to ${decision}: ${redactSensitiveText(cleanNote)}`,
        status: decision,
      });

      target.amendments.push({
        id: `amd-${target.amendments.length + 1}`,
        date: referenceDate,
        type: 'reviewer_transition',
        summary: `${prevStatus} -> ${decision}: ${redactSensitiveText(cleanNote)}`,
      });

      const auditEntry = appendAudit({
        actorId: actor?.id || actor?.username || 'admin',
        action: 'REVIEW_STATUS_CHANGE',
        targetId: recordId,
        previousStatus: prevStatus,
        nextStatus: decision,
        note: cleanNote,
      });

      return { ok: true, record: { ...target, freshness: evaluateRecordFreshness(target, referenceDate) }, auditEntry };
    },

    proposeRecord(candidate, actor = null) {
      const validation = validatePublicHousingRecord(candidate);
      if (!validation.valid) {
        return { ok: false, reason: 'VALIDATION_FAILED', errors: validation.errors, warnings: validation.warnings };
      }

      const duplicate = detectDuplicateRecords(candidate, records);
      if (duplicate.isDuplicate) {
        return { ok: false, reason: 'DUPLICATE_DETECTED', matches: duplicate.matches };
      }

      const newRecord = {
        ...candidate,
        id: sanitizePlainText(candidate.id || `prop-${Date.now()}`, { max: 64, multiline: false }),
        title: sanitizePlainText(candidate.title, { max: 200, multiline: false }),
        issuingAuthority: sanitizePlainText(candidate.issuingAuthority, { max: 200, multiline: false }),
        sourceUrl: safeHttpUrl(candidate.sourceUrl || ''),
        verificationStatus: validation.missingFields.length > 0
          ? VERIFICATION_STATUSES.INCOMPLETE
          : VERIFICATION_STATUSES.UNVERIFIED,
        missingFields: validation.missingFields,
        versionHistory: [
          {
            version: 'v0.1',
            date: referenceDate,
            summary: 'Submitted for review (unverified until checked by a reviewer).',
            status: validation.missingFields.length > 0
              ? VERIFICATION_STATUSES.INCOMPLETE
              : VERIFICATION_STATUSES.UNVERIFIED,
          },
        ],
        amendments: [],
        reviewerNotes: [],
      };

      records.push(newRecord);
      appendAudit({
        actorId: actor?.id || 'contributor',
        action: 'PROPOSE_RECORD',
        targetId: newRecord.id,
        previousStatus: null,
        nextStatus: newRecord.verificationStatus,
        note: `Proposed ${newRecord.noticeCode || newRecord.title}`,
      });

      return { ok: true, record: newRecord, warnings: validation.warnings };
    },

    getAuditLog(actor) {
      assertAuditPermission(actor);
      return [...auditLog];
    },
  };
}

/**
 * Schema migration v0 -> v1 and safe rollback v1 -> v0 for local draft state.
 */
export function createDefaultDraftState(actorId = null) {
  return {
    version: SCHEMA_VERSION,
    actorId: actorId || null,
    consentGranted: false,
    selectedRecordId: PUBLIC_HOUSING_RECORDS[0]?.id || '',
    completedSteps: [],
    checkedEvidence: [],
    userNotes: [],
    plainLanguage: true,
    compactMode: false,
    updatedAt: '',
  };
}

export function migrateDraftState(raw) {
  if (!raw || typeof raw !== 'object') return createDefaultDraftState(null);
  const completedSteps = Array.isArray(raw.completedSteps)
    ? Array.from(new Set(raw.completedSteps.filter((id) => CITIZEN_JOURNEY_STEPS.some((s) => s.id === id))))
    : [];
  const checkedEvidence = Array.isArray(raw.checkedEvidence)
    ? Array.from(new Set(raw.checkedEvidence.filter((id) => EVIDENCE_CHECKLIST_ITEMS.some((i) => i.id === id))))
    : [];
  const userNotes = Array.isArray(raw.userNotes)
    ? raw.userNotes
        .filter((n) => n && typeof n.text === 'string' && !detectSensitiveData(n.text).hasSensitiveData)
        .map((n) => ({
          id: String(n.id || `note-${Math.random().toString(36).slice(2, 6)}`),
          sourceKind: 'user_note',
          isOfficialStatus: false,
          officialLabel: USER_NOTE_BADGE_LABEL,
          stepId: sanitizePlainText(n.stepId || '', { max: 60, multiline: false }),
          referenceSuffix: sanitizePlainText(n.referenceSuffix || '', { max: 6, multiline: false }),
          text: sanitizePlainText(n.text, { max: 600, multiline: true }),
          createdAt: String(n.createdAt || ''),
        }))
    : [];

  return {
    version: SCHEMA_VERSION,
    actorId: raw.actorId || null,
    consentGranted: Boolean(raw.consentGranted),
    selectedRecordId: typeof raw.selectedRecordId === 'string' ? raw.selectedRecordId : PUBLIC_HOUSING_RECORDS[0]?.id || '',
    completedSteps,
    checkedEvidence,
    userNotes,
    plainLanguage: raw.plainLanguage !== undefined ? Boolean(raw.plainLanguage) : true,
    compactMode: Boolean(raw.compactMode),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
  };
}

export function rollbackDraftState(state) {
  const migrated = migrateDraftState(state);
  return {
    version: 'chs-public-housing-allotment/v0',
    actorId: migrated.actorId,
    consentGranted: migrated.consentGranted,
    selectedRecordId: migrated.selectedRecordId,
    completedSteps: migrated.completedSteps,
    checkedEvidence: migrated.checkedEvidence,
    userNotes: migrated.userNotes,
    updatedAt: migrated.updatedAt,
  };
}
