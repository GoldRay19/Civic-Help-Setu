/**
 * @file schema.js
 * @description Canonical schema definitions, constants, validators, and privacy
 * safeguards for the State Scheme Eligibility Source Comparison and Change Log (#7898).
 *
 * Reuses:
 *  - safeHttpUrl / sanitizePlainText from src/utils/safeContent.js
 *  - FORBIDDEN_FIELDS from src/services/versionedEligibilityPolicyService.js
 *  - INDIAN_STATES_AND_UTS from src/data/jurisdictions.js
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';
import { FORBIDDEN_FIELDS } from '../../services/versionedEligibilityPolicyService.js';
import { INDIAN_STATES_AND_UTS } from '../../data/jurisdictions.js';

export { FORBIDDEN_FIELDS, INDIAN_STATES_AND_UTS };

export const SCHEMA_VERSION = 'state-scheme-source-comparison-v1';
export const MIN_SELECTED_SCHEMES = 2;
export const MAX_SELECTED_SCHEMES = 4;
export const DEFAULT_STALE_THRESHOLD_DAYS = 180;
export const DEFAULT_REFERENCE_DATE = '2026-12-30';
export const CHECKLIST_STORAGE_KEY = 'chs.state_scheme_source_comparison.checklist.v1';

export const OFFICIAL_HOST_SUFFIXES = Object.freeze([
  '.gov.in',
  '.nic.in',
  '.sansad.in',
]);

export const EXACT_OFFICIAL_HOSTS = Object.freeze([
  'gov.in',
  'nic.in',
  'sansad.in',
]);

export const SOURCE_STATUSES = Object.freeze([
  'verified',
  'stale',
  'outdated',
  'superseded',
  'conflicting',
  'unavailable',
  'missing',
  'unverified',
  'invalid_date',
]);

export const CRITERION_DIMENSIONS = Object.freeze([
  { id: 'residency', label: 'Residency / domicile' },
  { id: 'age', label: 'Age bracket' },
  { id: 'marital_or_household_role', label: 'Household or marital category' },
  { id: 'income_limit', label: 'Annual family income limit' },
  { id: 'benefit_amount', label: 'Monthly assistance (context only)' },
  { id: 'exclusions', label: 'Key exclusions' },
  { id: 'required_linkages', label: 'Ration card, health card, or bank linkage' },
  { id: 'land_or_utility_cap', label: 'Land or electricity cap' },
  { id: 'channel_and_verification', label: 'Official application / verification channel' },
]);

export const PLAIN_LANGUAGE_STEPS = Object.freeze([
  {
    id: 'step-select-schemes',
    order: 1,
    required: true,
    title: 'Pick the state schemes to compare',
    detail:
      'Choose 2 to 4 state schemes. Each column stays labelled with its own state jurisdiction because rules never transfer across state borders.',
  },
  {
    id: 'step-check-sources',
    order: 2,
    required: true,
    title: 'Check every source link and last-verified date',
    detail:
      'Look for HTTPS .gov.in or .nic.in links and recent verification dates. Treat missing, unavailable, unverified, or outdated rows as unconfirmed.',
  },
  {
    id: 'step-review-conflicts',
    order: 3,
    required: true,
    title: 'Review conflicts and the revision change log',
    detail:
      'Different limits in different states are normal jurisdictional rules. Conflicts occur only when two sources for the same state scheme disagree or share the same effective date.',
  },
  {
    id: 'step-confirm-authority',
    order: 4,
    required: false,
    title: 'Confirm directly with the issuing department',
    detail:
      'Before applying or gathering documents, check the latest government order and open-window notice on the official state portal or at a designated local office.',
  },
]);

export const SAFEGUARD_NOTICES = Object.freeze({
  independence:
    'Independent informational comparison only. Civic Help Setu is not affiliated with any state or central government department and does not decide or guarantee scheme eligibility.',
  noGuarantee:
    'This comparison never issues an "Eligible", "Ineligible", or guaranteed benefit conclusion. Missing, outdated, unavailable, or conflicting records are flagged as requiring official confirmation.',
  boundary:
    'Jurisdiction boundary: State scheme criteria apply only within that state. A rule, income cap, or age limit from one state does not apply to residents of another state.',
  privacy:
    'No personal data collected: Do not enter Aadhaar, PAN, ration card numbers, phone numbers, emails, bank/UPI details, OTPs, passwords, or household income figures. Review ticks stay in this browser tab only.',
  changeLogCaveat:
    'Effective dates indicate when a rule was published or began applying. An absent excerpt does not prove a rule ended. Unless a government order states otherwise, rule changes apply prospectively.',
});

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const SAFE_ID_RE = /^[a-z0-9][a-z0-9_-]{1,79}$/i;

const SENSITIVE_PATTERNS = Object.freeze([
  { id: 'aadhaar_like', label: 'Aadhaar-like 12-digit number', regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g },
  { id: 'pan_like', label: 'PAN-like identifier', regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g },
  { id: 'email', label: 'Email address', regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { id: 'phone_in', label: 'Phone number', regex: /\b(?:\+91[\s-]?)?[6-9]\d{9}\b/g },
  { id: 'ifsc_like', label: 'IFSC bank code', regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  { id: 'upi_like', label: 'UPI handle', regex: /\b[a-zA-Z0-9._-]{2,}@(?:upi|ybl|okaxis|okhdfcbank|okicici|oksbi|paytm)\b/gi },
  { id: 'secret_keyword', label: 'Credential/OTP keyword', regex: /\b(?:otp|password|passcode|mpin|cvv)\s*[:=-]\s*\S+/gi },
]);

export function isNonEmptyText(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export function isSafeId(value) {
  return isNonEmptyText(value) && SAFE_ID_RE.test(value.trim());
}

/**
 * Validates that a value is a real YYYY-MM-DD calendar date.
 * Rejects impossible dates such as 2026-02-30 or 2026-13-01.
 */
