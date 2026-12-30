/**
 * @file engine.js
 * @description Pure validation, official-source verification, freshness checks,
 * unverified-rate suppression guardrails, privacy redaction, and plain-language
 * grievance draft generation for the Public Cremation Service Fee Disclosure &
 * Receipt Grievance Navigator (#7896).
 */

import {
  FACILITY_TYPES,
  FRESHNESS_STATUS_META,
  GUIDE_METADATA,
  ISSUE_TYPES,
  RECEIPT_STATUS_OPTIONS,
} from './catalog.js';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const OFFICIAL_GOV_HOST_RE = /(?:^|\.)(?:gov|nic)\.in$/i;

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_RE = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const UPI_RE =
  /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const BANK_RE = /\b\d{9,18}\b/g;
const SECRET_RE = /\b(?:otp|passcode|password|pin|auth_?token)\b\s*[:=]\s*\S+/gi;
const FAMILY_LABEL_RE =
  /\b(deceased(?:\s+person)?(?:\s+name)?|applicant(?:\s+name)?|father(?:'s)?\s+name|mother(?:'s)?\s+name|spouse(?:'s)?\s+name|husband(?:'s)?\s+name|wife(?:'s)?\s+name|relative(?:'s)?\s+name|next\s+of\s+kin)\s*[:=-]\s*([^\n,;]+)/gi;
const RELATION_CUE_RE =
  /\b(s\/o|d\/o|w\/o|c\/o|son\s+of|daughter\s+of|wife\s+of|husband\s+of)\s+([A-Za-z][A-Za-z.\s]{1,40}?)(?=\s*(?:[,.;\n]|$))/gi;

const PII_RULES = [
  { key: 'email', label: 'email address', regex: EMAIL_RE, replacement: '[REDACTED-EMAIL]' },
  { key: 'phone', label: 'phone number', regex: PHONE_RE, replacement: '[REDACTED-PHONE]' },
  { key: 'aadhaar', label: '12-digit ID', regex: AADHAAR_RE, replacement: '[REDACTED-ID]' },
  { key: 'pan', label: 'PAN', regex: PAN_RE, replacement: '[REDACTED-PAN]' },
  { key: 'upi', label: 'UPI ID', regex: UPI_RE, replacement: '[REDACTED-UPI]' },
  { key: 'bank', label: 'account-like number', regex: BANK_RE, replacement: '[REDACTED-ACCOUNT]' },
  { key: 'secret', label: 'OTP / secret', regex: SECRET_RE, replacement: '[REDACTED-SECRET]' },
];

/**
 * Strictly validates an ISO YYYY-MM-DD calendar date (rejects impossible dates
 * such as 2026-02-30).
 */
export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!ISO_DATE_RE.test(trimmed)) return null;
  const [y, m, d] = trimmed.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  if (
    utc.getUTCFullYear() !== y ||
    utc.getUTCMonth() !== m - 1 ||
    utc.getUTCDate() !== d
  ) {
    return null;
  }
  return utc;
}

/**
 * Computes whole UTC days elapsed from `fromIso` to `toIso`.
 * Returns null if either date is invalid.
 */
export function daysBetweenIso(fromIso, toIso) {
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIso);
  if (!from || !to) return null;
  return Math.floor((to.getTime() - from.getTime()) / 86400000);
}

/**
 * Checks whether a URL is an HTTPS link on an official Indian government domain
 * (.gov.in or .nic.in) with no embedded credentials.
 */
export function isOfficialGovUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    return OFFICIAL_GOV_HOST_RE.test(parsed.hostname);
  } catch {
    return false;
  }
}

/**
 * Returns a sanitized HTTPS .gov.in / .nic.in URL stripped of query parameters
 * and fragments, or an empty string if the URL fails verification.
 */
export function sanitizeOfficialUrl(rawUrl) {
  if (!isOfficialGovUrl(rawUrl)) return '';
  const parsed = new URL(rawUrl.trim());
  parsed.search = '';
  parsed.hash = '';
  return parsed.toString();
}

/**
 * Evaluates source freshness and status relative to `referenceDate`.
 * Automatically upgrades `verified` records older than `staleAfterDays` to
 * `outdated`, and flags missing/future verification dates as `unverified`.
 */
