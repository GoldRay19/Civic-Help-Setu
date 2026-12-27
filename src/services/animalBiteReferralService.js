/**
 * Domain service for Stray Animal Bite Incident Referral and Municipal Response Coordination.
 *
 * Enforces:
 * - Privacy & PII redaction (Aadhaar-like 12-digit numbers, emails, phone numbers,
 *   passwords/OTPs, PAN/IFSC/bank-like strings)
 * - Structured record validation & duplicate detection
 * - Source freshness/expiry evaluation and jurisdiction boundary separation
 * - Status integrity (user-entered notes are never treated as official status)
 * - Role-gated review controls using accessControl.requirePermission
 * - Auditable change history with amendment versioning
 */

import {
  INITIAL_SOURCE_RECORDS,
  STALE_THRESHOLD_DAYS,
  VERIFICATION_STATUSES,
  EVIDENCE_CHECKLIST_ITEMS,
  WORKSPACE_FIELDS,
  JURISDICTION_LEVELS,
} from '../data/animalBiteReferralData.js';
import { requirePermission } from './accessControl.js';

const ALLOWED_JURISDICTION_IDS = new Set(
  JURISDICTION_LEVELS.filter((j) => j.id !== 'all').map((j) => j.id)
);

const SENSITIVE_PATTERNS = Object.freeze([
  { name: 'aadhaar_like', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, replacement: '[REDACTED-ID]' },
  { name: 'pan_like', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi, replacement: '[REDACTED-PAN]' },
  { name: 'email', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, replacement: '[REDACTED-EMAIL]' },
  { name: 'phone_in', regex: /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g, replacement: '[REDACTED-PHONE]' },
  { name: 'ifsc_like', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi, replacement: '[REDACTED-IFSC]' },
  {
    name: 'secret_keyword',
    regex: /\b(password|passwd|otp|pin|cvv|passcode)\s*[:=]\s*\S+/gi,
    replacement: '$1: [REDACTED-SECRET]',
  },
]);

export function sanitizeText(value) {
  return String(value ?? '').replace(/[<>]/g, '').trim();
}

export function detectSensitiveData(text) {
  const input = String(text ?? '');
  const matches = [];
  for (const rule of SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(input)) {
      matches.push(rule.name);
    }
    rule.regex.lastIndex = 0;
  }
  return matches;
}

export function redactSensitiveText(text) {
  let output = sanitizeText(text);
  const redactedTypes = [];
  for (const rule of SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(output)) {
      redactedTypes.push(rule.name);
      rule.regex.lastIndex = 0;
      output = output.replace(rule.regex, rule.replacement);
    }
    rule.regex.lastIndex = 0;
  }
  return { text: output, redactedTypes };
}