export function isValidIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE_RE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

/**
 * Validates that a URL is HTTPS and hosted on an official Indian government
 * domain (.gov.in, .nic.in, or .sansad.in), reusing safeHttpUrl.
 */
export function isOfficialGovUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe || !safe.startsWith('https://')) return false;
  try {
    const host = new URL(safe).hostname.toLowerCase();
    return (
      EXACT_OFFICIAL_HOSTS.includes(host) ||
      OFFICIAL_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
    );
  } catch {
    return false;
  }
}

/**
 * Checks whether a string or plain object contains forbidden personal fields
 * or sensitive PII/credential patterns.
 */
export function detectSensitiveData(input) {
  const findings = [];
  const seen = new Set();

  const record = (type, label, field = '') => {
    const key = `${type}:${field}`;
    if (!seen.has(key)) {
      seen.add(key);
      findings.push(field ? { type, label, field } : { type, label });
    }
  };

  const scan = (text, field = '') => {
    if (typeof text !== 'string' || !text.trim()) return;
    for (const pattern of SENSITIVE_PATTERNS) {
      pattern.regex.lastIndex = 0;
      if (pattern.regex.test(text)) {
        record(pattern.id, pattern.label, field);
      }
    }
  };

  if (typeof input === 'string') {
    scan(input);
  } else if (input && typeof input === 'object') {
    for (const [key, value] of Object.entries(input)) {
      if (FORBIDDEN_FIELDS.includes(key.toLowerCase())) {
        record('forbidden_field', `Forbidden personal field "${key}"`, key);
      }
      if (typeof value === 'string') scan(value, key);
      else if (Array.isArray(value)) {
        value.forEach((item) => {
          if (typeof item === 'string') scan(item, key);
        });
      }
    }
  }

  return {
    hasSensitive: findings.length > 0,
    findings,
  };
}

/**
 * Redacts detected sensitive PII or credential patterns from plain text.
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string') return '';
  let out = sanitizePlainText(text);
  for (const pattern of SENSITIVE_PATTERNS) {
    pattern.regex.lastIndex = 0;
    out = out.replace(pattern.regex, '[REDACTED]');
  }
  return out;
}

/**
 * Validates a single source metadata record without throwing.
 */