export function evaluateFreshness(
  entry,
  {
    referenceDate = GUIDE_METADATA.referenceDate,
    staleAfterDays = GUIDE_METADATA.staleThresholdDays,
  } = {},
) {
  const declared = entry?.sourceStatus || entry?.status || 'unverified';
  const lastVerifiedAt = entry?.lastVerifiedAt || null;
  const ageDays = lastVerifiedAt ? daysBetweenIso(lastVerifiedAt, referenceDate) : null;

  if (declared === 'unavailable') {
    return {
      status: 'unavailable',
      meta: FRESHNESS_STATUS_META.unavailable,
      ageDays,
      isStale: ageDays !== null && ageDays > staleAfterDays,
      lastVerifiedAt,
      bannerText: 'Official fee schedule unavailable in this catalog — use the verified fallback directory and confirm locally.',
    };
  }

  if (declared === 'conflict') {
    return {
      status: 'conflict',
      meta: FRESHNESS_STATUS_META.conflict,
      ageDays,
      isStale: ageDays !== null && ageDays > staleAfterDays,
      lastVerifiedAt,
      bannerText: 'Conflicting official notices reported — confirm the operative tariff in writing before quoting a specific amount.',
    };
  }

  if (declared === 'outdated') {
    return {
      status: 'outdated',
      meta: FRESHNESS_STATUS_META.outdated,
      ageDays,
      isStale: true,
      lastVerifiedAt,
      bannerText: `Outdated record (last verified ${lastVerifiedAt || 'unknown'}) — re-check the official portal or gate rate board.`,
    };
  }

  if (ageDays === null || ageDays < 0 || declared === 'unverified') {
    return {
      status: 'unverified',
      meta: FRESHNESS_STATUS_META.unverified,
      ageDays,
      isStale: false,
      lastVerifiedAt,
      bannerText: 'Verification date missing, invalid, or in the future — treat as unverified.',
    };
  }

  if (ageDays > staleAfterDays) {
    return {
      status: 'outdated',
      meta: FRESHNESS_STATUS_META.outdated,
      ageDays,
      isStale: true,
      lastVerifiedAt,
      bannerText: `Verification is ${ageDays} days old (over ${staleAfterDays}-day review window) — re-verify on the official portal.`,
    };
  }

  return {
    status: 'verified',
    meta: FRESHNESS_STATUS_META.verified,
    ageDays,
    isStale: false,
    lastVerifiedAt,
    bannerText: `Official portal verified ${ageDays} day${ageDays === 1 ? '' : 's'} ago (${lastVerifiedAt}). Confirm current rate notices directly.`,
  };
}

/**
 * Safeguard against presenting unverified, outdated, conflicting, or non-gov
 * fee amounts as authoritative cremation rates.
 */
export function evaluateFeeDisplayGuardrail(
  entry,
  {
    referenceDate = GUIDE_METADATA.referenceDate,
    staleAfterDays = GUIDE_METADATA.staleThresholdDays,
  } = {},
) {
  const freshness = evaluateFreshness(entry, { referenceDate, staleAfterDays });
  const sourceUrl = entry?.primarySource?.url || '';
  const hasOfficialSource = isOfficialGovUrl(sourceUrl);
  const hasValidEffectiveDate = Boolean(parseIsoDate(entry?.effectiveDate));
  const amount = entry?.publishedFeeAmount;
  const hasValidAmount = typeof amount === 'number' && Number.isFinite(amount) && amount >= 0;

  if (!hasOfficialSource) {
    return {
      canDisplayRate: false,
      displayMode: 'suppressed',
      amountLabel: 'Rate withheld — official .gov.in / .nic.in source required',
      reason: 'Missing or non-official source URL; unverified rates are never displayed.',
      freshness,
    };
  }

  if (freshness.status !== 'verified') {
    return {
      canDisplayRate: false,
      displayMode: 'suppressed',
      amountLabel: 'Rate withheld — confirm on current official schedule',
      reason: freshness.bannerText,
      freshness,
    };
  }

  if (!entry?.feeVerified || !hasValidAmount || !hasValidEffectiveDate) {
    return {
      canDisplayRate: false,
      displayMode: 'suppressed',
      amountLabel: 'Not published here — confirm on official municipal rate board',
      reason:
        entry?.rateAvailabilityNote ||
        'Portal link is verified, but a dated primary tariff figure is not stored in this catalog.',
      freshness,
    };
  }

  return {
    canDisplayRate: true,
    displayMode: 'verified_rate',
    amountLabel: `₹${amount.toLocaleString('en-IN')}`,
    reason: `Effective ${entry.effectiveDate}; verified ${freshness.lastVerifiedAt}.`,
    freshness,
  };
}

