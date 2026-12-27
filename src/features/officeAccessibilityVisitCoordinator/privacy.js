/**
 * @file privacy.js
 * @description Privacy, non-diagnosis, and staff/visitor anonymization safeguards
 * for Government Office Accessibility Accommodation Request and Visit Readiness Coordinator (#5507).
 */

import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const UDID_RE =
  /\b(?:UDID|disability\s*(?:id|card|certificate))(?:\s*(?:no\.?|number))?\s*[:=#-]?\s*[A-Z0-9/-]{4,}\b/gi;
const BANK_OR_CARD_RE = /\b\d{9,18}\b/g;
const SECRET_RE = /\b(?:otp|passcode|password|pin\s*code|auth_?token)\b\s*[:=]\s*\S+/gi;

const DIAGNOSIS_TERMS_RE =
  /\b(?:diagnos(?:is|ed)|medical\s+(?:condition|history|report|record|certificate)|percentage\s+of\s+disability|\d{1,3}\s*%\s*(?:disability|impairment)|paraplegi\w*|quadriplegi\w*|cerebral\s+palsy|muscular\s+dystrophy|schizophreni\w*|bipolar|autis(?:m|tic)|epileps\w*|parkinson'?s|multiple\s+sclerosis|leprosy|hemophilia|thalassemia|sickle\s+cell|amputation|stroke\s+patient|psychiatric)\b/gi;

const INDIVIDUAL_STAFF_RE =
  /\b(?:[Oo]fficer|[Cc]lerk|[Ss]upervisor|[Mm]anager|[Ii]nspector|[Gg]uard|[Rr]eceptionist|[Dd]esk\s+[Ss]taff|[Ss]hri|[Ss]mt\.?|[Mm]r\.?|[Mm]rs\.?|[Mm]s\.?|[Dd]r\.?)\s+[A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,2}/g;

const LABELED_PERSON_RE =
  /\b(?:visitor(?:\s+name)?|citizen(?:\s+name)?|applicant(?:\s+name)?|staff(?:\s+name)?|employee(?:\s+name)?|officer(?:\s+name)?|clerk(?:\s+name)?|companion(?:\s+name)?|caregiver(?:\s+name)?)\s*[:=-]\s*([A-Za-z][a-zA-Z.'-]*(?:\s+(?!regarding\b|about\b|at\b|that\b|told\b|with\b|for\b|and\b|who\b|locked\b|waited\b)[A-Za-z][a-zA-Z.'-]*){0,2})/gi;

const PII_PATTERNS = [
  { key: 'email', label: 'email address', regex: EMAIL_RE, replacement: '[REDACTED-EMAIL]' },
  { key: 'phone', label: 'phone number', regex: PHONE_RE, replacement: '[REDACTED-PHONE]' },
  { key: 'aadhaar', label: '12-digit ID', regex: AADHAAR_RE, replacement: '[REDACTED-ID]' },
  { key: 'pan', label: 'PAN', regex: PAN_RE, replacement: '[REDACTED-PAN]' },
  { key: 'udid', label: 'disability card / UDID reference', regex: UDID_RE, replacement: '[REDACTED-UDID]' },
  { key: 'account', label: 'long numeric identifier', regex: BANK_OR_CARD_RE, replacement: '[REDACTED-NUMBER]' },
  { key: 'secret', label: 'credential / OTP', regex: SECRET_RE, replacement: '[REDACTED-SECRET]' },
];

/**
 * Validates and normalizes an official HTTPS/HTTP source URL (stripping query, hash, and credentials).
 * Returns '' if invalid or unsafe.
 */
export function sanitizeOfficialSourceUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '') || parsed.origin;
  } catch {
    return '';
  }
}

/**
 * Checks free text for sensitive personal identifiers, medical diagnoses,
 * or individual staff/visitor names without altering the source text.
 *
 * @param {unknown} input
 * @returns {{
 *   hasSensitivePii: boolean,
 *   hasDiagnosisOrMedicalDetail: boolean,
 *   hasIndividualPersonDetail: boolean,
 *   categories: string[],
 *   warnings: string[]
 * }}
 */
export function inspectPrivacyAndDiagnosisRisks(input) {
  const text = sanitizePlainText(input, { max: 2000, multiline: true });
  if (!text) {
    return {
      hasSensitivePii: false,
      hasDiagnosisOrMedicalDetail: false,
      hasIndividualPersonDetail: false,
      categories: [],
      warnings: [],
    };
  }

  const categories = [];
  for (const rule of PII_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) categories.push(rule.key);
    rule.regex.lastIndex = 0;
  }

  DIAGNOSIS_TERMS_RE.lastIndex = 0;
  const hasDiagnosisOrMedicalDetail = DIAGNOSIS_TERMS_RE.test(text);
  DIAGNOSIS_TERMS_RE.lastIndex = 0;

  INDIVIDUAL_STAFF_RE.lastIndex = 0;
  LABELED_PERSON_RE.lastIndex = 0;
  const hasIndividualPersonDetail =
    INDIVIDUAL_STAFF_RE.test(text) || LABELED_PERSON_RE.test(text);
  INDIVIDUAL_STAFF_RE.lastIndex = 0;
  LABELED_PERSON_RE.lastIndex = 0;

  const warnings = [];
  if (categories.length > 0) {
    warnings.push('Remove personal phone numbers, emails, Aadhaar/PAN/UDID numbers, or credentials.');
  }
  if (hasDiagnosisOrMedicalDetail) {
    warnings.push('No diagnosis or medical details are required — describe only the practical access barrier.');
  }
  if (hasIndividualPersonDetail) {
    warnings.push('Do not include individual staff names or visitor names; refer only to the public counter or office desk.');
  }

  return {
    hasSensitivePii: categories.length > 0,
    hasDiagnosisOrMedicalDetail,
    hasIndividualPersonDetail,
    categories,
    warnings,
  };
}

/**
 * Redacts PII, medical diagnosis terms, and individual staff or visitor names
 * so exported messages and public facility feedback never expose private details.
 *
 * @param {unknown} input
 * @param {{ redactDiagnosis?: boolean, redactPeople?: boolean }} [options]
 * @returns {string}
 */
export function redactPrivateAndStaffDetails(
  input,
  { redactDiagnosis = true, redactPeople = true } = {},
) {
  let out = sanitizePlainText(input, { max: 2000, multiline: true });
  if (!out) return '';

  for (const rule of PII_PATTERNS) {
    rule.regex.lastIndex = 0;
    out = out.replace(rule.regex, rule.replacement);
    rule.regex.lastIndex = 0;
  }

  if (redactDiagnosis) {
    DIAGNOSIS_TERMS_RE.lastIndex = 0;
    out = out.replace(DIAGNOSIS_TERMS_RE, '[OMITTED-MEDICAL-DETAIL]');
    DIAGNOSIS_TERMS_RE.lastIndex = 0;
  }

  if (redactPeople) {
    LABELED_PERSON_RE.lastIndex = 0;
    out = out.replace(LABELED_PERSON_RE, (full) => {
      const prefix = full.split(/[:=-]/)[0];
      return `${prefix}: [REDACTED-PERSON]`;
    });
    LABELED_PERSON_RE.lastIndex = 0;

    INDIVIDUAL_STAFF_RE.lastIndex = 0;
    out = out.replace(INDIVIDUAL_STAFF_RE, '[OFFICE DESK / COUNTER]');
    INDIVIDUAL_STAFF_RE.lastIndex = 0;
  }

  return out;
}
