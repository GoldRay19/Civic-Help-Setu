/**
 * @file engine.js
 * @description Pure validation, freshness, privacy guard, sorting, readiness,
 * and plain-text export logic for Public Grievance Hearing Preparation Checklist (#7897).
 */

import {
  GUIDE_META,
  HEARING_FORMATS,
  JURISDICTION_PROFILES,
  OFFICIAL_SOURCES,
} from './catalog.js';

const MS_PER_DAY = 86_400_000;

export const ALLOWED_REFERENCE_TYPES = Object.freeze([
  'Grievance / Registration ID (masked/hint)',
  'Inward / Diary Number',
  'Hearing Notice Reference',
  'File / Case Number (hint)',
  'Appeal / Review Reference',
  'Postal / Dispatch Receipt No.',
]);

/**
 * Parse a YYYY-MM-DD calendar date strictly without timezone shift.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return utc;
}

/**
 * Compute authoritative source freshness honestly.
 */
export function evaluateSourceFreshness(source, asOfDate = GUIDE_META.catalogLastReviewed) {
  if (!source || !source.url) {
    return {
      state: 'unavailable',
      label: 'Unavailable',
      daysSinceVerified: null,
      warning: 'No verified official URL is recorded for this item.',
    };
  }

  const verifiedMs = parseIsoDate(source.lastVerifiedDate);
  const asOfMs = parseIsoDate(asOfDate);
  const daysSinceVerified =
    verifiedMs !== null && asOfMs !== null ? Math.floor((asOfMs - verifiedMs) / MS_PER_DAY) : null;

  if (source.status === 'outdated') {
    return {
      state: 'outdated',
      label: 'Outdated / Superseded',
      daysSinceVerified,
      warning:
        source.caveat ||
        'This reference is superseded. Check the current official portal before relying on it.',
    };
  }

  if (source.status === 'conflicting') {
    return {
      state: 'conflicting',
      label: 'Verify — Rule transition or split jurisdiction',
      daysSinceVerified,
      warning:
        source.caveat ||
        'Sources differ or jurisdiction is split. Confirm the exact rule on your official notice.',
    };
  }

  if (source.status === 'partial') {
    return {
      state: 'partial',
      label: 'Partial — Confirm local PDF / schedule',
      daysSinceVerified,
      warning:
        source.caveat ||
        'Some dates or department-specific details are not pinned here. Confirm directly with the office.',
    };
  }

  if (daysSinceVerified === null || daysSinceVerified < 0 || daysSinceVerified > GUIDE_META.staleThresholdDays) {
    return {
      state: 'stale',
      label: 'Re-verification due',
      daysSinceVerified,
      warning:
        daysSinceVerified === null
          ? 'Verification date is missing or invalid. Confirm details directly on the official portal.'
          : `Last verified ${daysSinceVerified} days ago (over ${GUIDE_META.staleThresholdDays}-day threshold). Recheck the official portal.`,
    };
  }

  return {
    state: 'verified',
    label: 'Verified reference',
    daysSinceVerified,
    warning: source.caveat || null,
  };
}

/**
 * Resolve a jurisdiction profile together with its primary and general sources.
 */
export function resolveJurisdictionProfile(
  jurisdictionId,
  asOfDate = GUIDE_META.catalogLastReviewed,
) {
  const profile =
    JURISDICTION_PROFILES.find((item) => item.id === jurisdictionId) ||
    JURISDICTION_PROFILES.find((item) => item.id === 'other_unavailable');

  const primarySources = OFFICIAL_SOURCES.filter((src) =>
    src.jurisdictionIds.includes(profile.id),
  ).map((src) => ({
    ...src,
    freshness: evaluateSourceFreshness(src, asOfDate),
  }));

  const generalSources = OFFICIAL_SOURCES.filter((src) =>
    src.jurisdictionIds.includes('all'),
  ).map((src) => ({
    ...src,
    freshness: evaluateSourceFreshness(src, asOfDate),
  }));

  return {
    profile,
    primarySources,
    generalSources,
    hasUnavailablePrimary: !profile.hasVerifiedPrimarySource || primarySources.length === 0,
    hasOutdatedOrConflicting: primarySources.some((src) =>
      ['outdated', 'conflicting', 'stale', 'partial'].includes(src.freshness.state),
    ),
  };
}

