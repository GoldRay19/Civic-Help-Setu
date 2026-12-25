/**
 * @file privacy.js
 * @description Privacy-first safeguards, credential/file-upload blocking, verified procedure
 * URL validation, and default redaction for exported public hospital medical record
 * copy request summaries (#5473).
 */

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const AADHAAR_SPACED_RE = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const ABHA_RE = /\b\d{2}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const LONG_NUMBER_RE = /\b\d{9,18}\b/g;
const SECRET_RE = /\b(?:otp|passcode|password|pin|auth_?token|abha_?password|portal_?password)\b\s*[:=]\s*\S+/gi;
const MEDICAL_ID_RE = /\b(?:uhid|mrn|ipd|opd|cr\s*no\.?)\s*[:=#-]?\s*[A-Z0-9/-]{4,20}\b/gi;

const LABELED_PERSON_RE =
  /\b(patient(?:\s+name)?|applicant(?:\s+name)?|representative(?:\s+name)?|guardian(?:\s+name)?|parent(?:\s+name)?|deceased(?:\s+name)?|legal\s+heir(?:\s+name)?|next\s+of\s+kin|father(?:'s)?\s+name|mother(?:'s)?\s+name|spouse(?:'s)?\s+name|doctor(?:\s+name)?|officer(?:\s+name)?)\s*[:=-]\s*([^\n,;]+)/gi;

const RELATION_CUE_RE =
  /\b(s\/o|d\/o|w\/o|c\/o|son\s+of|daughter\s+of|wife\s+of|husband\s+of|mother\s+of|father\s+of|guardian\s+of)\s+([A-Za-z][A-Za-z.\s]{1,40}?)(?=\s*(?:[,.;\n]|$))/gi;

const HONORIFIC_NAME_RE =
  /\b(Shri|Smt\.?|Late|Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Master|Baby)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,3})/g;

const VERIFIED_HEALTH_HOSTS = new Set([
  'nmc.org.in',
  'www.nmc.org.in',
  'aiims.edu',
  'www.aiims.edu',
  'pgimer.edu.in',
  'www.pgimer.edu.in',
  'jipmer.edu.in',
  'www.jipmer.edu.in',
  'nimhans.ac.in',
  'www.nimhans.ac.in',
]);

export const FORBIDDEN_UPLOAD_AND_CREDENTIAL_KEYS = new Set([
  'filedata',
  'filebase64',
  'medicalfile',
  'medicalfiles',
  'uploadedfile',
  'uploadedrecord',
  'documentblob',
  'password',
  'portalpassword',
  'abhapassword',
  'otp',
  'pin',
  'authtoken',
  'credentials',
]);

const PII_RULES = [
  { key: 'secret', label: 'credential / OTP / password', regex: SECRET_RE, replacement: '[REDACTED-CREDENTIAL]' },
  { key: 'email', label: 'email address', regex: EMAIL_RE, replacement: '[REDACTED-EMAIL]' },
  { key: 'phone', label: 'phone number', regex: PHONE_RE, replacement: '[REDACTED-PHONE]' },
  { key: 'abha', label: '14-digit ABHA ID', regex: ABHA_RE, replacement: '[REDACTED-HEALTH-ID]' },
  { key: 'aadhaar', label: '12-digit ID', regex: AADHAAR_SPACED_RE, replacement: '[REDACTED-ID]' },
  { key: 'pan', label: 'PAN', regex: PAN_RE, replacement: '[REDACTED-PAN]' },
  { key: 'medical_id', label: 'hospital UHID/MRN/IPD number', regex: MEDICAL_ID_RE, replacement: '[REDACTED-RECORD-ID]' },
  { key: 'long_number', label: 'long numeric identifier', regex: LONG_NUMBER_RE, replacement: '[REDACTED-NUMBER]' },
];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Validates that a procedure URL uses HTTPS, has no embedded credentials or control
 * characters, and points strictly to a verified government (.gov.in / .nic.in) or
 * allowlisted public statutory/teaching health institution domain.
 */
export function isVerifiedProcedureUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f-\u009f]/.test(url)) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return /(^|\.)(gov|nic)\.in$/.test(host) || VERIFIED_HEALTH_HOSTS.has(host);
  } catch {
    return false;
  }
}

/**
 * Checks an object payload recursively for prohibited file-upload blobs or credential fields.
 * The guide never asks users to upload complete medical files or share credentials.
 */
export function detectProhibitedUploadOrCredentials(input) {
  const violations = [];
  const visit = (node, path) => {
    if (node === null || node === undefined) return;
    if (typeof node === 'string') {
      SECRET_RE.lastIndex = 0;
      if (SECRET_RE.test(node)) {
        violations.push(`Credential or OTP pattern detected at ${path}.`);
      }
      SECRET_RE.lastIndex = 0;
      if (/^data:(?:application|image)\//i.test(node.trim())) {
        violations.push(`Embedded file/base64 upload payload is not permitted at ${path}.`);
      }
      return;
    }
    if (Array.isArray(node)) {
      node.forEach((item, idx) => visit(item, `${path}[${idx}]`));
      return;
    }
    if (typeof node === 'object') {
      for (const [key, val] of Object.entries(node)) {
        const lower = key.toLowerCase();
        if (
          FORBIDDEN_UPLOAD_AND_CREDENTIAL_KEYS.has(lower) &&
          val !== undefined &&
          val !== null &&
          String(val).trim() !== ''
        ) {
          violations.push(`Prohibited field "${key}" is not accepted by this privacy-first guide.`);
        }
        visit(val, `${path}.${key}`);
      }
    }
  };
  visit(input, 'payload');
  return {
    allowed: violations.length === 0,
    violations,
  };
}