/**
 * Inspects free text for personal identifiers or family details that do not
 * belong in a grievance-preparation draft.
 */
export function scanSensitiveData(text) {
  const raw = String(text ?? '');
  if (!raw.trim()) {
    return { hasSensitiveData: false, categories: [], hasFamilyLabels: false };
  }
  const categories = [];
  for (const rule of PII_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(raw)) categories.push(rule.key);
    rule.regex.lastIndex = 0;
  }
  FAMILY_LABEL_RE.lastIndex = 0;
  RELATION_CUE_RE.lastIndex = 0;
  const hasFamilyLabels = FAMILY_LABEL_RE.test(raw) || RELATION_CUE_RE.test(raw);
  FAMILY_LABEL_RE.lastIndex = 0;
  RELATION_CUE_RE.lastIndex = 0;

  if (hasFamilyLabels && !categories.includes('family_name')) {
    categories.push('family_name');
  }

  return {
    hasSensitiveData: categories.length > 0,
    categories,
    hasFamilyLabels,
  };
}

/**
 * Redacts personal identifiers and labeled family/name fields from text.
 */
export function redactSensitiveData(text) {
  let out = String(text ?? '').trim();
  if (!out) return '';

  for (const rule of PII_RULES) {
    rule.regex.lastIndex = 0;
    out = out.replace(rule.regex, rule.replacement);
    rule.regex.lastIndex = 0;
  }

  FAMILY_LABEL_RE.lastIndex = 0;
  out = out.replace(FAMILY_LABEL_RE, (_, label) => `${label}: [REDACTED-NAME]`);
  FAMILY_LABEL_RE.lastIndex = 0;

  RELATION_CUE_RE.lastIndex = 0;
  out = out.replace(RELATION_CUE_RE, (_, cue) => `${cue} [REDACTED-NAME]`);
  RELATION_CUE_RE.lastIndex = 0;

  return out;
}

/**
 * Filters jurisdiction entries by search query, effective freshness status, and
 * authority tier.
 */
