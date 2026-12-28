/**
 * Urban Tree Census, Pruning Permission and Citizen Objection Register Service (#6087).
 *
 * Provides:
 * - Strict record validation & schema normalization
 * - Privacy-first PII detection & redaction (passwords, OTPs, 12-digit IDs,
 *   PAN, IFSC, bank accounts, JWT tokens, email addresses, phone numbers)
 * - Source freshness / expiry detection and automatic review-flag computation
 * - Duplicate detection (normalized title + authority + jurisdiction + URL)
 * - Strict jurisdiction boundary filtering & grouping
 * - Source version amendment history & hash-chained auditable change log
 * - Role-gated review/audit governance engine (`accessControl.js`)
 * - Checklist progress calculator & printable plain-language summary builder
 */

import {
  DEFAULT_STALE_DAYS,
  INITIAL_TREE_REGISTER_RECORDS,
  JURISDICTION_LEVELS,
  REGISTER_CATEGORIES,
  VERIFICATION_STATUSES,
  CONTENT_TYPES,
  GUIDED_JOURNEY_STEPS,
  EVIDENCE_CHECKLIST_ITEMS,
  SCHEMA_VERSION,
} from '../data/urbanTreeCensusData.js';
import { requirePermission } from './accessControl.js';

export const DISCLAIMER_TEXT =
  'Civic Help Setu is an independent civic-information platform. This register organizes published tree census references, permission rules, notices, and objection channels. It does not represent a government authority, verify live portal status, submit objections, make official decisions, or guarantee outcomes.';

export const USER_NOTE_LABEL = 'USER-ENTERED NOTE — NOT OFFICIAL STATUS';

const ALLOWED_JURISDICTION_IDS = new Set(JURISDICTION_LEVELS.map((j) => j.id));
const ALLOWED_CATEGORY_IDS = new Set(REGISTER_CATEGORIES.map((c) => c.id));
const ALLOWED_STATUS_IDS = new Set(VERIFICATION_STATUSES);
const ALLOWED_CONTENT_TYPES = new Set(Object.values(CONTENT_TYPES));

