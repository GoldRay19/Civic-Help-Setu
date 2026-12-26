/**
 * @file privacy.js
 * @description Privacy safeguards and default redaction of names, family details,
 * and sensitive personal identifiers for exported cremation/burial fee audit summaries (#5494).
 */

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_RE = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const UPI_RE = /\b[a-z0-9._-]{2,}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|ibl|axl|paytm|upi)\b/gi;
const BANK_RE = /\b\d{9,18}\b/g;
const SECRET_RE = /\b(?:otp|passcode|password|pin|auth_?token)\b\s*[:=]\s*\S+/gi;

const LABELED_NAME_FIELD_RE =
  /\b(deceased(?:\s+person)?(?:\s+name)?|applicant(?:\s+name)?|informant(?:\s+name)?|claimant(?:\s+name)?|next\s+of\s+kin|family\s+(?:member|contact|detail|details|name)|father(?:'s)?\s+name|mother(?:'s)?\s+name|spouse(?:'s)?\s+name|husband(?:'s)?\s+name|wife(?:'s)?\s+name|relative(?:'s)?\s+name)\s*[:=-]\s*([^\n,;]+)/gi;

const RELATION_CUE_RE =
  /\b(s\/o|d\/o|w\/o|c\/o|son\s+of|daughter\s+of|wife\s+of|husband\s+of|mother\s+of|father\s+of)\s+([A-Za-z][A-Za-z.\s]{1,40}?)(?=\s*(?:[,.;\n]|$))/gi;

const HONORIFIC_NAME_RE =
  /\b(Shri|Smt\.?|Late|Mr\.?|Mrs\.?|Ms\.?|Dr\.?)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,3})/g;

const PII_RULES = [
  { key: 'email', label: 'email address', regex: EMAIL_RE, replacement: '[REDACTED-EMAIL]' },
  { key: 'phone', label: 'phone number', regex: PHONE_RE, replacement: '[REDACTED-PHONE]' },
  { key: 'aadhaar', label: '12-digit ID', regex: AADHAAR_SPACED_RE, replacement: '[REDACTED-ID]' },
  { key: 'pan', label: 'PAN', regex: PAN_RE, replacement: '[REDACTED-PAN]' },
  { key: 'upi', label: 'UPI handle', regex: UPI_RE, replacement: '[REDACTED-UPI]' },
  { key: 'bank', label: 'account number', regex: BANK_RE, replacement: '[REDACTED-ACCOUNT]' },
  { key: 'secret', label: 'credential / OTP', regex: SECRET_RE, replacement: '[REDACTED-SECRET]' },
];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function isSafeHttpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Inspects free-text fields for personal identifiers or family details without mutating input.
 */
export function inspectPrivacyRisks(text) {
  const raw = String(text ?? '');
  if (!raw.trim()) {
    return { hasSensitiveIdentifiers: false, hasNamesOrFamilyDetails: false, categories: [] };
  }
  const categories = [];
  for (const rule of PII_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(raw)) categories.push(rule.key);
    rule.regex.lastIndex = 0;
  }

  let hasNamesOrFamilyDetails = false;
  for (const re of [LABELED_NAME_FIELD_RE, RELATION_CUE_RE, HONORIFIC_NAME_RE]) {
    re.lastIndex = 0;
    if (re.test(raw)) {
      hasNamesOrFamilyDetails = true;
      break;
    }
    re.lastIndex = 0;
  }

  return {
    hasSensitiveIdentifiers: categories.length > 0,
    hasNamesOrFamilyDetails,
    categories,
  };
}

/**
 * Redacts personal identifiers and (by default) names and family details in text.
 */
export function redactTextForExport(
  input,
  { redactNamesAndFamily = true, knownNames = [] } = {},
) {
  let out = String(input ?? '').trim();
  if (!out) return '';

  for (const rule of PII_RULES) {
    rule.regex.lastIndex = 0;
    out = out.replace(rule.regex, rule.replacement);
    rule.regex.lastIndex = 0;
  }

  if (redactNamesAndFamily) {
    for (const candidate of knownNames) {
      const cleaned = String(candidate ?? '').trim();
      if (cleaned.length >= 2) {
        const tokenRe = new RegExp(`\\b${escapeRegex(cleaned)}\\b`, 'gi');
        out = out.replace(tokenRe, '[REDACTED-NAME]');
      }
    }

    LABELED_NAME_FIELD_RE.lastIndex = 0;
    out = out.replace(
      LABELED_NAME_FIELD_RE,
      (_, label) => `${label}: [REDACTED-FAMILY-DETAIL]`,
    );
    LABELED_NAME_FIELD_RE.lastIndex = 0;

    RELATION_CUE_RE.lastIndex = 0;
    out = out.replace(RELATION_CUE_RE, (_, cue) => `${cue} [REDACTED-FAMILY-DETAIL]`);
    RELATION_CUE_RE.lastIndex = 0;

    HONORIFIC_NAME_RE.lastIndex = 0;
    out = out.replace(HONORIFIC_NAME_RE, '[REDACTED-NAME]');
    HONORIFIC_NAME_RE.lastIndex = 0;
  }

  return out;
}

/**
 * Produces a privacy-safe copy of an audit case for export/printing.
 * Names and family details are redacted by default (redactNamesAndFamily: true).
 */
export function redactCaseForExport(auditCase = {}, options = {}) {
  const redactNamesAndFamily = options.redactNamesAndFamily !== false;
  const knownNames = [
    auditCase.applicantName,
    auditCase.deceasedName,
    auditCase.familyContactName,
    auditCase.relationshipNote,
  ].filter((v) => typeof v === 'string' && v.trim().length >= 2);

  const textOpts = { redactNamesAndFamily, knownNames };

  const redactedResponses = Array.isArray(auditCase.complaintResponses)
    ? auditCase.complaintResponses.map((resp) => ({
        ...resp,
        officerOrDesk: redactNamesAndFamily
          ? redactTextForExport(resp.officerOrDesk || '', textOpts) || '[REDACTED-STAFF-NAME]'
          : resp.officerOrDesk || '',
        summaryNote: redactTextForExport(resp.summaryNote || '', textOpts),
      }))
    : [];

  return {
    caseId: auditCase.caseId || 'DRAFT',
    authorityId: auditCase.authorityId || '',
    facilityId: auditCase.facilityId || '',
    facilityClass: auditCase.facilityClass || '',
    serviceDate: auditCase.serviceDate || '',
    receiptPresent: auditCase.receiptPresent !== false,
    receiptReference: auditCase.receiptPresent === false
      ? 'Missing / No receipt issued'
      : redactTextForExport(auditCase.receiptReference || '', textOpts),
    disputedChargeCategory: auditCase.disputedChargeCategory || '',
    applicantName: redactNamesAndFamily
      ? '[REDACTED-NAME]'
      : redactTextForExport(auditCase.applicantName || '', { redactNamesAndFamily: false }),
    deceasedName: redactNamesAndFamily
      ? '[REDACTED-NAME]'
      : redactTextForExport(auditCase.deceasedName || '', { redactNamesAndFamily: false }),
    familyDetailSummary: redactNamesAndFamily
      ? '[REDACTED-FAMILY-DETAIL]'
      : redactTextForExport(auditCase.familyDetailSummary || '', { redactNamesAndFamily: false }),
    notes: redactTextForExport(auditCase.notes || '', textOpts),
    complaintResponses: redactedResponses,
    redactionApplied: redactNamesAndFamily,
  };
}