/**
 * Validate optional user-entered official portal URLs (HTTPS only, no credentials).
 */
export function validateOfficialUrl(rawUrl) {
  const trimmed = typeof rawUrl === 'string' ? rawUrl.trim() : '';
  if (!trimmed) return { valid: true, url: '', error: '' };
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      return {
        valid: false,
        url: '',
        error: 'Enter an https:// official portal link (http:// and script links are not allowed).',
      };
    }
    if (parsed.username || parsed.password) {
      return {
        valid: false,
        url: '',
        error: 'Do not include usernames or passwords in the portal URL.',
      };
    }
    return { valid: true, url: parsed.toString(), error: '' };
  } catch {
    return {
      valid: false,
      url: '',
      error: 'Enter a valid https:// URL or leave the official portal field blank.',
    };
  }
}

/**
 * Detect likely sensitive personal or credential data so residents do not store
 * or print unnecessary sensitive identifiers in this preparation tool.
 */
export function detectSensitiveData(text) {
  const value = typeof text === 'string' ? text : '';
  const findings = [];
  if (!value.trim()) return findings;

  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(value)) {
    findings.push('Possible 12-digit ID (such as Aadhaar). Use only a short hint or omit it.');
  }
  if (/\b[A-Z]{5}\d{4}[A-Z]\b/i.test(value)) {
    findings.push('Possible PAN-format identifier. Do not enter tax IDs here.');
  }
  if (/\b(?:\d[ -]*?){13,19}\b/.test(value)) {
    findings.push('Possible bank account or card number. Remove financial account digits.');
  }
  if (/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(value)) {
    findings.push('Possible email address. Omit personal contact details where not needed.');
  }
  if (/\b(otp|one[- ]time password|password|cvv|upi\s*pin|mpin|atm\s*pin)\b/i.test(value)) {
    findings.push('Mentions OTP, PIN, or password. Never store login secrets or OTPs.');
  }
  return findings;
}

export function validateChronologyEntry(entry) {
  const errors = [];
  const dateMs = parseIsoDate(entry?.date || '');
  if (!entry?.date || dateMs === null) {
    errors.push('Enter a valid event date (YYYY-MM-DD).');
  }
  const summary = (entry?.summary || '').trim();
  if (!summary) {
    errors.push('Describe briefly what happened on this date.');
  } else if (summary.length > 280) {
    errors.push('Keep each event description within 280 characters for a clear printable brief.');
  }
  const sensitive = [
    ...detectSensitiveData(summary),
    ...detectSensitiveData(entry?.recordNote || ''),
  ];
  if (sensitive.length > 0) {
    errors.push(...sensitive);
  }
  return { valid: errors.length === 0, errors };
}

export function sortChronology(entries) {
  if (!Array.isArray(entries)) return [];
  return [...entries].sort((a, b) => {
    const da = parseIsoDate(a?.date || '');
    const db = parseIsoDate(b?.date || '');
    if (da !== null && db !== null && da !== db) return da - db;
    if (da === null && db !== null) return 1;
    if (da !== null && db === null) return -1;
    return String(a?.id || '').localeCompare(String(b?.id || ''));
  });
}

export function validateReferenceEntry(entry) {
  const errors = [];
  const refValue = (entry?.value || '').trim();
  if (!refValue) {
    errors.push('Enter a masked or short reference hint (for example, ending digits or diary number).');
  } else if (refValue.length > 80) {
    errors.push('Keep each reference entry within 80 characters.');
  }
  const label = (entry?.type || '').trim();
  if (!label) {
    errors.push('Choose a reference number type.');
  }
  const sensitive = [
    ...detectSensitiveData(refValue),
    ...detectSensitiveData(entry?.note || ''),
  ];
  if (sensitive.length > 0) {
    errors.push(...sensitive);
  }
  return { valid: errors.length === 0, errors };
}