/**
 * Inspects free-text fields for personal identifiers, credentials, or names/family details.
 */
export function inspectPrivacyRisks(text) {
  const raw = String(text ?? '');
  if (!raw.trim()) {
    return {
      hasSensitiveIdentifiers: false,
      hasNamesOrFamilyDetails: false,
      hasCredentials: false,
      categories: [],
    };
  }

  const categories = [];
  for (const rule of PII_RULES) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(raw)) categories.push(rule.key);
    rule.regex.lastIndex = 0;
  }

  let hasNamesOrFamilyDetails = false;
  for (const re of [LABELED_PERSON_RE, RELATION_CUE_RE, HONORIFIC_NAME_RE]) {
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
    hasCredentials: categories.includes('secret'),
    categories,
  };
}

/**
 * Redacts personal identifiers, credentials, and (by default) names/family details in text.
 */
export function redactTextForExport(
  input,
  { redactNamesAndIdentifiers = true, knownNames = [] } = {},
) {
  let out = String(input ?? '').trim();
  if (!out) return '';

  for (const rule of PII_RULES) {
    if (!redactNamesAndIdentifiers && rule.key !== 'secret') continue;
    rule.regex.lastIndex = 0;
    out = out.replace(rule.regex, rule.replacement);
    rule.regex.lastIndex = 0;
  }

  if (redactNamesAndIdentifiers) {
    for (const candidate of knownNames) {
      const cleaned = String(candidate ?? '').trim();
      if (cleaned.length >= 2) {
        const tokenRe = new RegExp(`\\b${escapeRegex(cleaned)}\\b`, 'gi');
        out = out.replace(tokenRe, '[REDACTED-NAME]');
      }
    }

    LABELED_PERSON_RE.lastIndex = 0;
    out = out.replace(
      LABELED_PERSON_RE,
      (_, label) => `${label}: [REDACTED-NAME]`,
    );
    LABELED_PERSON_RE.lastIndex = 0;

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
 * Produces a privacy-safe copy of a medical record request case for export or printing.
 * Names, family details, UHID/MRN, and sensitive identifiers are redacted by default.
 */
export function redactCaseForExport(requestCase = {}, options = {}) {
  const redactNamesAndIdentifiers = options.redactNamesAndIdentifiers !== false;
  const knownNames = [
    requestCase.patientLabel,
    requestCase.requesterLabel,
    requestCase.guardianOrHeirLabel,
  ].filter((v) => typeof v === 'string' && v.trim().length >= 2);

  const textOpts = { redactNamesAndIdentifiers, knownNames };

  const redactedHistory = Array.isArray(requestCase.followUpHistory)
    ? requestCase.followUpHistory.map((entry) => ({
        ...entry,
        officialOrDesk: redactNamesAndIdentifiers
          ? redactTextForExport(entry.officialOrDesk || '', textOpts) || '[REDACTED-DESK]'
          : redactTextForExport(entry.officialOrDesk || '', { redactNamesAndIdentifiers: false }),
        responseSummary: redactTextForExport(entry.responseSummary || '', textOpts),
        missingPagesNote: redactTextForExport(entry.missingPagesNote || '', textOpts),
      }))
    : [];

  return {
    caseId: requestCase.caseId || 'MRG-DRAFT',
    facilityId: requestCase.facilityId || '',
    facilityNameNote: redactTextForExport(requestCase.facilityNameNote || '', textOpts),
    scenarioId: requestCase.scenarioId || '',
    requestDate: requestCase.requestDate || '',
    acknowledgementDate: requestCase.acknowledgementDate || '',
    acknowledgementNumber: redactNamesAndIdentifiers
      ? requestCase.acknowledgementNumber
        ? '[REDACTED-ACK-REF]'
        : ''
      : redactTextForExport(requestCase.acknowledgementNumber || '', {
          redactNamesAndIdentifiers: false,
        }),
    submissionChannel: requestCase.submissionChannel || '',
    facilityResponse: requestCase.facilityResponse || 'draft',
    missingPages: Number(requestCase.missingPages) || 0,
    missingPagesSummary: redactTextForExport(requestCase.missingPagesSummary || '', textOpts),
    patientLabel: redactNamesAndIdentifiers
      ? '[REDACTED-PATIENT]'
      : redactTextForExport(requestCase.patientLabel || '', { redactNamesAndIdentifiers: false }),
    requesterLabel: redactNamesAndIdentifiers
      ? '[REDACTED-REQUESTER]'
      : redactTextForExport(requestCase.requesterLabel || '', { redactNamesAndIdentifiers: false }),
    hospitalRecordRef: redactNamesAndIdentifiers
      ? requestCase.hospitalRecordRef
        ? '[REDACTED-UHID-OR-IPD]'
        : ''
      : redactTextForExport(requestCase.hospitalRecordRef || '', {
          redactNamesAndIdentifiers: false,
        }),
    notes: redactTextForExport(requestCase.notes || '', textOpts),
    transferDetails: requestCase.transferDetails
      ? {
          fromFacility: redactTextForExport(requestCase.transferDetails.fromFacility || '', textOpts),
          toFacility: redactTextForExport(requestCase.transferDetails.toFacility || '', textOpts),
          transferDate: requestCase.transferDetails.transferDate || '',
          transferSummaryReceived: Boolean(requestCase.transferDetails.transferSummaryReceived),
        }
      : null,
    followUpHistory: redactedHistory,
    redactionApplied: redactNamesAndIdentifiers,
  };
}
