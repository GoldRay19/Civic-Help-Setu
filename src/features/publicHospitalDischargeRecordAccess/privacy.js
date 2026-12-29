/**
 * @file privacy.js
 * @description Privacy-first safeguards, official URL verification, prohibited clinical/upload
 * payload detection, local reference validation, default redaction, and safe CSV export
 * helpers for the Public Hospital Patient Discharge Summary, Referral and Record Access Guide (#6441).
 */

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_RE = /(?:\+91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g;
const ABHA_RE = /\b\d{2}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const AADHAAR_SPACED_RE = /\b\d{4}[\s-]\d{4}[\s-]\d{4}\b/g;
const PAN_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const MEDICAL_ID_RE =
  /\b(?:uhid|mrn|ipd|opd|cr\s*no\.?|reg(?:istration)?\s*no\.?|bed\s*no\.?|ward\s*file)\s*[:=#-]?\s*[A-Z0-9/-]{3,22}\b/gi;
const LONG_NUMBER_RE = /\b\d{9,18}\b/g;
const SECRET_RE =
  /\b(?:otp|passcode|password|pin|auth_?token|abha_?password|portal_?password|bearer)\b\s*[:=]\s*\S+/gi;

const LABELED_PERSON_RE =
  /\b(patient(?:\s+name)?|applicant(?:\s+name)?|requester(?:\s+name)?|guardian(?:\s+name)?|parent(?:\s+name)?|attendant(?:\s+name)?|deceased(?:\s+name)?|legal\s+heir(?:\s+name)?|next\s+of\s+kin|father(?:'s)?\s+name|mother(?:'s)?\s+name|spouse(?:'s)?\s+name|doctor(?:\s+name)?)\s*[:=-]\s*([^\n,;]+)/gi;

const RELATION_CUE_RE =
  /\b(s\/o|d\/o|w\/o|c\/o|son\s+of|daughter\s+of|wife\s+of|husband\s+of|mother\s+of|father\s+of|guardian\s+of)\s+([A-Za-z][A-Za-z.\s]{1,40}?)(?=\s*(?:[,.;\n]|$))/gi;

const HONORIFIC_NAME_RE =
  /\b(Shri|Smt\.?|Late|Mr\.?|Mrs\.?|Ms\.?|Dr\.?|Master|Baby)\s+([A-Z][a-zA-Z.'-]*(?:\s+[A-Z][a-zA-Z.'-]*){0,3})/g;

const CLINICAL_CONTENT_RE =
  /\b(?:diagnosed?\s+with\b|diagnosis\s*[:=-]|bp\s*[:=]?\s*\d{2,3}\/\d{2,3}|spo2\s*[:=]?\s*\d{2,3}%?|hba1c\b|hb\s*[:=]?\s*\d+(?:\.\d+)?|biopsy\s+(?:positive|negative|malignant)\b|histopathology\b|carcinoma\b|hiv\s*(?:positive|negative|reactive)\b|tuberculosis\b|tb\s+positive\b|prescription\s*[:=-]|prescribed\s+\w+|insulin\s+\d+\s*(?:u|units)\b|metformin\b|paracetamol\b|\d+(?:\.\d+)?\s*(?:mg\/dl|mmol\/l|iu\/l)\b|tab\.\s*[a-z]+|inj\.\s*[a-z]+)/gi;

const ALLOWLISTED_STATUTORY_HEALTH_HOSTS = new Set([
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

export const FORBIDDEN_PAYLOAD_KEYS = new Set([
  'filedata',
  'filebase64',
  'medicalfile',
  'medicalfiles',
  'uploadedfile',
  'uploadedrecord',
  'documentblob',
  'dischargesummarytext',
  'labreporttext',
  'labvalues',
  'clinicalnotes',
  'clinicalrecord',
  'diagnosis',
  'medications',
  'prescriptiontext',
  'password',
  'portalpassword',
  'abhapassword',
  'otp',
  'pin',
  'authtoken',
  'credentials',
  'aadhaar',
  'aadhaarnumber',
]);

const PII_RULES = [
  {
    key: 'secret',
    label: 'credential / OTP / password',
    regex: SECRET_RE,
    replacement: '[REDACTED-CREDENTIAL]',
  },
  {
    key: 'email',
    label: 'email address',
    regex: EMAIL_RE,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    key: 'phone',
    label: 'phone number',
    regex: PHONE_RE,
    replacement: '[REDACTED-PHONE]',
  },
  {
    key: 'abha',
    label: '14-digit ABHA-like ID',
    regex: ABHA_RE,
    replacement: '[REDACTED-HEALTH-ID]',
  },
  {
    key: 'aadhaar',
    label: '12-digit Aadhaar-like ID',
    regex: AADHAAR_SPACED_RE,
    replacement: '[REDACTED-ID]',
  },
  {
    key: 'pan',
    label: 'PAN-like identifier',
    regex: PAN_RE,
    replacement: '[REDACTED-PAN]',
  },
  {
    key: 'medical_id',
    label: 'hospital UHID / MRN / IPD / OPD number',
    regex: MEDICAL_ID_RE,
    replacement: '[REDACTED-RECORD-ID]',
  },
  {
    key: 'long_number',
    label: 'long numeric identifier',
    regex: LONG_NUMBER_RE,
    replacement: '[REDACTED-NUMBER]',
  },
];

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function testAndReset(regex, text) {
  regex.lastIndex = 0;
  const matched = regex.test(text);
  regex.lastIndex = 0;
  return matched;
}

/**
 * Validates that an official source URL uses HTTPS, contains no embedded credentials
 * or control characters, and resolves to a .gov.in / .nic.in domain or an allowlisted
 * public statutory/autonomous health institution host.
 */
export function isVerifiedOfficialUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f-\u009f]/.test(url)) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    return /(^|\.)(gov|nic)\.in$/.test(host) || ALLOWLISTED_STATUTORY_HEALTH_HOSTS.has(host);
  } catch {
    return false;
  }
}

/**
 * Rejects file-upload payloads, base64 clinical records, credential fields,
 * and raw clinical-record keys anywhere inside an object payload.
 */
export function detectProhibitedPayloads(input) {
  const violations = [];
  const visit = (node, path) => {
    if (node === null || node === undefined) return;
    if (typeof node === 'string') {
      if (testAndReset(SECRET_RE, node)) {
        violations.push(`Credential or OTP pattern detected at ${path}.`);
      }
      if (/^data:(?:application|image|text\/html)\//i.test(node.trim())) {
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
        const normalizedKey = key.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (
          FORBIDDEN_PAYLOAD_KEYS.has(normalizedKey) &&
          val !== undefined &&
          val !== null &&
          String(val).trim() !== ''
        ) {
          violations.push(
            `Prohibited field "${key}" is not collected by this non-clinical guide.`,
          );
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
 * Inspects user-entered text (reference alias or local note) for personal identifiers,
 * credentials, names/family details, and clinical information.
 */
export function inspectReferencePrivacy(text) {
  const raw = String(text ?? '');
  if (!raw.trim()) {
    return {
      allowedToStoreRaw: true,
      hasSensitiveIdentifiers: false,
      hasCredentials: false,
      hasClinicalContent: false,
      hasNamesOrFamilyDetails: false,
      categories: [],
      warnings: [],
    };
  }

  const categories = [];
  const warnings = [];

  for (const rule of PII_RULES) {
    if (testAndReset(rule.regex, raw)) {
      categories.push(rule.key);
      warnings.push(`Detected ${rule.label}; it will be masked in local saves and exports.`);
    }
  }

  const hasCredentials = categories.includes('secret');
  const hasClinicalContent = testAndReset(CLINICAL_CONTENT_RE, raw);
  if (hasClinicalContent) {
    categories.push('clinical_content');
    warnings.push(
      'Detected possible clinical details (diagnosis, lab values, or medicines). Do not enter clinical records here.',
    );
  }

  const hasNamesOrFamilyDetails = [
    LABELED_PERSON_RE,
    RELATION_CUE_RE,
    HONORIFIC_NAME_RE,
  ].some((re) => testAndReset(re, raw));
  if (hasNamesOrFamilyDetails) {
    categories.push('person_or_family_name');
    warnings.push(
      'Detected possible person or family name; use a generic label (e.g. "Parent request") instead.',
    );
  }

  const hasFileData = /^data:(?:application|image|text\/html)\//i.test(raw.trim());
  if (hasFileData) {
    categories.push('embedded_file');
    warnings.push('File uploads and base64 document payloads are blocked.');
  }

  return {
    allowedToStoreRaw:
      !hasCredentials && !hasClinicalContent && !hasFileData && categories.length === 0,
    hasSensitiveIdentifiers: categories.some(
      (cat) => !['clinical_content', 'person_or_family_name'].includes(cat),
    ),
    hasCredentials,
    hasClinicalContent,
    hasNamesOrFamilyDetails,
    hasFileData,
    categories,
    warnings,
  };
}

/**
 * Validates a short user-entered local reminder label (never a real UHID/Aadhaar/IPD).
 */
export function validateReferenceAlias(alias) {
  const trimmed = String(alias ?? '').trim();
  if (!trimmed) {
    return { valid: true, normalized: '', warnings: [], errors: [] };
  }
  const errors = [];
  if (trimmed.length > 48) {
    errors.push('Local reminder label must be 48 characters or fewer.');
  }
  const privacy = inspectReferencePrivacy(trimmed);
  if (privacy.hasCredentials || privacy.hasFileData) {
    errors.push('Do not enter passwords, OTPs, tokens, or file data in a reminder label.');
  }
  if (privacy.hasClinicalContent) {
    errors.push('Do not enter diagnoses, test results, or prescriptions in a reminder label.');
  }
  const normalized = privacy.allowedToStoreRaw
    ? trimmed
    : redactText(trimmed, { redactNamesAndIdentifiers: true, redactClinical: true });
  return {
    valid: errors.length === 0,
    normalized,
    warnings: privacy.warnings,
    errors,
    privacy,
  };
}

/**
 * Redacts personal identifiers, credentials, names/family details, and clinical cues.
 */
export function redactText(
  input,
  { redactNamesAndIdentifiers = true, redactClinical = true, knownNames = [] } = {},
) {
  let out = String(input ?? '').trim();
  if (!out) return '';

  if (/^data:(?:application|image|text\/html)\//i.test(out)) {
    return '[BLOCKED-FILE-DATA]';
  }

  for (const rule of PII_RULES) {
    if (!redactNamesAndIdentifiers && rule.key !== 'secret') continue;
    rule.regex.lastIndex = 0;
    out = out.replace(rule.regex, rule.replacement);
    rule.regex.lastIndex = 0;
  }

  if (redactClinical) {
    CLINICAL_CONTENT_RE.lastIndex = 0;
    out = out.replace(CLINICAL_CONTENT_RE, '[REDACTED-CLINICAL-NOTE]');
    CLINICAL_CONTENT_RE.lastIndex = 0;
  }

  if (redactNamesAndIdentifiers) {
    for (const name of knownNames) {
      const cleaned = String(name ?? '').trim();
      if (cleaned.length >= 2) {
        const re = new RegExp(`\\b${escapeRegex(cleaned)}\\b`, 'gi');
        out = out.replace(re, '[REDACTED-NAME]');
      }
    }

    LABELED_PERSON_RE.lastIndex = 0;
    out = out.replace(LABELED_PERSON_RE, (_, label) => `${label}: [REDACTED-NAME]`);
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
 * Returns a privacy-safe draft object for local browser storage.
 * Raw sensitive IDs, credentials, and clinical details are always scrubbed before persistence.
 */
export function redactDraftForStorage(draft = {}) {
  return {
    ...draft,
    referenceAlias: redactText(draft.referenceAlias || '', {
      redactNamesAndIdentifiers: true,
      redactClinical: true,
    }).slice(0, 48),
    facilityLabel: redactText(draft.facilityLabel || '', {
      redactNamesAndIdentifiers: true,
      redactClinical: true,
    }).slice(0, 120),
    localNote: redactText(draft.localNote || '', {
      redactNamesAndIdentifiers: true,
      redactClinical: true,
    }).slice(0, 500),
    correctionFieldNote: redactText(draft.correctionFieldNote || '', {
      redactNamesAndIdentifiers: true,
      redactClinical: true,
    }).slice(0, 200),
    containsClinicalRecords: false,
    submittedToGovernment: false,
    verifiedOfficial: false,
  };
}

/**
 * Produces a redacted export summary object that clearly separates local drafts from
 * official records and never leaks credentials or clinical information.
 */
export function redactSummaryForExport(packet = {}, { redactIdentifiers = true } = {}) {
  const opts = { redactNamesAndIdentifiers: redactIdentifiers, redactClinical: true };
  return {
    ...packet,
    referenceAlias: redactIdentifiers
      ? packet.referenceAlias
        ? '[LOCAL-REF-REDACTED]'
        : ''
      : redactText(packet.referenceAlias || '', opts),
    facilityLabel: redactText(packet.facilityLabel || '', opts),
    localNote: redactText(packet.localNote || '', opts),
    correctionFieldNote: redactText(packet.correctionFieldNote || '', opts),
    redactionApplied: redactIdentifiers,
    containsClinicalRecords: false,
    submittedToGovernment: false,
    verifiedOfficial: false,
  };
}

/**
 * Neutralizes spreadsheet formula injection prefixes for safe CSV downloads.
 */
export function sanitizeCsvCell(value) {
  const text = String(value ?? '').replace(/\r?\n/g, ' ');
  const needsPrefix = /^[\t\r ]*[=+\-@\t\r]/.test(text);
  const safe = needsPrefix ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}