export function filterJurisdictions(
  entries,
  {
    query = '',
    statusFilter = 'all',
    tierFilter = 'all',
    referenceDate = GUIDE_METADATA.referenceDate,
    staleAfterDays = GUIDE_METADATA.staleThresholdDays,
  } = {},
) {
  const q = String(query ?? '').trim().toLowerCase();
  return (Array.isArray(entries) ? entries : []).filter((entry) => {
    const freshness = evaluateFreshness(entry, { referenceDate, staleAfterDays });
    if (statusFilter !== 'all' && freshness.status !== statusFilter) return false;
    if (tierFilter !== 'all' && entry.tier !== tierFilter) return false;
    if (!q) return true;
    const haystack = [
      entry.name,
      entry.state,
      entry.jurisdictionLabel,
      entry.authorityName,
      entry.feeScheduleLabel,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

/**
 * Validates the grievance preparation draft. Returns structured errors,
 * non-blocking warnings (outdated/conflict/unavailable sources, accidental PII),
 * and sanitized optional official link.
 */
export function validateGrievanceDraft(
  draft,
  {
    jurisdiction = null,
    referenceDate = GUIDE_METADATA.referenceDate,
    staleAfterDays = GUIDE_METADATA.staleThresholdDays,
  } = {},
) {
  const errors = {};
  const warnings = [];

  if (!jurisdiction) {
    errors.jurisdictionId = 'Select the jurisdiction or "Other / Unlisted City or Municipality".';
  }

  const issueValid = ISSUE_TYPES.some((item) => item.id === draft?.issueType);
  if (!issueValid) {
    errors.issueType = 'Select the receipt or fee issue you want to document.';
  }

  const receiptValid = RECEIPT_STATUS_OPTIONS.some((item) => item.id === draft?.receiptStatus);
  if (!receiptValid) {
    errors.receiptStatus = 'Select what receipt or slip was provided.';
  }

  const facilityValid = FACILITY_TYPES.some((item) => item.id === draft?.facilityType);
  if (!facilityValid) {
    errors.facilityType = 'Select the facility type (or "Composite / unsure").';
  }

  const serviceDate = String(draft?.serviceDate ?? '').trim();
  const parsedServiceDate = parseIsoDate(serviceDate);
  if (!parsedServiceDate) {
    errors.serviceDate = 'Enter a valid service date in YYYY-MM-DD format.';
  } else {
    const diff = daysBetweenIso(serviceDate, referenceDate);
    if (diff !== null && diff < 0) {
      errors.serviceDate = `Service date cannot be after today (${referenceDate}).`;
    }
  }

  const amountRaw = String(draft?.amountCharged ?? '').trim();
  if (amountRaw !== '') {
    const num = Number(amountRaw);
    if (!Number.isFinite(num) || num < 0) {
      errors.amountCharged = 'Enter a non-negative amount in rupees, or leave blank if unknown.';
    } else if (num > 1000000) {
      errors.amountCharged = 'Amount looks unusually high — double-check digits or leave blank.';
    }
  }

  let sanitizedNoticeUrl = '';
  const noticeUrlRaw = String(draft?.officialNoticeUrl ?? '').trim();
  if (noticeUrlRaw !== '') {
    if (!isOfficialGovUrl(noticeUrlRaw)) {
      errors.officialNoticeUrl =
        'Only official HTTPS .gov.in or .nic.in links are accepted here. Remove unverified or non-government URLs.';
    } else {
      sanitizedNoticeUrl = sanitizeOfficialUrl(noticeUrlRaw);
    }
  }

  const descriptionRaw = String(draft?.description ?? '').trim();
  if (descriptionRaw.length < 15) {
    errors.description =
      'Write a brief factual summary (at least 15 characters) describing the receipt or charge concern.';
  }

  if (jurisdiction?.id === 'other_unlisted' && !String(draft?.customAuthority ?? '').trim()) {
    errors.customAuthority =
      'Enter the municipality, panchayat, or local body name when using the unlisted option.';
  }

  const privacyScan = scanSensitiveData(
    [draft?.facilityLabel, draft?.customAuthority, draft?.description, draft?.receiptRef].join('\n'),
  );
  if (privacyScan.hasSensitiveData) {
    warnings.push(
      `Personal or sensitive details detected (${privacyScan.categories.join(', ')}). Remove them before filing; automatic redaction is applied to the generated draft.`,
    );
  }

  if (jurisdiction) {
    const freshness = evaluateFreshness(jurisdiction, { referenceDate, staleAfterDays });
    if (freshness.status === 'outdated') {
      warnings.push(
        `Source freshness warning: ${jurisdiction.name} was last verified on ${freshness.lastVerifiedAt || 'unknown date'}. Confirm the active rate schedule before quoting figures.`,
      );
    } else if (freshness.status === 'conflict') {
      warnings.push(
        `Conflicting notices warning: ${jurisdiction.name} has conflicting fee/timing notices. Ask the authority to confirm the operative tariff in writing.`,
      );
    } else if (freshness.status === 'unavailable') {
      warnings.push(
        `Schedule unavailable warning: No city-specific fee schedule is indexed for ${jurisdiction.name}. Do not assume another municipality’s rates apply.`,
      );
    }
  }

  if (
    parsedServiceDate &&
    jurisdiction?.lastVerifiedAt &&
    daysBetweenIso(serviceDate, jurisdiction.lastVerifiedAt) !== null &&
    Math.abs(daysBetweenIso(serviceDate, jurisdiction.lastVerifiedAt)) > staleAfterDays
  ) {
    warnings.push(
      'Fee-date context: The service date is more than 180 days from the catalog verification date. Confirm which tariff was effective on the actual service date.',
    );
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    warnings,
    privacyScan,
    sanitizedNoticeUrl,
  };
}

/**
 * Generates a plain-language complaint preparation note with clear jurisdiction
 * labels, official URLs, fee-date context, unverified-rate safeguards, and
 * default PII redaction.
 */
export function buildGrievanceDraftText(
  draft,
  {
    jurisdiction,
    referenceDate = GUIDE_METADATA.referenceDate,
    staleAfterDays = GUIDE_METADATA.staleThresholdDays,
    redactPii = true,
  } = {},
) {
  const clean = (value) => {
    const trimmed = String(value ?? '').trim();
    return redactPii ? redactSensitiveData(trimmed) : trimmed;
  };

  const issue = ISSUE_TYPES.find((item) => item.id === draft?.issueType);
  const receipt = RECEIPT_STATUS_OPTIONS.find((item) => item.id === draft?.receiptStatus);
  const facilityType = FACILITY_TYPES.find((item) => item.id === draft?.facilityType);
  const guardrail = jurisdiction
    ? evaluateFeeDisplayGuardrail(jurisdiction, { referenceDate, staleAfterDays })
    : null;

  const authorityLabel =
    jurisdiction?.id === 'other_unlisted' && String(draft?.customAuthority ?? '').trim()
      ? `${clean(draft.customAuthority)} (unlisted local body)`
      : jurisdiction?.authorityName || 'Concerned local body';

  const amountRaw = String(draft?.amountCharged ?? '').trim();
  const amountText = amountRaw !== '' && Number.isFinite(Number(amountRaw))
    ? `₹${Number(amountRaw).toLocaleString('en-IN')} (resident-reported; verify against receipt/statement)`
    : 'Not recorded / uncertain';

  const noticeUrl = sanitizeOfficialUrl(draft?.officialNoticeUrl);
  const primaryUrl = sanitizeOfficialUrl(jurisdiction?.primarySource?.url);
  const grievanceUrl = sanitizeOfficialUrl(jurisdiction?.grievanceSource?.url);

  const lines = [
    'REQUEST FOR OFFICIAL CREMATION FEE SCHEDULE CLARIFICATION & RECEIPT REVIEW',
    '-------------------------------------------------------------------------',
    `Jurisdiction: ${jurisdiction?.jurisdictionLabel || 'Unlisted jurisdiction'}`,
    `Authority: ${authorityLabel}`,
    `Facility / Ground reference: ${clean(draft?.facilityLabel) || '[Add facility name or ward]'}`,
    `Facility type: ${facilityType?.label || 'Not specified'}`,
    `Service date: ${String(draft?.serviceDate ?? '').trim() || '[YYYY-MM-DD]'}`,
    `Issue category: ${issue?.label || 'Receipt or fee clarification'}`,
    `Receipt status: ${receipt?.label || 'Not specified'}`,
    `Receipt / slip reference (non-personal): ${clean(draft?.receiptRef) || 'None provided'}`,
    `Amount reported paid/requested: ${amountText}`,
    '',
    'Published Fee & Source Verification Context:',
    `- Official fee displayed in guide: ${guardrail?.amountLabel || 'Not verified — confirm locally'}`,
    `- Source status: ${guardrail?.freshness?.meta?.label || 'Unverified'}`,
    `- Catalog last-verified date: ${guardrail?.freshness?.lastVerifiedAt || 'Not available'}`,
    `- Applicable effective date in catalog: ${jurisdiction?.effectiveDate || 'Not confirmed in catalog — please provide effective circular date'}`,
    `- Official portal reference: ${primaryUrl || 'Locate via https://www.india.gov.in/official-website-states-and-union-territories'}`,
    `- Official grievance portal reference: ${grievanceUrl || 'https://pgportal.gov.in/'}`,
  ];

  if (noticeUrl) {
    lines.push(`- Additional official notice cited by resident: ${noticeUrl}`);
  }

  lines.push(
    '',
    'Factual Summary:',
    clean(draft?.description) || '[Describe what happened without personal IDs or family names]',
    '',
    'Specific Clarification Requested:',
    '1. Please share a copy or reference number of the official cremation fee schedule effective on the service date listed above.',
    '2. Please provide an official numbered, itemized receipt separating statutory/municipal charges, optional services, fuel/consumables, and any voluntary contributions.',
    '3. If any charge exceeds or is absent from the published schedule, please clarify in writing the authorising municipal resolution or refund/adjustment process.',
    '',
    'Safeguard Note (Civic Help Setu):',
    'This is a preparation draft only — not a submitted government complaint, legal determination, or refund guarantee. Remove unnecessary personal details before submission and retain the registration number issued by the official portal.',
  );

  if (redactPii) {
    lines.push('Privacy mode: Automatic PII redaction enabled.');
  }

  return lines.join('\n');
}