export function validateSourceRecord(source) {
  const errors = [];
  if (!source || typeof source !== 'object') {
    return { valid: false, errors: ['Source record must be an object.'] };
  }
  if (!isSafeId(source.id)) errors.push('Invalid or missing source id.');
  if (!isNonEmptyText(source.title)) errors.push('Source title is required.');
  if (!isNonEmptyText(source.authority)) errors.push('Issuing authority is required.');
  if (!isNonEmptyText(source.jurisdictionLabel)) {
    errors.push('Jurisdiction label is required.');
  }
  if (source.status && !SOURCE_STATUSES.includes(source.status)) {
    errors.push(`Unsupported source status "${source.status}".`);
  }
  if (source.url !== null && source.url !== undefined && source.url !== '') {
    if (!safeHttpUrl(source.url)) {
      errors.push('Source URL is malformed or uses an unsafe protocol.');
    } else if (!source.url.trim().startsWith('https://')) {
      errors.push('Source URL must use HTTPS.');
    }
  }
  if (source.lastVerifiedAt !== null && source.lastVerifiedAt !== undefined && source.lastVerifiedAt !== '') {
    if (!isValidIsoDate(source.lastVerifiedAt)) {
      errors.push('lastVerifiedAt must be a valid YYYY-MM-DD calendar date.');
    }
  }
  if (source.effectiveFrom !== null && source.effectiveFrom !== undefined && source.effectiveFrom !== '') {
    if (!isValidIsoDate(source.effectiveFrom)) {
      errors.push('effectiveFrom must be a valid YYYY-MM-DD calendar date.');
    }
  }
  return { valid: errors.length === 0, errors };
}

/**
 * Validates a local-only source update draft submitted in the browser.
 * Never transmits data and never modifies authoritative catalog records.
 */
export function validateDraftUpdate(draft, referenceDate = DEFAULT_REFERENCE_DATE) {
  const errors = {};
  const schemeId = sanitizePlainText(draft?.schemeId || '', { max: 80, multiline: false });
  const criterionId = sanitizePlainText(draft?.criterionId || '', { max: 80, multiline: false });
  const sourceTitle = sanitizePlainText(draft?.sourceTitle || '', { max: 160, multiline: false });
  const sourceUrl = sanitizePlainText(draft?.sourceUrl || '', { max: 1024, multiline: false });
  const revisionDate = sanitizePlainText(draft?.revisionDate || '', { max: 20, multiline: false });
  const note = sanitizePlainText(draft?.note || '', { max: 600, multiline: true });

  if (!isSafeId(schemeId)) {
    errors.schemeId = 'Select a state scheme for this source note.';
  }
  if (!CRITERION_DIMENSIONS.some((d) => d.id === criterionId)) {
    errors.criterionId = 'Select an eligibility topic.';
  }
  if (sourceTitle.length < 4) {
    errors.sourceTitle = 'Enter a descriptive official document or portal title (at least 4 characters).';
  }
  if (!sourceUrl) {
    errors.sourceUrl = 'Enter an official HTTPS source link (for example https://example.gov.in/).';
  } else if (!safeHttpUrl(sourceUrl) || !sourceUrl.startsWith('https://')) {
    errors.sourceUrl = 'Source URL must be a valid https:// link with no embedded credentials.';
  } else if (!isOfficialGovUrl(sourceUrl)) {
    errors.sourceUrl =
      'Only official Indian government domains (.gov.in, .nic.in, or .sansad.in) can be logged as authoritative sources.';
  }
  if (!revisionDate || !isValidIsoDate(revisionDate)) {
    errors.revisionDate = 'Enter a valid calendar date in YYYY-MM-DD format.';
  } else if (isValidIsoDate(referenceDate) && revisionDate > referenceDate) {
    errors.revisionDate = `Revision date cannot be after the reference date (${referenceDate}).`;
  }
  if (note.length < 8) {
    errors.note = 'Add a brief plain-language summary of what changed or needs review (at least 8 characters).';
  }

  const sensitivity = detectSensitiveData({ sourceTitle, note, sourceUrl });
  if (sensitivity.hasSensitive) {
    const labels = sensitivity.findings.map((f) => f.label).join(', ');
    errors.privacy = `Remove personal or sensitive details (${labels}) before saving this review note.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      schemeId,
      criterionId,
      sourceTitle,
      sourceUrl,
      revisionDate,
      note,
    },
  };
}
