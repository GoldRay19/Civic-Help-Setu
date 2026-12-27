/**
 * @file privacy.js
 * @description Privacy and community-safety safeguards for the Forest Rights Claim
 * Community Hearing and Decision Record Preparation Workspace (#6205).
 *
 * Prevents accidental exposure of:
 * - Personal identifiers (Aadhaar, PAN, Voter ID, phone, email, bank/IFSC/UPI)
 * - Claimant name cues (Shri, Smt, S/o, W/o, D/o, Claimant:, Applicant:)
 * - Community-sensitive locations (GPS coordinates, compartment/beat numbers,
 *   khasra/survey numbers, sacred-grove phrases)
 * - Formula injection in CSV exports and unsafe URLs
 */

const ALLOWED_GOV_HOST_SUFFIXES = ['.gov.in', '.nic.in'];

const SENSITIVE_PATTERNS = [
  {
    id: 'aadhaar',
    label: 'Aadhaar-like 12-digit ID',
    regex: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID]',
  },
  {
    id: 'pan',
    label: 'PAN number',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/g,
    replacement: '[REDACTED-PAN]',
  },
  {
    id: 'voter_id',
    label: 'Voter ID-like code',
    regex: /\b[A-Z]{3}\d{7}\b/g,
    replacement: '[REDACTED-VOTER-ID]',
  },
  {
    id: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    id: 'phone',
    label: 'Phone number',
    regex: /(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    id: 'ifsc',
    label: 'Bank IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    id: 'upi',
    label: 'UPI handle',
    regex: /\b[a-zA-Z0-9._-]{2,}@(?:upi|okaxis|okhdfcbank|okicici|oksbi|ybl|paytm|ibl)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    id: 'gps',
    label: 'GPS coordinates',
    regex: /\b-?(?:[0-8]?\d(?:\.\d{3,})|90(?:\.0{3,}))\s*[,°]\s*(?:N|S)?\s*-?(?:1[0-7]\d(?:\.\d{3,})|[0-9]?\d(?:\.\d{3,})|180(?:\.0{3,}))(?:\s*[EW])?\b/gi,
    replacement: '[REDACTED-COORDINATES]',
  },
  {
    id: 'compartment_beat',
    label: 'Forest compartment / beat / survey number',
    regex: /\b(?:compartment|comp\.?|beat|khasra|survey|plot)\s*(?:no\.?|number|#|:)?\s*[A-Z0-9/-]{2,16}\b/gi,
    replacement: '[REDACTED-LOCATION-REF]',
  },
  {
    id: 'sacred_location',
    label: 'Sacred or sensitive site cue',
    regex: /\b(?:sacred\s+grove|devrai|burial\s+site|nesting\s+site|den\s+site)\b/gi,
    replacement: '[REDACTED-SENSITIVE-SITE]',
  },
  {
    id: 'claimant_name_cue',
    label: 'Possible claimant or personal name cue',
    regex: /\b(?:[Cc]laimant|[Aa]pplicant|[Ss]\/[Oo]|[Ww]\/[Oo]|[Dd]\/[Oo]|[Ss]hri|[Ss]mt\.?|[Mm]r\.?|[Mm]rs\.?|[Mm]s\.?)\s*[:.]?\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/g,
    replacement: '[REDACTED-NAME]',
  },
];

/**
 * Detects potential sensitive personal or community-location identifiers in free text.
 * Returns an array of finding descriptors without echoing back the raw sensitive value.
 *
 * @param {string} text
 * @returns {Array<{id: string, label: string, count: number}>}
 */
export function detectSensitiveData(text) {
  if (typeof text !== 'string' || text.length === 0) return [];
  const findings = [];
  for (const pattern of SENSITIVE_PATTERNS) {
    const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      findings.push({
        id: pattern.id,
        label: pattern.label,
        count: matches.length,
      });
    }
  }
  return findings;
}

/**
 * Redacts personal identifiers and community-sensitive location cues from text.
 *
 * @param {string} text
 * @returns {string}
 */
export function redactSensitiveText(text) {
  if (typeof text !== 'string' || text.length === 0) return '';
  let result = text;
  for (const pattern of SENSITIVE_PATTERNS) {
    const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
    result = result.replace(regex, pattern.replacement);
  }
  return result;
}

/**
 * Masks a reference number so only a short prefix and trailing digits remain visible.
 *
 * @param {string} rawRef
 * @returns {string}
 */
export function maskReferenceCode(rawRef) {
  if (typeof rawRef !== 'string') return '';
  const cleaned = rawRef.trim();
  if (!cleaned) return '';
  if (cleaned.length <= 4) return '****';
  const tail = cleaned.slice(-3);
  const prefixMatch = cleaned.match(/^[A-Za-z]{2,4}-?/);
  const prefix = prefixMatch ? prefixMatch[0] : '';
  const maskedBody = '****';
  return `${prefix}${prefix ? '' : ''}${maskedBody}-${tail}`.replace(/--+/g, '-');
}

/**
 * Neutralizes spreadsheet formula injection in CSV cell values.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  const str = String(value ?? '');
  const trimmedStart = str.replace(/^[\t\r\n ]+/, '');
  const formulaRisk = /^[=+\-@\t\r]/.test(str) || /^[=+\-@]/.test(trimmedStart);
  const safe = formulaRisk ? `'${str}` : str;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

/**
 * Validates that an external source URL uses HTTPS on an allowlisted Indian
 * government domain (`.gov.in` or `.nic.in`).
 *
 * @param {string | null | undefined} url
 * @returns {boolean}
 */
export function isSafeOfficialUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_GOV_HOST_SUFFIXES.some(
      (suffix) => host === suffix.slice(1) || host.endsWith(suffix),
    );
  } catch {
    return false;
  }
}

/**
 * Returns a sanitized copy of a claim log record safe for local display or export.
 *
 * @param {object} record
 * @returns {object}
 */
export function sanitizeLogRecordForExport(record) {
  return {
    id: String(record?.id ?? ''),
    pathway: String(record?.pathway ?? ''),
    stage: String(record?.stage ?? ''),
    jurisdiction: String(record?.jurisdiction ?? ''),
    maskedReference: maskReferenceCode(record?.referenceCode ?? ''),
    submissionDate: String(record?.submissionDate ?? ''),
    hearingDate: String(record?.hearingDate ?? ''),
    decisionDate: String(record?.decisionDate ?? ''),
    notes: redactSensitiveText(record?.notes ?? ''),
    privacyStatus: 'REDACTED_LOCAL_ONLY',
  };
}