export function validateRecordItem(item) {
  const errors = [];
  const label = (item?.label || '').trim();
  if (!label) {
    errors.push('Enter a short description of the supporting record.');
  } else if (label.length > 180) {
    errors.push('Keep the record name within 180 characters.');
  }
  const sensitive = [
    ...detectSensitiveData(label),
    ...detectSensitiveData(item?.copyNote || ''),
  ];
  if (sensitive.length > 0) {
    errors.push(...sensitive);
  }
  return { valid: errors.length === 0, errors };
}

export function validateQuestionItem(item) {
  const errors = [];
  const text = (item?.text || '').trim();
  if (!text) {
    errors.push('Write the question you want to ask at the hearing.');
  } else if (text.length > 260) {
    errors.push('Keep each question within 260 characters so it stays easy to read aloud.');
  }
  const sensitive = [
    ...detectSensitiveData(text),
    ...detectSensitiveData(item?.answerNote || ''),
  ];
  if (sensitive.length > 0) {
    errors.push(...sensitive);
  }
  return { valid: errors.length === 0, errors };
}

export function computeReadiness({
  chronology = [],
  references = [],
  records = [],
  questions = [],
  hearingDate = '',
}) {
  const readyRecords = records.filter((item) => item.checked).length;
  const totalRecords = records.length;
  const askedOrPreparedQuestions = questions.filter((item) => item.text?.trim()).length;
  const checks = [
    { id: 'hearing_date', label: 'Hearing date noted (optional if unscheduled)', done: parseIsoDate(hearingDate) !== null },
    { id: 'chronology', label: 'At least 1 dated chronology event added', done: chronology.length > 0 },
    { id: 'references', label: 'At least 1 reference hint added', done: references.length > 0 },
    { id: 'records', label: 'Supporting records checklist started', done: readyRecords > 0 },
    { id: 'questions', label: 'Questions to ask prepared', done: askedOrPreparedQuestions > 0 },
  ];
  const completedCount = checks.filter((item) => item.done).length;
  return {
    checks,
    completedCount,
    totalChecks: checks.length,
    readyRecords,
    totalRecords,
    pendingRecords: Math.max(0, totalRecords - readyRecords),
    questionCount: askedOrPreparedQuestions,
  };
}

/**
 * Collect any sensitive-data warnings across the full checklist state.
 */
export function scanAllSensitiveFields(state) {
  const warnings = new Set();
  for (const field of [state.officeLabel, state.hearingVenue, state.customPortalUrl]) {
    detectSensitiveData(field).forEach((w) => warnings.add(w));
  }
  for (const ev of state.chronology || []) {
    detectSensitiveData(ev.summary).forEach((w) => warnings.add(w));
    detectSensitiveData(ev.recordNote).forEach((w) => warnings.add(w));
  }
  for (const ref of state.references || []) {
    detectSensitiveData(ref.value).forEach((w) => warnings.add(w));
    detectSensitiveData(ref.note).forEach((w) => warnings.add(w));
  }
  for (const rec of state.records || []) {
    detectSensitiveData(rec.label).forEach((w) => warnings.add(w));
    detectSensitiveData(rec.copyNote).forEach((w) => warnings.add(w));
  }
  for (const q of state.questions || []) {
    detectSensitiveData(q.text).forEach((w) => warnings.add(w));
    detectSensitiveData(q.answerNote).forEach((w) => warnings.add(w));
  }
  return Array.from(warnings);
}

/**
 * Build a plain-text printable/downloadable hearing preparation packet.
 */
