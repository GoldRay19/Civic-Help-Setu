/**
 * Pure domain logic for the Public Weights and Measures Verification Camp Schedule
 * and Certificate Lookup Guide (Issue #6219).
 *
 * Covers:
 * - Date parsing, boundary comparison, and staleness evaluation
 * - Record schema parsing & normalization
 * - Conflict / superseded / amended / cancelled schedule inspection
 * - Multi-facet filtering (state, district, authority, instrument class, status, date window, query)
 * - Strictly gated official certificate lookup helper (never fabricates live validity)
 * - Privacy / PII minimization screening & neutral-language guidance
 * - Print-ready trader checklist formatting & consumer complaint draft builder
 */

export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const PII_PATTERNS = Object.freeze([
  { id: 'email', label: 'email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z]{2,}\b/i },
  {
    id: 'phone',
    label: 'phone number',
    regex: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/,
  },
  { id: 'aadhaar', label: 'Aadhaar-like 12-digit number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/ },
  { id: 'pan', label: 'PAN number', regex: /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i },
  {
    id: 'gstin',
    label: 'GSTIN number',
    regex: /\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/i,
  },
  { id: 'ifsc', label: 'bank IFSC code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/i },
  {
    id: 'bank_account',
    label: 'long bank/account number',
    regex: /\b(?![6-9]\d{9}\b)\d{9,18}\b/,
  },
  {
    id: 'otp',
    label: 'OTP or PIN reference',
    regex: /\b(?:otp|pin\s*code|passcode|password)\s*[:=]?\s*\S{3,16}/i,
  },
  {
    id: 'self_name',
    label: 'personal name declaration',
    regex: /\b(?:my name is|i am|s\/o|d\/o|w\/o)\s+[A-Z][a-z]{1,25}\b/i,
  },
]);

const ACCUSATORY_PATTERNS = Object.freeze([
  { term: 'fraud', regex: /\bfraud(?:ulent)?\b/i, suggestion: 'suspected measurement discrepancy' },
  { term: 'cheat', regex: /\bcheat(?:ing|ed|s)?\b/i, suggestion: 'potential short-measure concern' },
  { term: 'scam', regex: /\bscam(?:mer|ming|s)?\b/i, suggestion: 'unverified measurement concern' },
  { term: 'rigged', regex: /\brigged\b/i, suggestion: 'reading accuracy check requested' },
  { term: 'tampered', regex: /\btamper(?:ed|ing)?\b/i, suggestion: 'seal condition check requested' },
  { term: 'thief', regex: /\b(?:thief|thieves|stealing|stole|stolen)\b/i, suggestion: 'shortage observation' },
]);

/**
 * Safely parse a YYYY-MM-DD string into a UTC timestamp (ms), rejecting invalid calendar dates
 * such as 2026-02-30 or 2026-13-01.
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt.getTime();
}

/**
 * Whole days from `fromDate` to `toDate` (positive if `toDate` is after `fromDate`).
 */
export function daysBetweenIsoDates(fromDate, toDate) {
  const fromMs = parseIsoDate(fromDate);
  const toMs = parseIsoDate(toDate);
  if (fromMs === null || toMs === null) return null;
  return Math.round((toMs - fromMs) / 86_400_000);
}

/**
 * Returns true only for http(s) URLs.
 */
export function isSafeHttpUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Checks whether a record's lastVerifiedDate / editorialReviewDate is stale relative to referenceDate.
 */
export function evaluateStaleness(lastVerifiedDate, referenceDate, staleAfterDays = 90) {
  if (!lastVerifiedDate || parseIsoDate(lastVerifiedDate) === null) {
    return {
      isStale: true,
      daysSinceVerified: null,
      reason: 'Missing or invalid last-verified date.',
      tone: 'warn',
    };
  }
  const age = daysBetweenIsoDates(lastVerifiedDate, referenceDate);
  if (age === null) {
    return {
      isStale: false,
      daysSinceVerified: null,
      reason: 'Reference date unavailable; verify currency on official portal.',
      tone: 'info',
    };
  }
  if (age < 0) {
    return {
      isStale: false,
      daysSinceVerified: age,
      reason: 'Verification date is ahead of the active reference date — check clock/date metadata.',
      tone: 'info',
    };
  }
  if (age > staleAfterDays) {
    return {
      isStale: true,
      daysSinceVerified: age,
      reason: `Last verified ${age} days ago (exceeds ${staleAfterDays}-day review threshold).`,
      tone: 'warn',
    };
  }
  return {
    isStale: false,
    daysSinceVerified: age,
    reason: `Reviewed ${age} day${age === 1 ? '' : 's'} ago.`,
    tone: 'ok',
  };
}

/**
 * Parse and validate a camp schedule record, attaching normalized metadata, staleness,
 * conflict markers, and validation issues.
 */
export function parseCampRecord(raw, { referenceDate, staleAfterDays = 90, allIds = null } = {}) {
  if (!raw || typeof raw !== 'object') {
    return null;
  }
  const errors = [];
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : '';
  if (!id) errors.push('Missing record id');

  const title = typeof raw.title === 'string' && raw.title.trim() ? raw.title.trim() : 'Untitled schedule record';
  const stateCode = typeof raw.stateCode === 'string' && raw.stateCode.trim() ? raw.stateCode.trim().toUpperCase() : 'UNKNOWN';
  const district = typeof raw.district === 'string' && raw.district.trim() ? raw.district.trim() : 'Unspecified district';
  const authority = typeof raw.authority === 'string' && raw.authority.trim() ? raw.authority.trim() : 'Authority not specified';

  const validStatuses = new Set(['scheduled', 'amended', 'superseded', 'cancelled']);
  const status = validStatuses.has(raw.status) ? raw.status : 'scheduled';
  if (!validStatuses.has(raw.status)) {
    errors.push(`Unrecognized status "${String(raw.status)}"`);
  }

  const campDate = parseIsoDate(raw.campDate) !== null ? raw.campDate.trim() : null;
  if (!campDate) errors.push('Missing or invalid campDate');

  const officialSourceUrl = isSafeHttpUrl(raw.officialSourceUrl) ? raw.officialSourceUrl.trim() : null;
  if (!officialSourceUrl) errors.push('Missing or unsafe officialSourceUrl');

  const staleness = evaluateStaleness(raw.lastVerifiedDate, referenceDate, staleAfterDays);
  const supersededById = typeof raw.supersededById === 'string' && raw.supersededById.trim()
    ? raw.supersededById.trim()
    : null;
  const hasDanglingSupersede = Boolean(supersededById && allIds && !allIds.has(supersededById));

  const changeHistory = Array.isArray(raw.changeHistory)
    ? raw.changeHistory
        .filter((entry) => entry && typeof entry === 'object')
        .map((entry, idx) => ({
          revision: Number.isFinite(entry.revision) ? entry.revision : idx + 1,
          eventType: typeof entry.eventType === 'string' ? entry.eventType : 'updated',
          date: parseIsoDate(entry.date) !== null ? entry.date.trim() : null,
          summary: typeof entry.summary === 'string' ? entry.summary.trim() : '',
          previousValue: entry.previousValue || null,
          newValue: entry.newValue || null,
          sourceLabel: typeof entry.sourceLabel === 'string' ? entry.sourceLabel.trim() : 'Source not specified',
          sourceUrl: isSafeHttpUrl(entry.sourceUrl) ? entry.sourceUrl.trim() : null,
        }))
        .sort((a, b) => a.revision - b.revision)
    : [];

  const daysUntilCamp = campDate ? daysBetweenIsoDates(referenceDate, campDate) : null;

  return {
    id,
    title,
    contentClass: raw.contentClass === 'verified-legal-requirement'
      ? 'verified-legal-requirement'
      : 'educational-example',
    isLiveOfficialRecord: Boolean(raw.isLiveOfficialRecord),
    stateCode,
    district,
    authority,
    venueNote: typeof raw.venueNote === 'string' ? raw.venueNote.trim() : 'Confirm venue on official portal.',
    instrumentClassIds: Array.isArray(raw.instrumentClassIds)
      ? raw.instrumentClassIds.filter((item) => typeof item === 'string' && item.trim())
      : [],
    campDate,
    windowLabel: typeof raw.windowLabel === 'string' ? raw.windowLabel.trim() : 'Confirm schedule officially',
    status,
    revision: Number.isFinite(raw.revision) && raw.revision > 0 ? raw.revision : 1,
    publicationDate: parseIsoDate(raw.publicationDate) !== null ? raw.publicationDate.trim() : null,
    effectiveDate: parseIsoDate(raw.effectiveDate) !== null ? raw.effectiveDate.trim() : null,
    lastVerifiedDate: parseIsoDate(raw.lastVerifiedDate) !== null ? raw.lastVerifiedDate.trim() : null,
    editorialReviewDate: parseIsoDate(raw.editorialReviewDate) !== null ? raw.editorialReviewDate.trim() : null,
    officialSourceUrl,
    officialSourceLabel: typeof raw.officialSourceLabel === 'string' && raw.officialSourceLabel.trim()
      ? raw.officialSourceLabel.trim()
      : 'Official portal',
    supersededById,
    hasDanglingSupersede,
    hasConflictWarning: hasDanglingSupersede || errors.length > 0,
    isStale: staleness.isStale,
    stalenessReason: staleness.reason,
    daysSinceVerified: staleness.daysSinceVerified,
    daysUntilCamp,
    changeHistory,
    validationErrors: errors,
  };
}

/**
 * Filter parsed camp records across state, district, authority, instrument class,
 * status, date window, staleness/cancellation/superseded visibility, and keyword query.
 */
export function filterCampRecords(records, filters = {}) {
  const {
    stateCode = 'all',
    district = 'all',
    authority = 'all',
    instrumentClassId = 'all',
    status = 'all',
    dateWindow = 'all',
    query = '',
    includeCancelled = true,
    includeSuperseded = true,
    includeStale = true,
  } = filters;

  const q = String(query || '').trim().toLowerCase();

  return records.filter((rec) => {
    if (!rec) return false;
    if (stateCode !== 'all' && rec.stateCode !== stateCode) return false;
    if (district !== 'all' && rec.district !== district) return false;
    if (authority !== 'all' && rec.authority !== authority) return false;
    if (instrumentClassId !== 'all' && !rec.instrumentClassIds.includes(instrumentClassId)) {
      return false;
    }
    if (status !== 'all' && rec.status !== status) return false;
    if (!includeCancelled && rec.status === 'cancelled') return false;
    if (!includeSuperseded && rec.status === 'superseded') return false;
    if (!includeStale && rec.isStale) return false;

    if (dateWindow === 'upcoming-30') {
      if (rec.daysUntilCamp === null || rec.daysUntilCamp < 0 || rec.daysUntilCamp > 30) {
        return false;
      }
    } else if (dateWindow === 'upcoming-all') {
      if (rec.daysUntilCamp === null || rec.daysUntilCamp < 0) {
        return false;
      }
    } else if (dateWindow === 'past') {
      if (rec.daysUntilCamp === null || rec.daysUntilCamp >= 0) {
        return false;
      }
    }

    if (q) {
      const haystack = [
        rec.title,
        rec.district,
        rec.authority,
        rec.stateCode,
        rec.venueNote,
        rec.status,
        rec.id,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });
}

/**
 * Filter instrument classes by verified-only toggle and search query.
 */
export function filterInstrumentClasses(items, { verifiedOnly = false, query = '' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return items.filter((item) => {
    if (verifiedOnly && item.contentClass !== 'verified-legal-requirement') return false;
    if (!q) return true;
    const text = [item.name, item.examples, item.typicalSetting, item.legalBasis]
      .join(' ')
      .toLowerCase();
    return text.includes(q);
  });
}

/**
 * Detect potential personal, business-identity, or financial identifiers.
 */
export function detectSensitiveData(text) {
  const value = String(text || '');
  if (!value.trim()) return [];
  const findings = [];
  for (const rule of PII_PATTERNS) {
    if (rule.regex.test(value)) {
      findings.push({ id: rule.id, label: rule.label });
    }
  }
  return findings;
}

/**
 * Flag accusatory phrasing so consumer observation notes remain neutral and factual.
 */
export function detectAccusatoryLanguage(text) {
  const value = String(text || '');
  if (!value.trim()) return [];
  const hits = [];
  for (const rule of ACCUSATORY_PATTERNS) {
    if (rule.regex.test(value)) {
      hits.push({ term: rule.term, suggestion: rule.suggestion });
    }
  }
  return hits;
}

/**
 * Validates a certificate reference input for safe client-side handoff to an official portal.
 * IMPORTANT: Never returns a fake "verified" or "valid" certificate status.
 */
export function validateCertificateReference(rawInput, stateProfile, lookupCategory = 'lmpc-registration') {
  const value = String(rawInput || '').trim();
  const hasStatePublicLookup = Boolean(stateProfile?.certificateLookup?.hasPublicLookup);

  if (!value) {
    return {
      ok: false,
      error: 'Enter the certificate or licence reference printed on the official document.',
      code: 'empty',
    };
  }
  if (value.length < 4 || value.length > 64) {
    return {
      ok: false,
      error: 'Reference length must be between 4 and 64 characters.',
      code: 'length',
    };
  }
  const pii = detectSensitiveData(value);
  if (pii.length > 0) {
    return {
      ok: false,
      error: `Remove sensitive data (${pii.map((f) => f.label).join(', ')}). Only enter the public certificate reference.`,
      code: 'pii',
    };
  }
  if (!/^[A-Za-z0-9/_ -]+$/.test(value)) {
    return {
      ok: false,
      error: 'Use only letters, numbers, slashes (/), hyphens (-), underscores (_), or spaces.',
      code: 'characters',
    };
  }

  return {
    ok: true,
    normalizedReference: value.toUpperCase(),
    lookupCategory,
    stateLookupAvailable: hasStatePublicLookup,
    officialPortalUrl: hasStatePublicLookup
      ? stateProfile.certificateLookup.portalUrl
      : 'https://emaap.gov.in',
    officialPortalLabel: hasStatePublicLookup
      ? stateProfile.certificateLookup.portalName
      : 'National eMaap Portal (Central licences only)',
    disclaimer:
      'Client-side format check only. Civic Help Setu does NOT query government databases or confirm whether this reference is valid, active, or authentic. Check directly on the official .gov.in portal.',
  };
}

/**
 * Build a plain-text, print/download-friendly trader verification preparation checklist.
 */
export function buildPrintableChecklistText({
  stateProfile,
  instrumentClassName,
  items,
  checkedIds = {},
  referenceDate,
}) {
  const lines = [
    'LEGAL METROLOGY VERIFICATION — TRADER PREPARATION CHECKLIST',
    `Jurisdiction: ${stateProfile?.stateName || 'India (General)'}`,
    `Authority: ${stateProfile?.authorityName || 'State/UT Controller of Legal Metrology'}`,
    `Instrument Class: ${instrumentClassName || 'All selected classes'}`,
    `Checklist Date: ${referenceDate || 'Not specified'}`,
    `Official Source: ${stateProfile?.officialPortalUrl || 'https://consumeraffairs.gov.in'}`,
    `Editorial Review Date: ${stateProfile?.editorialReviewDate || 'Verify on official portal'}`,
    '',
    'CHECKLIST ITEMS:',
  ];

  items.forEach((item, index) => {
    const mark = checkedIds[item.id] ? '[x]' : '[ ]';
    const tag = item.contentClass === 'verified-legal-requirement'
      ? 'Statutory Principle'
      : 'Practical Example';
    lines.push(`${index + 1}. ${mark} ${item.label} (${tag})`);
    if (item.detail) {
      lines.push(`    Note: ${item.detail}`);
    }
  });

  lines.push(
    '',
    'REMINDERS:',
    '- Confirm exact camp dates, venue, and fee slabs directly on the official .gov.in portal.',
    '- Pay fees only against an official government challan or numbered receipt.',
    '- Do not write Aadhaar, PAN, GSTIN, bank numbers, or OTPs on public sheets.',
    '- Prepared locally in your browser; not submitted to any authority.',
  );

  return lines.join('\n');
}

/**
 * Validate and build a privacy-screened local consumer observation note for short measure
 * or packaged commodity concerns.
 */
export function buildConsumerObservationNote({
  issueType,
  stateProfile,
  observationDate,
  referenceDate,
  locationSummary,
  missingDeclarations = [],
  details,
}) {
  const errors = [];
  if (!parseIsoDate(observationDate)) {
    errors.push('Enter a valid observation date (YYYY-MM-DD).');
  } else if (referenceDate && daysBetweenIsoDates(referenceDate, observationDate) > 0) {
    errors.push('Observation date cannot be in the future.');
  }

  const trimmedLocation = String(locationSummary || '').trim();
  if (trimmedLocation.length < 4) {
    errors.push('Add a brief generic area or market description (at least 4 characters).');
  }

  const trimmedDetails = String(details || '').trim();
  if (trimmedDetails.length < 10) {
    errors.push('Describe the factual observation in at least 10 characters.');
  }

  const combinedText = `${trimmedLocation} ${trimmedDetails}`;
  const piiFindings = detectSensitiveData(combinedText);
  if (piiFindings.length > 0) {
    errors.push(
      `Remove sensitive personal or financial information before generating the note: ${piiFindings
        .map((item) => item.label)
        .join(', ')}.`,
    );
  }

  const accusatoryHits = detectAccusatoryLanguage(trimmedDetails);

  if (errors.length > 0) {
    return { ok: false, errors, accusatoryHits, note: null };
  }

  const issueLabel = issueType === 'packaged-commodity'
    ? 'Suspected packaged commodity quantity / declaration concern'
    : 'Suspected short measure or unverified weighing/measuring instrument';

  const lines = [
    'LOCAL CONSUMER OBSERVATION NOTE (NOT SUBMITTED)',
    `Issue Category: ${issueLabel}`,
    `Jurisdiction: ${stateProfile?.stateName || 'India (General)'}`,
    `Authority: ${stateProfile?.authorityName || 'State/UT Controller of Legal Metrology'}`,
    `Observation Date: ${observationDate}`,
    `General Location / Area: ${trimmedLocation}`,
    `Objective Observation: ${trimmedDetails}`,
  ];

  if (issueType === 'packaged-commodity' && missingDeclarations.length > 0) {
    lines.push(`Missing / Unclear Package Declarations: ${missingDeclarations.join('; ')}`);
  }

  lines.push(
    '',
    'OFFICIAL CHANNELS TO USE:',
    '- National Consumer Helpline (NCH): https://consumerhelpline.gov.in (Helpline: 1915)',
    stateProfile?.grievancePortalUrl
      ? `- State Grievance Channel: ${stateProfile.grievancePortalLabel} — ${stateProfile.grievancePortalUrl}`
      : '- State Grievance Channel: Confirm via official State Government portal',
    '- CPGRAMS Escalation: https://pgportal.gov.in',
    '',
    'DISCLAIMER:',
    'This locally prepared note records your observation only. It does not prove defect, shortage, or legal violation and has not been filed with any authority.',
  );

  return {
    ok: true,
    errors: [],
    accusatoryHits,
    note: lines.join('\n'),
  };
}