const PII_PATTERNS = [
  { id: 'JWT_TOKEN', label: 'auth token', regex: /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{8,}/g },
  { id: 'PASSWORD_FIELD', label: 'password/secret', regex: /\b(?:password|passwd|pwd|pin|mpin)\s*[:=]\s*\S+/gi },
  { id: 'OTP_CODE', label: 'OTP code', regex: /\botp\s*[:=\-#]?\s*\d{4,8}\b/gi },
  { id: 'AADHAAR_NUMBER', label: '12-digit ID/Aadhaar-like number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'PAN_NUMBER', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { id: 'IFSC_CODE', label: 'IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  { id: 'BANK_ACCOUNT', label: 'bank account number', regex: /\b(?:a\/c|account(?:\s*no\.?|\s*number)?|bank)\s*[:=#]?\s*\d{9,18}\b/gi },
  { id: 'EMAIL_ADDRESS', label: 'email address', regex: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { id: 'PHONE_NUMBER', label: 'phone number', regex: /(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g },
];

export function detectSensitiveData(input) {
  const text = typeof input === 'string' ? input : JSON.stringify(input ?? '');
  const matched = [];
  for (const rule of PII_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) {
      matched.push({ id: rule.id, label: rule.label });
    }
    rule.regex.lastIndex = 0;
  }
  return {
    hasSensitiveData: matched.length > 0,
    matches: matched,
  };
}

export function redactSensitiveText(input, maxLength = 800) {
  if (input === null || input === undefined) return '';
  let text = String(input);
  for (const rule of PII_PATTERNS) {
    rule.regex.lastIndex = 0;
    text = text.replace(rule.regex, `[REDACTED_${rule.id}]`);
    rule.regex.lastIndex = 0;
  }
  return text.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function isSafeHttpUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function daysSince(isoDate, referenceDate = new Date()) {
  if (!isoDate) return null;
  const then = new Date(isoDate);
  const now = referenceDate instanceof Date ? referenceDate : new Date(referenceDate);
  if (Number.isNaN(then.getTime()) || Number.isNaN(now.getTime())) return null;
  return Math.floor((now.getTime() - then.getTime()) / (1000 * 60 * 60 * 24));
}

export function isRecordStale(record, referenceDate = new Date()) {
  if (!record || record.contentType === CONTENT_TYPES.GENERAL_GUIDANCE) return false;
  if (record.verificationStatus === 'stale') return true;
  const age = daysSince(record.lastVerifiedAt, referenceDate);
  const threshold = Number(record.maxStaleDays) > 0 ? Number(record.maxStaleDays) : DEFAULT_STALE_DAYS;
  if (age === null) return true;
  return age > threshold;
}

export function computeReviewFlags(record, referenceDate = new Date()) {
  const flags = [];
  if (!record || typeof record !== 'object') return ['incomplete'];

  const isGuidance = record.contentType === CONTENT_TYPES.GENERAL_GUIDANCE;
  if (record.verificationStatus === 'superseded' || record.supersededBy) flags.push('superseded');
  if (record.verificationStatus === 'conflicting') flags.push('conflicting');
  if (record.verificationStatus === 'unavailable') flags.push('unavailable');
  if (isRecordStale(record, referenceDate)) flags.push('stale');
  if (!isGuidance && !isSafeHttpUrl(record.sourceUrl)) flags.push('missing-url');
  if (!record.authority || !record.jurisdictionLevel || !record.effectiveDate || !record.publishedDate) {
    flags.push('incomplete');
  }

  return Array.from(new Set(flags));
}

export function getEffectiveStatus(record, referenceDate = new Date()) {
  if (!record) return 'incomplete';
  if (record.contentType === CONTENT_TYPES.GENERAL_GUIDANCE) return 'guidance';
  if (record.verificationStatus === 'superseded' || record.supersededBy) return 'superseded';
  if (record.verificationStatus === 'conflicting') return 'conflicting';
  if (record.verificationStatus === 'unavailable') return 'unavailable';
  if (record.verificationStatus === 'incomplete') return 'incomplete';
  if (isRecordStale(record, referenceDate)) return 'stale';
  return record.verificationStatus || 'incomplete';
}

export function formatStatusBadge(status) {
  switch (status) {
    case 'verified':
      return { id: 'verified', label: 'Verified source', tone: 'verified' };
    case 'stale':
      return { id: 'stale', label: 'Stale — re-verify', tone: 'warning' };
    case 'conflicting':
      return { id: 'conflicting', label: 'Conflicting info', tone: 'danger' };
    case 'unavailable':
      return { id: 'unavailable', label: 'Source unavailable', tone: 'danger' };
    case 'superseded':
      return { id: 'superseded', label: 'Superseded', tone: 'muted' };
    case 'incomplete':
      return { id: 'incomplete', label: 'Incomplete record', tone: 'warning' };
    case 'guidance':
      return { id: 'guidance', label: 'General guidance', tone: 'info' };
    default:
      return { id: 'incomplete', label: 'Needs review', tone: 'warning' };
  }
}

export function normalizeDuplicateKey(record = {}) {
  const clean = (v) =>
    String(v || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  return [
    clean(record.title),
    clean(record.authority),
    clean(record.jurisdictionLevel),
    clean(record.cityOrDistrict || record.state),
    clean(record.sourceUrl),
  ].join('|');
}

export function detectDuplicates(candidate, existingRecords = []) {
  if (!candidate || typeof candidate !== 'object') return [];
  const candidateKey = normalizeDuplicateKey(candidate);
  const candidateUrl = String(candidate.sourceUrl || '').trim().toLowerCase();
  const candidateTitle = String(candidate.title || '').trim().toLowerCase();
  const candidateAuthority = String(candidate.authority || '').trim().toLowerCase();

  return existingRecords.filter((rec) => {
    if (!rec || (candidate.id && rec.id === candidate.id)) return false;
    if (normalizeDuplicateKey(rec) === candidateKey) return true;
    const sameUrl = candidateUrl && String(rec.sourceUrl || '').trim().toLowerCase() === candidateUrl;
    const sameTitleAndAuthority =
      candidateTitle &&
      candidateAuthority &&
      String(rec.title || '').trim().toLowerCase() === candidateTitle &&
      String(rec.authority || '').trim().toLowerCase() === candidateAuthority;
    return Boolean(sameUrl && sameTitleAndAuthority);
  });
}

export function validateRegisterRecord(input) {
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['Record payload must be an object.'], sensitiveMatches: [] };
  }

  const title = String(input.title || '').trim();
  const authority = String(input.authority || '').trim();
  const jurisdictionLevel = String(input.jurisdictionLevel || '').trim();
  const category = String(input.category || '').trim();
  const contentType = String(input.contentType || CONTENT_TYPES.OFFICIAL_SOURCE).trim();
  const verificationStatus = String(input.verificationStatus || 'incomplete').trim();
  const sourceUrl = String(input.sourceUrl || '').trim();
  const publishedDate = String(input.publishedDate || '').trim();
  const effectiveDate = String(input.effectiveDate || '').trim();
  const lastVerifiedAt = String(input.lastVerifiedAt || '').trim();
  const state = String(input.state || '').trim();

  if (title.length < 6) errors.push('Title must be at least 6 characters.');
  if (authority.length < 3) errors.push('Issuing authority is required.');
  if (!ALLOWED_JURISDICTION_IDS.has(jurisdictionLevel)) {
    errors.push(`Jurisdiction level must be one of: ${Array.from(ALLOWED_JURISDICTION_IDS).join(', ')}.`);
  }
  if (!ALLOWED_CATEGORY_IDS.has(category)) {
    errors.push(`Category must be one of: ${Array.from(ALLOWED_CATEGORY_IDS).join(', ')}.`);
  }
  if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
    errors.push(`Content type must be one of: ${Array.from(ALLOWED_CONTENT_TYPES).join(', ')}.`);
  }
  if (!ALLOWED_STATUS_IDS.has(verificationStatus)) {
    errors.push(`Verification status must be one of: ${Array.from(ALLOWED_STATUS_IDS).join(', ')}.`);
  }
  if (!state) errors.push('State or regional boundary is required.');

  if (contentType === CONTENT_TYPES.OFFICIAL_SOURCE && verificationStatus !== 'unavailable' && verificationStatus !== 'incomplete') {
    if (!isSafeHttpUrl(sourceUrl)) {
      errors.push('Official source records require a valid http:// or https:// source URL.');
    }
  } else if (sourceUrl && !isSafeHttpUrl(sourceUrl)) {
    errors.push('Source URL must start with http:// or https://.');
  }

  if (publishedDate && Number.isNaN(new Date(publishedDate).getTime())) {
    errors.push('Published date must be a valid ISO date.');
  }
  if (effectiveDate && Number.isNaN(new Date(effectiveDate).getTime())) {
    errors.push('Effective date must be a valid ISO date.');
  }
  if (publishedDate && effectiveDate) {
    if (new Date(effectiveDate).getTime() < new Date(publishedDate).getTime()) {
      errors.push('Effective date cannot be earlier than published date.');
    }
  }
  if (lastVerifiedAt && Number.isNaN(new Date(lastVerifiedAt).getTime())) {
    errors.push('Last-verified timestamp must be a valid ISO date/time.');
  }
  if (verificationStatus === 'verified' && !lastVerifiedAt) {
    errors.push('Verified records must include a last-verified timestamp.');
  }

  const sensitiveCheck = detectSensitiveData({
    title: input.title,
    summary: input.summary,
    objectionWindowNote: input.objectionWindowNote,
    authority: input.authority,
    caveats: input.caveats,
    reviewerNote: input.reviewerNote,
  });
  if (sensitiveCheck.hasSensitiveData) {
    errors.push(
      `Sensitive data detected (${sensitiveCheck.matches.map((m) => m.label).join(', ')}). Remove personal identifiers and credentials before saving.`
    );
  }

  return {
    valid: errors.length === 0,
    errors,
    sensitiveMatches: sensitiveCheck.matches,
  };
}

export function filterRegisterRecords(records = [], filters = {}, referenceDate = new Date()) {
  const {
    query = '',
    jurisdictionLevel = 'all',
    category = 'all',
    status = 'all',
    state = 'all',
    flaggedOnly = false,
  } = filters;

  const q = String(query || '').trim().toLowerCase();

  return records.filter((rec) => {
    if (!rec) return false;
    if (jurisdictionLevel !== 'all' && rec.jurisdictionLevel !== jurisdictionLevel) return false;
    if (category !== 'all' && rec.category !== category) return false;
    if (state !== 'all' && rec.state !== state) return false;

    const effectiveStatus = getEffectiveStatus(rec, referenceDate);
    if (status !== 'all' && effectiveStatus !== status) return false;

    const reviewFlags = computeReviewFlags(rec, referenceDate);
    if (flaggedOnly && reviewFlags.length === 0) return false;

    if (q) {
      const haystack = [
        rec.title,
        rec.authority,
        rec.state,
        rec.cityOrDistrict,
        rec.portalName,
        rec.summary,
        rec.objectionWindowNote,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

export function groupByJurisdiction(records = []) {
  return JURISDICTION_LEVELS.map((tier) => ({
    ...tier,
    records: records.filter((r) => r.jurisdictionLevel === tier.id),
  }));
}

export function computeChecklistProgress(checkedIds = [], items = EVIDENCE_CHECKLIST_ITEMS) {
  const checkedSet = new Set(Array.isArray(checkedIds) ? checkedIds : []);
  const requiredItems = items.filter((item) => item.required);
  const optionalItems = items.filter((item) => !item.required);

  const requiredDone = requiredItems.filter((item) => checkedSet.has(item.id)).length;
  const optionalDone = optionalItems.filter((item) => checkedSet.has(item.id)).length;
  const totalDone = requiredDone + optionalDone;
  const totalCount = items.length;

  return {
    requiredTotal: requiredItems.length,
    requiredDone,
    requiredPercent: requiredItems.length ? Math.round((requiredDone / requiredItems.length) * 100) : 0,
    optionalTotal: optionalItems.length,
    optionalDone,
    totalCount,
    totalDone,
    overallPercent: totalCount ? Math.round((totalDone / totalCount) * 100) : 0,
  };
}

function stableHash(input) {
  const str = String(input || '');
  let h1 = 0xdeadbeef ^ str.length;
  let h2 = 0x41c6ce57 ^ str.length;
  for (let i = 0; i < str.length; i += 1) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export function verifyAuditChain(auditLog = []) {
  let prevHash = 'GENESIS';
  for (let i = 0; i < auditLog.length; i += 1) {
    const entry = auditLog[i];
    if (entry.prevHash !== prevHash) {
      return { valid: false, brokenAtIndex: i, reason: 'Previous hash mismatch.' };
    }
    const expected = stableHash(
      JSON.stringify({
        seq: entry.seq,
        action: entry.action,
        recordId: entry.recordId,
        note: entry.note,
        timestamp: entry.timestamp,
        prevHash: entry.prevHash,
      })
    );
    if (entry.hash !== expected) {
      return { valid: false, brokenAtIndex: i, reason: 'Entry checksum mismatch.' };
    }
    prevHash = entry.hash;
  }
  return { valid: true, brokenAtIndex: -1, count: auditLog.length };
}

function nextMinorVersion(currentVersion) {
  const parts = String(currentVersion || '1.0').split('.').map((n) => Number(n));
  if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return '1.1';
  return `${parts[0]}.${parts[1] + 1}`;
}

export function createUrbanTreeCensusGovernanceEngine({
  initialRecords = INITIAL_TREE_REGISTER_RECORDS,
  enforceClientPermission = true,
} = {}) {
  let records = initialRecords.map((rec) => ({
    ...rec,
    amendmentHistory: Array.isArray(rec.amendmentHistory) ? rec.amendmentHistory.map((h) => ({ ...h })) : [],
    caveats: Array.isArray(rec.caveats) ? [...rec.caveats] : [],
  }));
  const auditLog = [];

  function appendAudit({ action, recordId, note, actorLabel = 'reviewer' }) {
    const prevHash = auditLog.length ? auditLog[auditLog.length - 1].hash : 'GENESIS';
    const seq = auditLog.length + 1;
    const sanitizedNote = redactSensitiveText(note || '', 300);
    const timestamp = new Date().toISOString();
    const hash = stableHash(
      JSON.stringify({ seq, action, recordId, note: sanitizedNote, timestamp, prevHash })
    );
    const entry = { seq, action, recordId, actorLabel, note: sanitizedNote, timestamp, prevHash, hash };
    auditLog.push(entry);
    return entry;
  }

  function assertReview() {
    if (enforceClientPermission) requirePermission('urbanTreeCensus.review');
  }

  function assertAudit() {
    if (enforceClientPermission) requirePermission('urbanTreeCensus.audit');
  }

  return {
    getRecords() {
      return records.map((rec) => ({
        ...rec,
        amendmentHistory: rec.amendmentHistory.map((h) => ({ ...h })),
        caveats: [...rec.caveats],
      }));
    },

    submitRecord(input) {
      assertReview();
      const validation = validateRegisterRecord(input);
      if (!validation.valid) {
        return { ok: false, errors: validation.errors, duplicates: [] };
      }

      const duplicates = detectDuplicates(input, records);
      if (duplicates.length > 0) {
        return {
          ok: false,
          errors: [`Duplicate record detected matching "${duplicates[0].title}". Update or supersede the existing record instead.`],
          duplicates: duplicates.map((d) => ({ id: d.id, title: d.title, authority: d.authority })),
        };
      }

      const nowIso = new Date().toISOString();
      const newRecord = {
        id: input.id || `utc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        title: redactSensitiveText(input.title, 180),
        category: input.category,
        contentType: input.contentType || CONTENT_TYPES.OFFICIAL_SOURCE,
        authority: redactSensitiveText(input.authority, 160),
        jurisdictionLevel: input.jurisdictionLevel,
        state: redactSensitiveText(input.state, 80),
        cityOrDistrict: redactSensitiveText(input.cityOrDistrict || input.state, 80),
        portalName: redactSensitiveText(input.portalName || input.authority, 140),
        sourceUrl: String(input.sourceUrl || '').trim(),
        publishedDate: input.publishedDate || '',
        effectiveDate: input.effectiveDate || '',
        lastVerifiedAt: input.lastVerifiedAt || '',
        maxStaleDays: Number(input.maxStaleDays) > 0 ? Number(input.maxStaleDays) : DEFAULT_STALE_DAYS,
        verificationStatus: input.verificationStatus || 'incomplete',
        version: input.version || '1.0',
        supersededBy: '',
        objectionWindowNote: redactSensitiveText(input.objectionWindowNote || '', 300),
        summary: redactSensitiveText(input.summary || '', 500),
        caveats: Array.isArray(input.caveats) ? input.caveats.map((c) => redactSensitiveText(c, 220)) : [],
        amendmentHistory: [
          {
            version: input.version || '1.0',
            date: input.publishedDate || nowIso.slice(0, 10),
            summary: redactSensitiveText(input.reviewerNote || 'Added via review workflow.', 220),
            sourceUrl: String(input.sourceUrl || '').trim(),
          },
        ],
      };

      records = [newRecord, ...records];
      appendAudit({
        action: 'record.created',
        recordId: newRecord.id,
        note: input.reviewerNote || `Created ${newRecord.title}`,
      });
      return { ok: true, record: newRecord, errors: [], duplicates: [] };
    },

    reviewRecord({ recordId, nextStatus, reason, supersededBy = '', updatedSourceUrl = '' }) {
      assertReview();
      const idx = records.findIndex((r) => r.id === recordId);
      if (idx === -1) {
        return { ok: false, errors: ['Record not found.'] };
      }
      if (!ALLOWED_STATUS_IDS.has(nextStatus)) {
        return { ok: false, errors: [`Invalid status: ${nextStatus}`] };
      }
      const cleanReason = String(reason || '').trim();
      if (cleanReason.length < 5) {
        return { ok: false, errors: ['Reviewer note (at least 5 characters) is required for auditability.'] };
      }
      if (detectSensitiveData(cleanReason).hasSensitiveData) {
        return { ok: false, errors: ['Reviewer note contains sensitive personal data or credentials.'] };
      }
      if (updatedSourceUrl && !isSafeHttpUrl(updatedSourceUrl)) {
        return { ok: false, errors: ['Updated source URL must start with http:// or https://.'] };
      }

      const current = records[idx];
      const nextVersion = nextMinorVersion(current.version);
      const nowIso = new Date().toISOString();
      const updated = {
        ...current,
        verificationStatus: nextStatus,
        version: nextVersion,
        sourceUrl: updatedSourceUrl ? updatedSourceUrl.trim() : current.sourceUrl,
        supersededBy: nextStatus === 'superseded' ? String(supersededBy || '').trim() : current.supersededBy,
        lastVerifiedAt: nextStatus === 'verified' ? nowIso : current.lastVerifiedAt,
        amendmentHistory: [
          ...current.amendmentHistory,
          {
            version: nextVersion,
            date: nowIso.slice(0, 10),
            summary: `[${nextStatus}] ${redactSensitiveText(cleanReason, 220)}`,
            sourceUrl: updatedSourceUrl ? updatedSourceUrl.trim() : current.sourceUrl,
          },
        ],
      };

      records = records.map((r, i) => (i === idx ? updated : r));
      appendAudit({
        action: `record.status.${nextStatus}`,
        recordId,
        note: `${current.verificationStatus} -> ${nextStatus}: ${cleanReason}`,
      });
      return { ok: true, record: updated, errors: [] };
    },

    getAuditLog() {
      assertAudit();
      return auditLog.map((e) => ({ ...e }));
    },
  };
}

export function buildPrintableSummary({
  records = [],
  checkedIds = [],
  userNotes = [],
  selectedJurisdiction = 'all',
  selectedState = '',
  generatedAt = new Date().toISOString(),
} = {}) {
  const progress = computeChecklistProgress(checkedIds, EVIDENCE_CHECKLIST_ITEMS);
  const safeNotes = (Array.isArray(userNotes) ? userNotes : []).map((n) => ({
    label: USER_NOTE_LABEL,
    category: redactSensitiveText(n.category || 'general', 40),
    text: redactSensitiveText(n.text || '', 500),
    createdAt: String(n.createdAt || ''),
  }));

  const grouped = groupByJurisdiction(records)
    .filter((group) => group.records.length > 0)
    .map((group) => ({
      jurisdictionLevel: group.id,
      jurisdictionLabel: group.label,
      records: group.records.map((r) => ({
        id: r.id,
        title: r.title,
        authority: r.authority,
        state: r.state,
        cityOrDistrict: r.cityOrDistrict,
        effectiveStatus: getEffectiveStatus(r),
        sourceUrl: isSafeHttpUrl(r.sourceUrl) ? r.sourceUrl : '',
        effectiveDate: r.effectiveDate || 'Not specified',
        lastVerifiedAt: r.lastVerifiedAt || 'Not verified',
        version: r.version,
      })),
    }));

  return {
    schemaVersion: SCHEMA_VERSION,
    generatedAt,
    disclaimer: DISCLAIMER_TEXT,
    filters: {
      selectedJurisdiction,
      selectedState: redactSensitiveText(selectedState, 60),
    },
    checklistProgress: progress,
    journeySteps: GUIDED_JOURNEY_STEPS.map((s, i) => `${i + 1}. ${s.title}`),
    jurisdictionGroups: grouped,
    userEnteredNotes: safeNotes,
  };
}