export function buildPrintableText(state, asOfDate = GUIDE_META.catalogLastReviewed) {
  const resolved = resolveJurisdictionProfile(state.jurisdictionId, asOfDate);
  const formatLabel =
    HEARING_FORMATS.find((item) => item.id === state.hearingFormat)?.label || 'Not confirmed yet';
  const sortedEvents = sortChronology(state.chronology || []);
  const lines = [
    'PUBLIC GRIEVANCE HEARING PREPARATION CHECKLIST',
    `Jurisdiction: ${resolved.profile.label} (${resolved.profile.tier})`,
    `Office / Authority: ${state.officeLabel?.trim() || 'Not recorded'}`,
    `Hearing Date: ${state.hearingDate || 'Not confirmed yet'} | Format: ${formatLabel}`,
    `Location / Room / Video Link Note: ${state.hearingVenue?.trim() || 'Confirm directly with the office'}`,
    `Generated from Civic Help Setu (catalog reviewed ${GUIDE_META.catalogLastReviewed})`,
    '',
    'IMPORTANT NOTICE',
    GUIDE_META.disclaimerFull,
    '',
    '1. CHRONOLOGY (DATE ORDER)',
  ];

  if (sortedEvents.length === 0) {
    lines.push('  - No events added yet. Write dates and facts before the hearing.');
  } else {
    sortedEvents.forEach((ev, idx) => {
      const note = ev.recordNote?.trim() ? ` [Proof: ${ev.recordNote.trim()}]` : '';
      lines.push(`  ${idx + 1}. ${ev.date} — ${ev.summary.trim()}${note}`);
    });
  }

  lines.push('', '2. REFERENCE NUMBERS (MASKED / HINTS ONLY)');
  if (!state.references?.length) {
    lines.push('  - None added yet. Do not enter Aadhaar, PAN, bank details, or OTPs.');
  } else {
    state.references.forEach((ref, idx) => {
      const note = ref.note?.trim() ? ` (${ref.note.trim()})` : '';
      lines.push(`  ${idx + 1}. ${ref.type}: ${ref.value.trim()}${note}`);
    });
  }

  lines.push('', '3. SUPPORTING RECORDS CHECKLIST');
  if (!state.records?.length) {
    lines.push('  - No supporting records listed.');
  } else {
    state.records.forEach((rec) => {
      const mark = rec.checked ? '[READY]' : '[   ]';
      const note = rec.copyNote?.trim() ? ` — ${rec.copyNote.trim()}` : '';
      lines.push(`  ${mark} ${rec.label}${note}`);
    });
  }

  lines.push('', '4. QUESTIONS TO ASK AT THE HEARING');
  if (!state.questions?.length) {
    lines.push('  - No questions listed.');
  } else {
    state.questions.forEach((q, idx) => {
      const priority = q.priority === 'high' ? ' [PRIORITY]' : '';
      lines.push(`  ${idx + 1}.${priority} ${q.text}`);
      lines.push(`     Officer reply / note: ${q.answerNote?.trim() || '________________________________'}`);
    });
  }

  lines.push('', '5. OFFICIAL SOURCES & VERIFICATION STATUS');
  if (resolved.hasUnavailablePrimary) {
    lines.push(
      '  - No verified primary portal is listed in this catalog for the selected jurisdiction.',
    );
  } else {
    resolved.primarySources.forEach((src) => {
      lines.push(
        `  - [${src.freshness.label}] ${src.title}: ${src.url} (last verified: ${src.lastVerifiedDate || 'unknown'})`,
      );
      if (src.faqUrl) lines.push(`    FAQ: ${src.faqUrl}`);
      if (src.freshness.warning) lines.push(`    Note: ${src.freshness.warning}`);
    });
  }
  if (state.customPortalUrl?.trim()) {
    lines.push(`  - [User-entered] Official notice URL: ${state.customPortalUrl.trim()}`);
  }
  resolved.generalSources.forEach((src) => {
    lines.push(`  - [${src.freshness.label}] ${src.title}: ${src.url} (last verified: ${src.lastVerifiedDate || 'unknown'})`);
  });

  lines.push(
    '',
    '6. HEARING NOTES (FILL IN DURING OR AFTER THE HEARING)',
    '  Officer name / designation: ________________________________________',
    '  Attendance / inward note:   ________________________________________',
    '  Next written step / date:   ________________________________________',
    '  Minutes / order copy route: ________________________________________',
    '',
    'Privacy reminder: Keep originals and unredacted IDs outside this browser.',
  );

  return lines.join('\n');
}
