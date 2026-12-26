/**
 * Pure domain logic for the Disability Certification Camp Accommodation &
 * Assistive Support Logistics Directory (#6236).
 *
 * Covers parsing, schema validation, privacy scrubbing, UTC-safe date boundaries,
 * staleness checks, district-level jurisdiction matching, accessibility gap flags,
 * slot status, amended/cancelled notice history, filtering, and structured
 * accommodation query templates.
 */

import {
  ACCESSIBILITY_FEATURES,
  CATALOG_METADATA,
  COMMUNICATION_SUPPORT_FEATURES,
  OFFICIAL_HOST_ALLOWLIST,
} from './data';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Fields that must NEVER appear on public camp directory records.
 */
export const FORBIDDEN_PUBLIC_FIELDS = [
  'attendeeName',
  'applicantName',
  'patientName',
  'beneficiaryName',
  'caregiverName',
  'aadhaar',
  'aadhaarNumber',
  'udidNumber',
  'pan',
  'mobile',
  'phonePersonal',
  'diagnosis',
  'medicalCondition',
  'disabilityPercentage',
  'clinicalNotes',
  'certificateScan',
  'certificateFile',
  'prescription',
  'medicalReport',
];

const SENSITIVE_TEXT_PATTERNS = [
  { key: 'aadhaar', label: '12-digit ID / Aadhaar-like number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { key: 'phone', label: '10-digit phone number', regex: /(?<!\d)(?:\+91[\s-]?)?[6-9]\d{9}(?!\d)/g },
  { key: 'email', label: 'email address', regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi },
  { key: 'pan', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi },
  { key: 'udid', label: 'UDID-like number', regex: /\b[A-Z]{2}\d{14,18}\b/gi },
];

const MEDICAL_KEYWORDS_RE =
  /\b(diagnosis|diagnosed|icd-?10|medical report|doctor prescription|discharge summary|certificate scan|biopsy|x-?ray|mri|ct scan|blood report|audiogram|iq score|psychiatr|schizophren|epileps|cerebral palsy|autism|clinical note|disability\s+%\s*\d*|\d{1,3}\s*%\s*disabled)\b/i;

/**
 * Safely parse a strict YYYY-MM-DD date string to a UTC midnight timestamp.
 * Rejects impossible calendar dates (e.g. 2026-02-30).
 */
export function parseIsoDateUtc(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value.trim())) return null;
  const trimmed = value.trim();
  const [y, m, d] = trimmed.split('-').map(Number);
  const ts = Date.UTC(y, m - 1, d);
  const check = new Date(ts);
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== m - 1 ||
    check.getUTCDate() !== d
  ) {
    return null;
  }
  return ts;
}

/**
 * Difference in whole calendar days (later - earlier) using UTC dates.
 */
export function daysBetweenIso(earlierIso, laterIso) {
  const start = parseIsoDateUtc(earlierIso);
  const end = parseIsoDateUtc(laterIso);
  if (start === null || end === null) return null;
  return Math.round((end - start) / MS_PER_DAY);
}

/**
 * Validate that a source URL is HTTPS and on the official host allowlist.
 */
export function isAllowedOfficialUrl(url, allowlist = OFFICIAL_HOST_ALLOWLIST) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    return allowlist.includes(parsed.hostname.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Scrub forbidden personal/medical fields from a public camp object.
 */
export function sanitizePublicCampRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const copy = { ...raw };
  const strippedFields = [];
  for (const field of FORBIDDEN_PUBLIC_FIELDS) {
    if (field in copy) {
      delete copy[field];
      strippedFields.push(field);
    }
  }
  return {
    record: copy,
    strippedFields,
  };
}