export function isValidIsoDate(value) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function isSafeOfficialUrl(url) {
  if (!url) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function createLocalDate(now = new Date()) {
  const offset = now.getTimezoneOffset() * 60000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

/**
 * Evaluates freshness and review flags for a structured source record.
 */
export function evaluateSourceFreshness(record, options = {}) {
  const now = options.now ? new Date(options.now) : new Date();
  const staleDays = Number.isFinite(options.staleDays) ? options.staleDays : STALE_THRESHOLD_DAYS;

  const status = record?.verificationStatus || 'unverified';
  const flags = [];

  if (status === 'superseded') flags.push('superseded');
  if (status === 'conflicting') flags.push('conflicting');
  if (status === 'unavailable') flags.push('unavailable');
  if (status === 'incomplete') flags.push('incomplete');
  if (status === 'unverified') flags.push('unverified');

  if (!record?.publishedDate || !record?.sourceUrl) {
    if (!flags.includes('incomplete')) flags.push('incomplete');
  }

  let ageDays = null;
  let isStale = status === 'stale';

  if (record?.lastVerifiedAt && isValidIsoDate(record.lastVerifiedAt)) {
    const verifiedDate = new Date(`${record.lastVerifiedAt}T00:00:00Z`);
    ageDays = Math.floor((now.getTime() - verifiedDate.getTime()) / 86400000);
    if (ageDays > staleDays) {
      isStale = true;
    }
  } else if (status === 'verified') {
    isStale = true;
  }

  if (isStale && !flags.includes('stale')) flags.push('stale');

  const needsReview = flags.some((flag) =>
    ['stale', 'conflicting', 'incomplete', 'unavailable', 'unverified'].includes(flag)
  );

  return {
    effectiveStatus: isStale && status === 'verified' ? 'stale' : status,
    ageDays,
    isStale,
    needsReview,
    flags,
  };
}

/**
 * Validates citizen referral form fields and flags sensitive data leaks.
 */
export function validateCitizenForm(form = {}) {
  const errors = {};
  const privacyWarnings = {};

  for (const fieldDef of WORKSPACE_FIELDS) {
    const rawValue = String(form[fieldDef.key] ?? '');
    if (rawValue.length > fieldDef.maxLength) {
      errors[fieldDef.key] = `Keep this entry under ${fieldDef.maxLength} characters.`;
    }
    if (fieldDef.type === 'date' && rawValue && !isValidIsoDate(rawValue)) {
      errors[fieldDef.key] = 'Enter a valid calendar date (YYYY-MM-DD).';
    }
    const sensitive = detectSensitiveData(rawValue);
    if (sensitive.length > 0) {
      privacyWarnings[fieldDef.key] =
        'Possible personal or secret data detected. Remove or redact before saving or printing.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    privacyWarnings,
    hasPrivacyWarnings: Object.keys(privacyWarnings).length > 0,
  };
}

/**
 * Validates a new or edited public source record.
 */
export function validatePublicSourceRecord(record = {}) {
  const errors = {};
  const title = sanitizeText(record.title);
  const authority = sanitizeText(record.issuingAuthority);
  const scope = sanitizeText(record.jurisdictionScope);
  const url = sanitizeText(record.sourceUrl);

  if (!title || title.length < 4) {
    errors.title = 'Provide a descriptive record title (at least 4 characters).';
  }
  if (!authority || authority.length < 4) {
    errors.issuingAuthority = 'Specify the issuing government authority or statutory body.';
  }
  if (!ALLOWED_JURISDICTION_IDS.has(record.jurisdictionLevel)) {
    errors.jurisdictionLevel = 'Select a valid jurisdiction tier (national, state, district, municipal, or agency).';
  }
  if (!scope || scope.length < 3) {
    errors.jurisdictionScope = 'Specify the exact geographic or agency boundary.';
  }
  if (!isSafeOfficialUrl(url)) {
    errors.sourceUrl = 'Provide a valid http:// or https:// source URL.';
  }
  if (record.publishedDate && !isValidIsoDate(record.publishedDate)) {
    errors.publishedDate = 'Publication date must be YYYY-MM-DD.';
  }
  if (record.effectiveDate && !isValidIsoDate(record.effectiveDate)) {
    errors.effectiveDate = 'Effective date must be YYYY-MM-DD.';
  }
  if (record.lastVerifiedAt && !isValidIsoDate(record.lastVerifiedAt)) {
    errors.lastVerifiedAt = 'Last verified date must be YYYY-MM-DD.';
  }
  if (record.verificationStatus && !VERIFICATION_STATUSES.includes(record.verificationStatus)) {
    errors.verificationStatus = 'Invalid verification status.';
  }

  const combinedText = `${title} ${authority} ${record.summary || ''} ${record.contactNote || ''}`;
  if (detectSensitiveData(combinedText).length > 0) {
    errors.privacy = 'Public records must not contain personal phone numbers, emails, IDs, or secrets.';
  }

  return { valid: Object.keys(errors).length === 0, errors };
}

function normalizeForDuplicate(value) {
  return sanitizeText(value).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/**
 * Checks if a candidate public record duplicates an existing record.
 */
export function detectDuplicateSourceRecord(candidate, existingRecords = []) {
  const candTitle = normalizeForDuplicate(candidate?.title);
  const candUrl = sanitizeText(candidate?.sourceUrl).toLowerCase().replace(/\/+$/, '');
  const candJurisdiction = candidate?.jurisdictionLevel || '';

  return existingRecords.find((item) => {
    if (candidate?.id && item.id === candidate.id) return false;
    const sameTitleAndJurisdiction =
      candTitle &&
      normalizeForDuplicate(item.title) === candTitle &&
      item.jurisdictionLevel === candJurisdiction;
    const sameUrlAndTitle =
      candUrl &&
      sanitizeText(item.sourceUrl).toLowerCase().replace(/\/+$/, '') === candUrl &&
      normalizeForDuplicate(item.title) === candTitle;
    return Boolean(sameTitleAndJurisdiction || sameUrlAndTitle);
  }) || null;
}

/**
 * Checks if a citizen chronology note duplicates an existing note on the same date.
 */
export function detectDuplicateChronologyEntry(candidate, existingEntries = []) {
  const candText = normalizeForDuplicate(candidate?.text);
  const candDate = sanitizeText(candidate?.date);
  if (!candText) return null;

  return existingEntries.find((entry) => {
    return (
      normalizeForDuplicate(entry.text) === candText &&
      sanitizeText(entry.date) === candDate
    );
  }) || null;
}

/**
 * Filters records strictly within a single jurisdiction boundary without mixing rules.
 */
export function filterSourcesByJurisdiction(records = [], level = 'all', options = {}) {
  const includeSuperseded = options.includeSuperseded !== false;
  const search = normalizeForDuplicate(options.query || '');

  return records.filter((record) => {
    if (level !== 'all' && record.jurisdictionLevel !== level) return false;
    if (!includeSuperseded && record.verificationStatus === 'superseded') return false;
    if (search) {
      const haystack = normalizeForDuplicate(
        `${record.title} ${record.issuingAuthority} ${record.jurisdictionScope} ${record.summary}`
      );
      return haystack.includes(search);
    }
    return true;
  });
}

/**
 * Groups records by jurisdiction tier so rules from different authorities are never merged into one unqualified list.
 */
export function groupSourcesByJurisdiction(records = []) {
  const groups = {
    national: [],
    state: [],
    district: [],
    municipal: [],
    agency: [],
  };
  for (const record of records) {
    const key = ALLOWED_JURISDICTION_IDS.has(record.jurisdictionLevel) ? record.jurisdictionLevel : 'national';
    groups[key].push(record);
  }
  return groups;
}

/**
 * Creates a privacy-safe user-entered chronology entry.
 * Explicitly enforces `entryOrigin: 'user_entered'` and `isOfficialStatus: false`.
 */
export function createChronologyEntry({ text, date, category = 'general', actorRole = 'citizen' } = {}) {
  const { text: redacted, redactedTypes } = redactSensitiveText(text);
  return {
    id: `chr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    date: date && isValidIsoDate(date) ? date : createLocalDate(),
    category,
    text: redacted,
    redactedTypes,
    entryOrigin: 'user_entered',
    isOfficialStatus: false,
    officialStatusLabel: 'User-entered note — NOT an official case status',
    recordedByRole: actorRole === 'admin' ? 'reviewer_note' : 'resident_note',
  };
}

/**
 * Computes checklist progress, distinguishing required vs optional items.
 */
export function calculateChecklistProgress(checkedMap = {}) {
  const total = EVIDENCE_CHECKLIST_ITEMS.length;
  const requiredItems = EVIDENCE_CHECKLIST_ITEMS.filter((item) => item.required);
  const optionalItems = EVIDENCE_CHECKLIST_ITEMS.filter((item) => !item.required);

  const completedCount = EVIDENCE_CHECKLIST_ITEMS.filter((item, index) =>
    Boolean(checkedMap[item.id] ?? checkedMap[index])
  ).length;
  const requiredCompleted = requiredItems.filter((item) => {
    const idx = EVIDENCE_CHECKLIST_ITEMS.indexOf(item);
    return Boolean(checkedMap[item.id] ?? checkedMap[idx]);
  }).length;
  const optionalCompleted = optionalItems.filter((item) => {
    const idx = EVIDENCE_CHECKLIST_ITEMS.indexOf(item);
    return Boolean(checkedMap[item.id] ?? checkedMap[idx]);
  }).length;

  return {
    total,
    completedCount,
    remainingCount: total - completedCount,
    percent: Math.round((completedCount / total) * 100),
    requiredTotal: requiredItems.length,
    requiredCompleted,
    optionalTotal: optionalItems.length,
    optionalCompleted,
  };
}

/**
 * Builds a redacted enquiry message draft.
 */
export function buildEnquiryDraft(form = {}) {
  const lines = WORKSPACE_FIELDS
    .filter((f) => sanitizeText(form[f.key]))
    .map((f) => `${f.label}: ${redactSensitiveText(form[f.key]).text}`);

  return [
    'Subject: Request for official information about animal bite care referral',
    '',
    'Hello,',
    '',
    'I am seeking verified information regarding the applicable public procedure and facility contact.',
    ...(lines.length ? lines : ['(No non-sensitive details entered yet.)']),
    '',
    'Please confirm the current facility/department jurisdiction, required steps, and official acknowledgement reference.',
    'Note: This message was drafted on an independent civic-information tool and is not an official filing.',
    '',
    'Thank you.',
  ].join('\n');
}

/**
 * Builds a printable / downloadable privacy-safe summary text.
 */
export function buildPrintableSummary({ form = {}, checked = {}, notes = '', chronology = [], sources = [] } = {}) {
  const progress = calculateChecklistProgress(checked);
  const redactedNotes = redactSensitiveText(notes).text;
  const lines = [
    'Animal Bite First-Response and Care Locator — Privacy-Safe Summary',
    '=================================================================',
    `Prepared on: ${createLocalDate()}`,
    'Platform status: Independent civic-information tool (NOT a government authority).',
    'Status integrity: User-entered notes are NOT official case status, eligibility, or approvals.',
    '',
    'JURISDICTION & NON-SENSITIVE DETAILS',
    ...WORKSPACE_FIELDS.map(
      (f) => `${f.label}: ${redactSensitiveText(form[f.key]).text || 'Not provided'}`
    ),
    '',
    `CHECKLIST PROGRESS: ${progress.completedCount}/${progress.total} (${progress.percent}%) | Required: ${progress.requiredCompleted}/${progress.requiredTotal}`,
    ...EVIDENCE_CHECKLIST_ITEMS.map((item, index) => {
      const done = Boolean(checked[item.id] ?? checked[index]);
      const tag = item.required ? '[REQUIRED]' : '[OPTIONAL]';
      return `${done ? '[x]' : '[ ]'} ${tag} ${item.label.en}`;
    }),
    '',
    'USER-ENTERED INCIDENT CHRONOLOGY (NOT OFFICIAL STATUS)',
    ...(chronology.length
      ? chronology.map((entry) => `- ${entry.date} [USER NOTE] ${redactSensitiveText(entry.text).text}`)
      : ['- No user-entered chronology entries recorded.']),
    '',
    'USER NOTES (REDACTED)',
    redactedNotes || 'None',
    '',
    'AUTHORITATIVE SOURCE REFERENCES',
    ...sources.map((src) => {
      const fresh = evaluateSourceFreshness(src);
      return `- [${src.jurisdictionLevel.toUpperCase()} | ${fresh.effectiveStatus.toUpperCase()}] ${src.title} — ${src.sourceUrl} (Authority: ${src.issuingAuthority}; Verified: ${src.lastVerifiedAt || 'Not yet verified'})`;
    }),
    '',
    'PRIVACY REMINDER: Do not store Aadhaar numbers, OTPs, passwords, bank credentials, or ID copies.',
  ];
  return lines.join('\n');
}

function nextVersionString(currentVersion = '1.0') {
  const parts = String(currentVersion).split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 2 || parts.some(Number.isNaN)) return '1.1';
  return `${parts[0]}.${parts[1] + 1}`;
}

/**
 * Governance engine for reviewing public source records, submitting flags,
 * preventing duplicates, preserving amendment history, and auditing changes.
 * Privileged mutations enforce `accessControl.requirePermission`.
 */
export function createAnimalBiteReferralGovernanceEngine({
  initialRecords = INITIAL_SOURCE_RECORDS,
  initialAuditLog = [],
  initialFlags = [],
  enforceClientPermission = true,
  onPersist = null,
} = {}) {
  let records = initialRecords.map((r) => ({ ...r, amendmentHistory: [...(r.amendmentHistory || [])] }));
  let auditLog = [...initialAuditLog];
  let flags = [...initialFlags];

  function persist() {
    if (typeof onPersist === 'function') {
      onPersist({ records, auditLog, flags });
    }
  }

  function appendAudit({ action, recordId, summary, actor, reason }) {
    const prevHash = auditLog.length ? auditLog[auditLog.length - 1].entryHash : 'genesis';
    const timestamp = new Date().toISOString();
    const raw = `${prevHash}|${timestamp}|${action}|${recordId}|${actor?.id || 'system'}|${summary}`;
    let hash = 5381;
    for (let i = 0; i < raw.length; i += 1) {
      hash = ((hash << 5) + hash) + raw.charCodeAt(i);
      hash |= 0;
    }
    const entry = {
      id: `aud-${Date.now()}-${auditLog.length + 1}`,
      timestamp,
      action,
      recordId,
      summary: redactSensitiveText(summary).text,
      reason: redactSensitiveText(reason || '').text,
      actorLabel: actor?.username || actor?.id || 'Reviewer',
      prevHash,
      entryHash: `h_${Math.abs(hash).toString(16).padStart(8, '0')}`,
    };
    auditLog = [...auditLog, entry];
    return entry;
  }

  function guard(action) {
    if (enforceClientPermission) {
      return requirePermission(action);
    }
    return { id: 'system', username: 'System', role: 'admin' };
  }

  return {
    getRecords() {
      return records.map((r) => ({ ...r, amendmentHistory: [...(r.amendmentHistory || [])] }));
    },

    getFlags() {
      return [...flags];
    },

    getAuditLog() {
      guard('animalBiteReferral.audit');
      return [...auditLog];
    },

    submitFlag({ recordId, reason, note }) {
      const target = records.find((r) => r.id === recordId);
      if (!target) {
        return { ok: false, error: 'Record not found.' };
      }
      const cleanNote = redactSensitiveText(note).text;
      if (!cleanNote || cleanNote.length < 6) {
        return { ok: false, error: 'Describe the issue briefly (at least 6 characters).' };
      }
      const allowedReasons = ['stale', 'conflicting', 'unavailable', 'incomplete', 'superseded'];
      const safeReason = allowedReasons.includes(reason) ? reason : 'stale';

      const duplicate = flags.find(
        (f) =>
          f.recordId === recordId &&
          f.reason === safeReason &&
          f.status === 'open' &&
          normalizeForDuplicate(f.note) === normalizeForDuplicate(cleanNote)
      );
      if (duplicate) {
        return { ok: false, error: 'A matching open flag already exists for this record.' };
      }

      const flag = {
        id: `flg-${Date.now()}-${flags.length + 1}`,
        recordId,
        reason: safeReason,
        note: cleanNote,
        submittedAt: new Date().toISOString(),
        status: 'open',
        origin: 'user_flagged_for_review',
      };
      flags = [flag, ...flags];
      persist();
      return { ok: true, flag };
    },

    addRecord(candidate, reviewerNote = 'Added new public reference record') {
      const actor = guard('animalBiteReferral.review');
      const validation = validatePublicSourceRecord(candidate);
      if (!validation.valid) {
        return { ok: false, errors: validation.errors };
      }
      const dup = detectDuplicateSourceRecord(candidate, records);
      if (dup) {
        return {
          ok: false,
          errors: { duplicate: `Potential duplicate of "${dup.title}" (${dup.jurisdictionLevel}).` },
        };
      }
      const today = createLocalDate();
      const newRecord = {
        id: candidate.id || `abr-custom-${Date.now()}`,
        title: sanitizeText(candidate.title),
        recordType: candidate.recordType || 'health_authority',
        issuingAuthority: sanitizeText(candidate.issuingAuthority),
        jurisdictionLevel: candidate.jurisdictionLevel,
        jurisdictionScope: sanitizeText(candidate.jurisdictionScope),
        sourceUrl: sanitizeText(candidate.sourceUrl),
        publishedDate: candidate.publishedDate || '',
        effectiveDate: candidate.effectiveDate || '',
        lastVerifiedAt: candidate.lastVerifiedAt || today,
        verificationStatus: candidate.verificationStatus || 'unverified',
        sourceKind: 'official',
        summary: redactSensitiveText(candidate.summary || '').text,
        limitations: redactSensitiveText(candidate.limitations || 'Confirm current requirements with the issuing authority.').text,
        contactNote: redactSensitiveText(candidate.contactNote || '').text,
        version: '1.0',
        amendmentHistory: [
          { version: '1.0', date: today, note: redactSensitiveText(reviewerNote).text },
        ],
      };
      records = [newRecord, ...records];
      appendAudit({
        action: 'record.created',
        recordId: newRecord.id,
        summary: `Added "${newRecord.title}" (${newRecord.jurisdictionLevel})`,
        reason: reviewerNote,
        actor,
      });
      persist();
      return { ok: true, record: newRecord };
    },

    reviewRecord({ recordId, nextStatus, reason, supersededBy = null }) {
      const actor = guard('animalBiteReferral.review');
      const idx = records.findIndex((r) => r.id === recordId);
      if (idx === -1) {
        return { ok: false, error: 'Record not found.' };
      }
      if (!VERIFICATION_STATUSES.includes(nextStatus)) {
        return { ok: false, error: 'Invalid verification status.' };
      }
      const cleanReason = redactSensitiveText(reason).text;
      if (!cleanReason || cleanReason.length < 5) {
        return { ok: false, error: 'Reviewer note is required (at least 5 characters).' };
      }

      const current = records[idx];
      const nextVersion = nextVersionString(current.version);
      const today = createLocalDate();

      const updated = {
        ...current,
        verificationStatus: nextStatus,
        lastVerifiedAt: nextStatus === 'verified' ? today : current.lastVerifiedAt,
        supersededBy: nextStatus === 'superseded' ? supersededBy || current.supersededBy || null : null,
        version: nextVersion,
        amendmentHistory: [
          ...(current.amendmentHistory || []),
          {
            version: nextVersion,
            date: today,
            note: `Status ${current.verificationStatus} → ${nextStatus}: ${cleanReason}`,
          },
        ],
      };

      records = records.map((r, i) => (i === idx ? updated : r));
      flags = flags.map((f) =>
        f.recordId === recordId && f.status === 'open'
          ? { ...f, status: 'reviewed', resolutionNote: cleanReason }
          : f
      );

      appendAudit({
        action: 'record.reviewed',
        recordId,
        summary: `Transitioned "${current.title}" from ${current.verificationStatus} to ${nextStatus} (v${nextVersion})`,
        reason: cleanReason,
        actor,
      });
      persist();
      return { ok: true, record: updated };
    },
  };
}