/**
 * Redact ID numbers, phone numbers, emails, and PAN/UDID patterns from free text.
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string') return { text: '', findings: [] };
  let cleaned = text;
  const findings = [];
  for (const pattern of SENSITIVE_TEXT_PATTERNS) {
    pattern.regex.lastIndex = 0;
    if (pattern.regex.test(cleaned)) {
      findings.push(pattern.label);
      pattern.regex.lastIndex = 0;
      cleaned = cleaned.replace(pattern.regex, '[REDACTED]');
    }
  }
  return { text: cleaned, findings };
}

/**
 * Detect whether user text appears to contain diagnosis details or medical documents
 * that should NOT be submitted in an accommodation logistics query.
 */
export function detectSensitiveMedicalInput(text) {
  if (typeof text !== 'string' || !text.trim()) {
    return { hasSensitiveMedicalContent: false, warnings: [] };
  }
  const warnings = [];
  if (MEDICAL_KEYWORDS_RE.test(text)) {
    warnings.push(
      'Avoid including medical diagnoses, clinical terms, percentages, or certificate details. Describe only the practical access or communication support needed (for example: ramp access or ISL interpreter).',
    );
  }
  const { findings } = redactSensitiveText(text);
  if (findings.length > 0) {
    warnings.push(`Sensitive identifiers detected and redacted: ${findings.join(', ')}.`);
  }
  return {
    hasSensitiveMedicalContent: MEDICAL_KEYWORDS_RE.test(text) || findings.length > 0,
    warnings,
  };
}

/**
 * Validate a camp record's provenance, dates, official URL, and schema fields.
 */
export function validateCampRecord(raw, sourcesById = new Map(), options = {}) {
  const {
    allowlist = OFFICIAL_HOST_ALLOWLIST,
    referenceDate = CATALOG_METADATA.referenceDate,
    staleAfterDays = CATALOG_METADATA.staleAfterDays,
  } = options;

  const errors = [];
  const warnings = [];

  if (!raw || typeof raw !== 'object') {
    return { valid: false, errors: ['Camp record must be an object.'], warnings };
  }

  if (!raw.id || typeof raw.id !== 'string') errors.push('Missing string camp id.');
  if (!raw.title || typeof raw.title !== 'string') errors.push('Missing camp title.');
  if (!raw.state || !raw.district) errors.push('Missing state or district jurisdiction.');
  if (!raw.authority) errors.push('Missing issuing authority.');

  if (parseIsoDateUtc(raw.campDate) === null) errors.push('Invalid or missing campDate (YYYY-MM-DD required).');
  if (parseIsoDateUtc(raw.publicationDate) === null) errors.push('Invalid or missing publicationDate.');
  if (parseIsoDateUtc(raw.effectiveDate) === null) errors.push('Invalid or missing effectiveDate.');
  if (parseIsoDateUtc(raw.lastVerifiedDate) === null) errors.push('Invalid or missing lastVerifiedDate.');

  if (raw.endDate && parseIsoDateUtc(raw.endDate) === null) {
    errors.push('Invalid endDate format.');
  } else if (raw.endDate && raw.campDate && daysBetweenIso(raw.campDate, raw.endDate) < 0) {
    errors.push('endDate cannot precede campDate.');
  }

  const source = sourcesById.get(raw.sourceId);
  if (!source) {
    errors.push(`Unknown sourceId: ${raw.sourceId || '(missing)'}`);
  } else {
    if (!isAllowedOfficialUrl(source.url, allowlist)) {
      errors.push(`Source URL is not an allowed official HTTPS portal: ${source.url}`);
    }
    if (source.status === 'unavailable') {
      warnings.push('Upstream official source is marked unavailable.');
    }
  }

  if (raw.appointment?.registrationUrl && !isAllowedOfficialUrl(raw.appointment.registrationUrl, allowlist)) {
    warnings.push('Registration URL is outside the verified HTTPS official host allowlist.');
  }

  const freshness = evaluateFreshness(raw.lastVerifiedDate, source?.status, {
    referenceDate,
    staleAfterDays,
  });
  if (freshness.isStale) {
    warnings.push(`Record was last verified ${freshness.daysSinceVerified} days ago (> ${staleAfterDays} day threshold).`);
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

/**
 * Normalize and enrich a raw camp record with computed freshness, date window,
 * slot status, accessibility gaps, and notice history.
 */
export function parseCampRecord(raw, sourcesById = new Map(), options = {}) {
  const {
    referenceDate = CATALOG_METADATA.referenceDate,
    staleAfterDays = CATALOG_METADATA.staleAfterDays,
    allowlist = OFFICIAL_HOST_ALLOWLIST,
  } = options;

  const sanitized = sanitizePublicCampRecord(raw);
  if (!sanitized) return null;

  const base = sanitized.record;
  const source = sourcesById.get(base.sourceId) || null;
  const validation = validateCampRecord(base, sourcesById, { referenceDate, staleAfterDays, allowlist });
  const freshness = evaluateFreshness(base.lastVerifiedDate, source?.status, {
    referenceDate,
    staleAfterDays,
  });
  const dateWindow = evaluateDateWindow(base.campDate, base.endDate || base.campDate, base.effectiveDate, referenceDate);
  const slotStatus = evaluateSlotStatus(base.appointment, base.status);
  const accessibilityGaps = evaluateAccessibilityGaps(base.accessibility, base.communicationSupport);
  const noticeTimeline = getNoticeTimeline(base.noticeHistory);

  return {
    ...base,
    source,
    strippedPrivateFields: sanitized.strippedFields,
    validation,
    freshness,
    dateWindow,
    slotStatus,
    accessibilityGaps,
    noticeTimeline,
  };
}

/**
 * Evaluate verification freshness / staleness / unavailability.
 */
export function evaluateFreshness(
  lastVerifiedDate,
  sourceStatus = 'verified',
  { referenceDate = CATALOG_METADATA.referenceDate, staleAfterDays = CATALOG_METADATA.staleAfterDays } = {},
) {
  if (sourceStatus === 'unavailable') {
    return {
      status: 'unavailable',
      isStale: true,
      isUnavailable: true,
      daysSinceVerified: daysBetweenIso(lastVerifiedDate, referenceDate),
      label: 'Source unavailable',
    };
  }
  const ageDays = daysBetweenIso(lastVerifiedDate, referenceDate);
  if (ageDays === null) {
    return {
      status: 'unverified',
      isStale: true,
      isUnavailable: false,
      daysSinceVerified: null,
      label: 'Verification date missing/invalid',
    };
  }
  if (ageDays < 0) {
    return {
      status: 'future-dated',
      isStale: true,
      isUnavailable: false,
      daysSinceVerified: ageDays,
      label: 'Verification date is in the future — review required',
    };
  }
  if (ageDays > staleAfterDays || sourceStatus === 'stale') {
    return {
      status: 'stale',
      isStale: true,
      isUnavailable: false,
      daysSinceVerified: ageDays,
      label: `Stale (${ageDays} days since last verified)`,
    };
  }
  return {
    status: 'fresh',
    isStale: false,
    isUnavailable: false,
    daysSinceVerified: ageDays,
    label: `Verified ${ageDays}d ago`,
  };
}

/**
 * Determine date boundary window relative to referenceDate.
 */
export function evaluateDateWindow(campDate, endDate = campDate, effectiveDate = campDate, referenceDate = CATALOG_METADATA.referenceDate) {
  const startDiff = daysBetweenIso(referenceDate, campDate);
  const endDiff = daysBetweenIso(referenceDate, endDate || campDate);
  const effectiveDiff = daysBetweenIso(referenceDate, effectiveDate || campDate);

  if (startDiff === null || endDiff === null) {
    return { bucket: 'invalid', isPast: false, isToday: false, isUpcoming: false, isNotYetEffective: false, daysUntilStart: null };
  }

  const isNotYetEffective = effectiveDiff !== null && effectiveDiff > 0;
  if (endDiff < 0) {
    return { bucket: 'past', isPast: true, isToday: false, isUpcoming: false, isNotYetEffective, daysUntilStart: startDiff };
  }
  if (startDiff <= 0 && endDiff >= 0) {
    return { bucket: 'today', isPast: false, isToday: true, isUpcoming: false, isNotYetEffective, daysUntilStart: startDiff };
  }
  if (startDiff <= 7) {
    return { bucket: 'next-7-days', isPast: false, isToday: false, isUpcoming: true, isNotYetEffective, daysUntilStart: startDiff };
  }
  return { bucket: 'upcoming', isPast: false, isToday: false, isUpcoming: true, isNotYetEffective, daysUntilStart: startDiff };
}

/**
 * Evaluate appointment slot availability with strict boundary checks.
 */
export function evaluateSlotStatus(appointment = {}, campStatus = 'scheduled') {
  if (campStatus === 'cancelled') {
    return { code: 'cancelled', isLimited: false, isFull: true, label: 'Cancelled — slots closed' };
  }
  if (campStatus === 'unconfirmed') {
    return { code: 'unconfirmed', isLimited: false, isFull: false, label: 'Slots unconfirmed — source unavailable' };
  }
  const total = typeof appointment?.totalSlots === 'number' ? appointment.totalSlots : null;
  const remaining = typeof appointment?.remainingSlots === 'number' ? appointment.remainingSlots : null;

  if (total === null && remaining === null) {
    if (appointment?.mode === 'walk-in') {
      return { code: 'walk-in-open', isLimited: false, isFull: false, label: 'Walk-in (no slot cap published)' };
    }
    return { code: 'unconfirmed', isLimited: false, isFull: false, label: 'Slot count not published' };
  }

  if (remaining !== null && remaining <= 0) {
    return { code: 'full', isLimited: false, isFull: true, label: 'Slots full / waitlist — confirm before travel' };
  }

  const ratio = total && total > 0 && remaining !== null ? remaining / total : null;
  const isLimited =
    (remaining !== null && remaining <= 10) ||
    (ratio !== null && ratio <= 0.2);

  if (isLimited) {
    return {
      code: 'limited',
      isLimited: true,
      isFull: false,
      label: `Limited slots (${remaining}${total ? ` of ${total}` : ''} left)`,
    };
  }

  return {
    code: 'available',
    isLimited: false,
    isFull: false,
    label: remaining !== null ? `${remaining}${total ? ` of ${total}` : ''} slots listed` : 'Slots published',
  };
}

/**
 * Identify missing or unconfirmed accessibility & communication support items
 * so attendees are explicitly prompted to confirm before travelling.
 */
export function evaluateAccessibilityGaps(accessibility = {}, communicationSupport = {}) {
  const missingVenue = [];
  const missingCommunication = [];
  const unavailableVenue = [];

  for (const item of ACCESSIBILITY_FEATURES) {
    const val = accessibility?.[item.key];
    if (!val || val === 'unknown' || val === 'unconfirmed') {
      missingVenue.push({ key: item.key, label: item.label, labelHi: item.labelHi });
    } else if (val === 'unavailable') {
      unavailableVenue.push({ key: item.key, label: item.label, labelHi: item.labelHi });
    }
  }

  for (const item of COMMUNICATION_SUPPORT_FEATURES) {
    const val = communicationSupport?.[item.key];
    if (!val || val === 'unknown' || val === 'unconfirmed') {
      missingCommunication.push({ key: item.key, label: item.label, labelHi: item.labelHi });
    }
  }

  const totalMissing = missingVenue.length + missingCommunication.length;
  return {
    missingVenue,
    missingCommunication,
    unavailableVenue,
    totalMissing,
    needsPreVisitConfirmation: totalMissing > 0 || unavailableVenue.length > 0,
  };
}

/**
 * Evaluate district-level jurisdiction eligibility for a user's selected state/district.
 */
export function evaluateJurisdictionAccess(camp, userLocation = {}) {
  const userState = (userLocation.state || '').trim().toLowerCase();
  const userDistrict = (userLocation.district || '').trim().toLowerCase();

  if (!userState && !userDistrict) {
    return { status: 'unspecified', eligible: null, label: 'Select your district to check jurisdiction rules' };
  }

  const campState = (camp?.state || '').trim().toLowerCase();
  const campDistrict = (camp?.district || '').trim().toLowerCase();
  const sameState = !userState || userState === campState;
  const sameDistrict = userDistrict && userDistrict === campDistrict;

  if (sameState && sameDistrict) {
    return { status: 'in-district', eligible: true, label: 'Matches your district jurisdiction' };
  }

  if (camp?.jurisdictionScope === 'state-wide-with-priority' && sameState) {
    return {
      status: 'priority-other-district',
      eligible: null,
      label: 'Priority for local district — confirm out-of-district entry before travelling',
    };
  }

  if (camp?.jurisdictionScope === 'referral-only') {
    return {
      status: 'referral-required',
      eligible: false,
      label: 'Outside district — referral/prior confirmation required',
    };
  }

  if (camp?.jurisdictionScope === 'district-residents-only') {
    return {
      status: 'out-of-district',
      eligible: false,
      label: `District-restricted (${camp.district}) — apply in your home district`,
    };
  }

  return { status: 'unconfirmed', eligible: null, label: 'Verify district jurisdiction on the official notice' };
}

/**
 * Sort notice history newest-first while flagging superseded entries and venue changes.
 */
export function getNoticeTimeline(noticeHistory = []) {
  if (!Array.isArray(noticeHistory) || noticeHistory.length === 0) {
    return { entries: [], latest: null, hasVenueChange: false, hasCancellation: false, hasReschedule: false, supersededCount: 0 };
  }
  const entries = [...noticeHistory].sort((a, b) => {
    const versionDiff = (b.version || 0) - (a.version || 0);
    if (versionDiff !== 0) return versionDiff;
    return (parseIsoDateUtc(b.issuedDate) || 0) - (parseIsoDateUtc(a.issuedDate) || 0);
  });
  const latest = entries[0];
  return {
    entries,
    latest,
    hasVenueChange: entries.some((n) => n.type === 'venue-change' || (n.previousVenue && n.updatedVenue && n.previousVenue !== n.updatedVenue)),
    hasCancellation: entries.some((n) => n.type === 'cancelled'),
    hasReschedule: entries.some((n) => n.type === 'rescheduled' || (n.previousDate && n.updatedDate && n.previousDate !== n.updatedDate)),
    supersededCount: entries.filter((n) => n.status === 'superseded').length,
  };
}

/**
 * Filter & sort normalized camp records.
 */
export function filterCamps(camps = [], filters = {}) {
  const {
    state = 'all',
    district = 'all',
    authorityType = 'all',
    dateWindow = 'all',
    appointmentMode = 'all',
    requireStepFree = false,
    requireAccessibleToilet = false,
    requireInterpreter = false,
    requireCaregiverPermitted = false,
    includeCancelled = true,
    includeStale = true,
    query = '',
    jurisdictionDistrict = '',
    jurisdictionState = '',
  } = filters;

  const q = query.trim().toLowerCase();

  const filtered = camps.filter((camp) => {
    if (!camp) return false;
    if (state !== 'all' && camp.state !== state) return false;
    if (district !== 'all' && camp.district !== district) return false;
    if (authorityType !== 'all' && camp.authorityType !== authorityType) return false;
    if (appointmentMode !== 'all' && camp.appointment?.mode !== appointmentMode) return false;

    if (!includeCancelled && camp.status === 'cancelled') return false;
    if (!includeStale && (camp.freshness?.isStale || camp.freshness?.isUnavailable)) return false;

    if (dateWindow === 'upcoming-and-today' && camp.dateWindow?.isPast) return false;
    if (dateWindow === 'next-7-days' && camp.dateWindow?.bucket !== 'next-7-days' && camp.dateWindow?.bucket !== 'today') return false;
    if (dateWindow === 'past' && !camp.dateWindow?.isPast) return false;

    if (requireStepFree && camp.accessibility?.stepFreeAccess !== 'available') return false;
    if (requireAccessibleToilet && camp.accessibility?.accessibleToilets !== 'available') return false;
    if (
      requireInterpreter &&
      camp.communicationSupport?.signLanguageInterpreter !== 'available' &&
      camp.communicationSupport?.writtenOrCaptionedInstructions !== 'available'
    ) {
      return false;
    }
    if (requireCaregiverPermitted && camp.caregiverSupport?.permitted !== true) return false;

    if (jurisdictionDistrict) {
      const access = evaluateJurisdictionAccess(camp, {
        state: jurisdictionState || (state !== 'all' ? state : ''),
        district: jurisdictionDistrict,
      });
      if (access.status === 'out-of-district') return false;
    }

    if (q) {
      const haystack = [
        camp.title,
        camp.titleHi,
        camp.district,
        camp.state,
        camp.authority,
        camp.venue?.name,
        camp.venue?.address,
        camp.venue?.previousVenueName,
        ...(camp.communicationSupport?.languages || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    return true;
  });

  // Sort: active upcoming/today first (earliest date first), then rescheduled/upcoming, then stale/unconfirmed/cancelled
  const rank = (c) => {
    if (c.status === 'cancelled') return 4;
    if (c.freshness?.isUnavailable) return 3;
    if (c.freshness?.isStale || c.dateWindow?.isPast) return 2;
    return 1;
  };

  return filtered.sort((a, b) => {
    const rDiff = rank(a) - rank(b);
    if (rDiff !== 0) return rDiff;
    return (parseIsoDateUtc(a.campDate) || 0) - (parseIsoDateUtc(b.campDate) || 0);
  });
}

/**
 * Build a structured, privacy-safe accommodation & assistive support query template.
 * Never includes medical diagnosis details or sensitive IDs; automatically redacts them.
 */
export function buildAccommodationQueryTemplate({
  camp,
  language = 'en',
  requestedSupports = [],
  caregiverAccompanying = false,
  representativeAssistance = false,
  preferredCommunication = 'written',
  extraNote = '',
} = {}) {
  const redaction = redactSensitiveText(extraNote);
  const medicalCheck = detectSensitiveMedicalInput(extraNote);
  const campName = language === 'hi' && camp?.titleHi ? camp.titleHi : camp?.title || 'Selected Disability Certification Camp';
  const venueName = camp?.venue?.name || 'Confirm venue on official circular';
  const campDate = camp?.campDate || 'Date pending official confirmation';
  const authority = camp?.authority || 'Concerned Issuing Authority / District Medical Board';
  const sourceUrl = camp?.source?.url || 'https://www.swavlambancard.gov.in/';

  const supportLines =
    requestedSupports.length > 0
      ? requestedSupports.map((s) => `- ${s}`)
      : language === 'hi'
        ? ['- (अपनी आवश्यक सहायता ऊपर से चुनें, जैसे रैंप, सुगम्य शौचालय, या दुभाषिया)']
        : ['- (Select the practical access or communication supports you need above)'];

  const sanitizedNote = medicalCheck.hasSensitiveMedicalContent && MEDICAL_KEYWORDS_RE.test(extraNote)
    ? (language === 'hi'
        ? '[सुरक्षा हेतु चिकित्सीय/निदान विवरण हटा दिया गया है — कृपया केवल व्यावहारिक सुविधा की मांग लिखें]'
        : '[Medical/diagnosis text omitted for privacy — state only practical access or communication needs]')
    : redaction.text.trim();

  if (language === 'hi') {
    const lines = [
      'विषय: दिव्यांगता प्रमाणन शिविर हेतु सुगम्यता एवं सहायक व्यवस्था की पुष्टि का अनुरोध',
      '',
      `प्रति: ${authority}`,
      `शिविर संदर्भ: ${campName}`,
      `निर्धारित तिथि एवं स्थान: ${campDate} | ${venueName}`,
      '',
      'महोदय / महोदया,',
      '',
      'मैं उपर्युक्त दिव्यांगता प्रमाणन शिविर में उपस्थित होने से पहले निम्नलिखित व्यावहारिक सुगम्यता एवं संचार सहायता की उपलब्धता की पुष्टि करना चाहता/चाहती हूँ:',
      ...supportLines,
      caregiverAccompanying
        ? '- मेरे साथ एक देखभालकर्ता / सहयोगी उपस्थित रहेंगे। कृपया प्रवेश और प्रतीक्षा क्षेत्र में उनकी अनुमति की पुष्टि करें।'
        : null,
      representativeAssistance
        ? '- कृपया प्रशासनिक सहायता हेतु अधिकृत प्रतिनिधि से संबंधित आवश्यक दस्तावेज़ नियम स्पष्ट करें (मूल्यांकन हेतु आवेदक की उपस्थिति ध्यान में रखते हुए)।'
        : null,
      `- पसंदीदा संपर्क/निर्देश माध्यम: ${preferredCommunication}`,
      sanitizedNote ? `- अतिरिक्त गैर-चिकित्सीय नोट: ${sanitizedNote}` : null,
      '',
      'कृपया यह भी पुष्टि करें कि क्या शिविर का स्थान, समय, या स्लॉट स्थिति बदली गई है।',
      'मैं इस संदेश में कोई चिकित्सीय रिपोर्ट, निदान, या पहचान संख्या साझा नहीं कर रहा/रही हूँ।',
      '',
      `आधिकारिक संदर्भ पोर्टल: ${sourceUrl}`,
      'नोट: यह एक तैयार ड्राफ्ट है; यह टूल इसे स्वचालित रूप से सबमिट नहीं करता।',
    ].filter((line) => line !== null);

    return {
      text: lines.join('\n'),
      warnings: medicalCheck.warnings,
      redactedFindings: redaction.findings,
    };
  }

  const lines = [
    'Subject: Request to Confirm Accessibility & Accommodation Arrangements for Certification Camp',
    '',
    `To: ${authority}`,
    `Camp Reference: ${campName}`,
    `Listed Date & Venue: ${campDate} | ${venueName}`,
    '',
    'Respected Sir / Madam,',
    '',
    'Before travelling to the camp listed above, I would like to confirm availability of the following practical accessibility and communication supports:',
    ...supportLines,
    caregiverAccompanying
      ? '- Caregiver accompaniment: One caregiver/companion plans to accompany me in the registration and waiting area. Please confirm entry rules.'
      : null,
    representativeAssistance
      ? '- Representative query: Please confirm whether an authorized representative may assist with administrative steps (noting applicant presence requirements for clinical assessment).'
      : null,
    `- Preferred confirmation format: ${preferredCommunication}`,
    sanitizedNote ? `- Additional non-medical logistics note: ${sanitizedNote}` : null,
    '',
    'Could you also confirm that the camp date, venue, appointment slot status, and district jurisdiction rules have not changed?',
    'For privacy, no medical diagnosis, clinical report, certificate scan, or ID number is included in this message.',
    '',
    `Official reference portal: ${sourceUrl}`,
    'Note: Draft template only — nothing has been sent or submitted automatically.',
  ].filter((line) => line !== null);

  return {
    text: lines.join('\n'),
    warnings: medicalCheck.warnings,
    redactedFindings: redaction.findings,
  };
}
