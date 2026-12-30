/**
 * @file privacy.js
 * @description Official-URL allowlist validation, PII/credential detection & redaction,
 * reference masking, non-diagnosis & unsafe-handling caution checks, public-vs-private
 * isolation, and CWE-1236 CSV formula neutralization for Issue #8095.
 * Reuses repository-shared dataMinimization.js and safeContent.js helpers.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

/**
 * Verified official hosts referenced in this feature.
 * Note: `sansad.in` and `nlm.udyamimitra.in` are carried over from repository-documented
 * livestock data files (#2505 / #2565) pending maintainer allowlist confirmation.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  // Central animal husbandry, disaster management & emergency portals
  'dahd.gov.in',
  'www.dahd.gov.in',
  'awbi.gov.in',
  'www.awbi.gov.in',
  'ndmindia.mha.gov.in',
  'www.ndmindia.mha.gov.in',
  'ndma.gov.in',
  'www.ndma.gov.in',
  'sachet.ndma.gov.in',
  'ndrf.gov.in',
  'www.ndrf.gov.in',
  '112.gov.in',
  'www.112.gov.in',
  'farmech.dac.gov.in',
  'nlm.udyamimitra.in',
  'sansad.in',
  'www.sansad.in',
  // Official disclosures, documentation, grievance & legal aid
  'www.pib.gov.in',
  'pib.gov.in',
  'static.pib.gov.in',
  'newsonair.gov.in',
  'www.newsonair.gov.in',
  'www.india.gov.in',
  'india.gov.in',
  'digilocker.gov.in',
  'www.digilocker.gov.in',
  'pfms.nic.in',
  'pfms.gov.in',
  'pgportal.gov.in',
  'www.pgportal.gov.in',
  'nalsa.gov.in',
  'www.nalsa.gov.in',
  'pmfby.gov.in',
  'www.pmfby.gov.in',
  // Verified State / UT AHD, SDMA & District portals
  'development.delhi.gov.in',
  'ddma.delhi.gov.in',
  'ahd.kerala.gov.in',
  'sdma.kerala.gov.in',
  'surguja.gov.in',
  'sdma.cg.gov.in',
  'chandigarh.gov.in',
  'fard.odisha.gov.in',
  'www.osdma.org',
  'osdma.org',
  'asdma.assam.gov.in',
  'rahat.up.nic.in',
  'bsdma.bihar.gov.in',
  'msdma.maharashtra.gov.in',
  'www.gsdma.org',
  'gsdma.org',
  'usdma.uk.gov.in',
  'hpsdma.nic.in',
  'apsdma.ap.gov.in',
  'tnlda.tn.gov.in',
  'styandptg.py.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const DOMAIN_SENSITIVE_PATTERNS = Object.freeze([
  {
    id: 'otp_secret',
    label: 'OTP / PIN / password / token',
    regex: /\b(otp|pin|passcode|password|mpin|cvv|secret|bearer)\s*[:=-]?\s*[a-zA-Z0-9._~+@#*-]{3,32}\b/gi,
    replacement: '$1 [REDACTED]',
  },
  {
    id: 'upi',
    label: 'UPI ID',
    regex: /\b[a-zA-Z0-9._-]{2,64}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|kotak|sbi|icici)\b/gi,
    replacement: '[REDACTED-UPI]',
  },
  {
    id: 'ifsc',
    label: 'IFSC code',
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED-IFSC]',
  },
  {
    id: 'vid_or_aadhaar',
    label: 'Aadhaar / VID-like number (12 or 16 digits)',
    regex: /\b(?:\d{4}[\s-]){3}\d{4}\b|\b\d{16}\b|\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED-ID-NUMBER]',
  },
  {
    id: 'labeled_claim_id',
    label: 'Claim / policy / ration / FIR / land / account ID',
    regex:
      /\b(pmfby|ration|claim|policy|fir|case|khata|khasra|survey|sanction|ack|acknowledgement|account|acct|a\/c|kcc|passbook)\s*(?:no\.?|number|id|#)?\s*[:=-]\s*[a-zA-Z0-9/-]{4,28}\b/gi,
    replacement: '$1 [REDACTED-REF]',
  },
  {
    id: 'phone',
    label: 'Phone number',
    regex: /(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/g,
    replacement: '[REDACTED-PHONE]',
  },
  {
    id: 'bank_account',
    label: 'Bank / account number (9–18 digits)',
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED-NUMBER]',
  },
  {
    id: 'pan',
    label: 'PAN',
    regex: /\b[A-Z]{5}\d{4}[A-Z]\b/gi,
    replacement: '[REDACTED-PAN]',
  },
  {
    id: 'voter_id',
    label: 'Voter ID (EPIC)',
    regex: /\b[A-Z]{3}\d{7}\b/gi,
    replacement: '[REDACTED-EPIC]',
  },
  {
    id: 'email',
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi,
    replacement: '[REDACTED-EMAIL]',
  },
  {
    id: 'gps_coords',
    label: 'Exact GPS coordinates',
    regex: /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/g,
    replacement: '[REDACTED-GPS]',
  },
  {
    id: 'labeled_name',
    label: 'Labeled personal name',
    regex: /\b(name|owner|farmer|beneficiary|contact|s\/o|d\/o|w\/o)\s*[:=-]\s*[A-Za-z][A-Za-z .]{2,40}/gi,
    replacement: '$1 [REDACTED-NAME]',
  },
]);

const MEDICAL_DIAGNOSIS_PATTERN =
  /\b(diagnos(?:e|is|ed)|dose|dosage|mg\/kg|ml\s+injection|inject|antibiotic|ivermectin|oxytetracycline|paracetamol|prescrib(?:e|ed)|cure|treat\s+with|home\s+remedy|foot\s+and\s+mouth\s+confirmed|bird\s+flu\s+confirmed|anthrax\s+confirmed|outbreak\s+confirmed|confirmed\s+epidemic)\b/i;

const UNSAFE_HANDLING_PATTERN =
  /\b(swim\s+through|wade\s+into\s+flood|enter\s+burning|go\s+into\s+fire|drag\s+the\s+carcass|bare[\s-]?hand|pick\s+up\s+dead\s+bird|tie\s+tightly|tranquiliz|sedate\s+yourself|restrain\s+panicked|forcibly\s+pull|slaughter|bury\s+yourself)\b/i;

const ALLEGATION_PATTERN =
  /\b(corrupt|bribe|fraud|scam|guilty|negligent|criminal|illegal)\b/i;

/**
 * Validates that a non-null URL is credential-free HTTPS on an allowlisted official domain.
 * @param {string | null | undefined} rawUrl
 * @returns {{ valid: boolean, normalizedUrl: string, hostname: string, reason: string }}
 */
export function validateOfficialUrl(rawUrl) {
  if (rawUrl === null || rawUrl === undefined || rawUrl === '') {
    return { valid: false, normalizedUrl: '', hostname: '', reason: 'No URL provided.' };
  }
  const safe = safeHttpUrl(rawUrl);
  if (!safe) {
    return {
      valid: false,
      normalizedUrl: '',
      hostname: '',
      reason: 'Rejected: URL must be valid http/https without embedded credentials or control characters.',
    };
  }
  let parsed;
  try {
    parsed = new URL(safe);
  } catch {
    return { valid: false, normalizedUrl: '', hostname: '', reason: 'Malformed URL.' };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      normalizedUrl: '',
      hostname: parsed.hostname.toLowerCase(),
      reason: 'Rejected: Only HTTPS official URLs are allowed.',
    };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOST_SET.has(hostname)) {
    return {
      valid: false,
      normalizedUrl: '',
      hostname,
      reason: `Rejected: Hostname "${hostname}" is not on the verified official allowlist.`,
    };
  }
  return {
    valid: true,
    normalizedUrl: safe,
    hostname,
    reason: 'Verified allowlisted official HTTPS host.',
  };
}

/**
 * Returns the sanitized HTTPS URL only if it passes the official host allowlist, otherwise ''.
 * @param {string | null | undefined} rawUrl
 * @returns {string}
 */
export function safeOfficialHref(rawUrl) {
  const result = validateOfficialUrl(rawUrl);
  return result.valid ? result.normalizedUrl : '';
}

/**
 * Strips query strings and fragments before displaying or copying external URLs in packets.
 * @param {string | null | undefined} rawUrl
 * @returns {string}
 */
export function cleanUrlForPacket(rawUrl) {
  const valid = safeOfficialHref(rawUrl);
  if (!valid) return '';
  return stripUrlForSharing(valid);
}

/**
 * Detects and redacts personal identifiers, financial details, secrets, GPS coordinates,
 * and HTML/control markup from free text.
 * @param {unknown} rawText
 * @param {{ maxLength?: number }} [options]
 * @returns {{ text: string, detectedCategories: string[], redactionCount: number, wasRedacted: boolean }}
 */
export function redactSensitiveText(rawText, { maxLength = 600 } = {}) {
  const baseSanitized = sanitizePlainText(String(rawText ?? ''), { max: maxLength, multiline: true });
  if (!baseSanitized) {
    return { text: '', detectedCategories: [], redactionCount: 0, wasRedacted: false };
  }

  let text = baseSanitized;
  const detected = new Set();
  let redactionCount = 0;

  for (const entry of DOMAIN_SENSITIVE_PATTERNS) {
    entry.regex.lastIndex = 0;
    const matches = text.match(entry.regex);
    if (matches && matches.length > 0) {
      detected.add(entry.label);
      redactionCount += matches.length;
      text = text.replace(entry.regex, entry.replacement);
    }
    entry.regex.lastIndex = 0;
  }

  const externalMinimized = minimizeForExternal(text);
  if (externalMinimized !== text) {
    detected.add('Shared privacy minimization pattern');
    redactionCount += 1;
    text = externalMinimized;
  }

  return {
    text,
    detectedCategories: [...detected],
    redactionCount,
    wasRedacted: redactionCount > 0,
  };
}

/**
 * Masks an optional tracking / acknowledgement reference to at most its last 4 alphanumeric characters.
 * @param {unknown} rawRef
 * @returns {string}
 */
export function maskReferenceTail(rawRef) {
  const cleaned = sanitizePlainText(String(rawRef ?? ''), { max: 64, multiline: false })
    .replace(/[^A-Za-z0-9]/g, '');
  if (!cleaned) return 'REF-NONE';
  if (cleaned.length <= 4) return '****';
  return `****${cleaned.slice(-4)}`;
}

/**
 * Checks user-entered report/note text for medical diagnosis claims, drug/dosage language,
 * unsafe animal-handling instructions, outbreak rumors, or unverified allegations.
 * @param {unknown} rawText
 * @returns {{ flagged: boolean, reasons: string[], guidance: string }}
 */
export function checkSafetyAndNonDiagnosis(rawText) {
  const text = sanitizePlainText(String(rawText ?? ''), { max: 1200, multiline: true });
  const reasons = [];

  if (MEDICAL_DIAGNOSIS_PATTERN.test(text)) {
    reasons.push('Possible veterinary diagnosis, medication/dosage, or unverified outbreak claim');
  }
  if (UNSAFE_HANDLING_PATTERN.test(text)) {
    reasons.push('Possible unsafe animal-handling, carcass-contact, or hazard-entry instruction');
  }
  if (ALLEGATION_PATTERN.test(text)) {
    reasons.push('Unverified allegation phrasing');
  }

  if (reasons.length === 0) {
    return { flagged: false, reasons: [], guidance: '' };
  }

  return {
    flagged: true,
    reasons,
    guidance:
      'Keep public report drafts strictly to observable service or access facts (area, date, disruption). Do NOT include diagnoses, medicine dosages, outbreak confirmations, or unsafe handling advice — contact a qualified veterinary officer, 1962 (where active), or 112 directly.',
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before writing CSV cells.
 * @param {unknown} rawValue
 * @returns {string}
 */
export function escapeCsvCell(rawValue) {
  const text = sanitizePlainText(String(rawValue ?? ''), { max: 1000, multiline: false });
  const trimmedStart = text.replace(/^\s+/, '');
  const needsPrefix =
    trimmedStart.startsWith('=') ||
    trimmedStart.startsWith('+') ||
    trimmedStart.startsWith('-') ||
    trimmedStart.startsWith('@') ||
    text.startsWith('\t') ||
    text.startsWith('\r');
  const safe = needsPrefix ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
}

/**
 * Strictly validates that a record is safe to include in a public catalog export.
 * Rejects user-submitted drafts, private notes, sensitive patterns, or unallowlisted URLs.
 * @param {object} record
 * @returns {{ allowed: boolean, reason: string }}
 */
export function canExportAsPublicOfficialRecord(record) {
  if (!record || typeof record !== 'object') {
    return { allowed: false, reason: 'Invalid record.' };
  }
  if (record.isPublicView !== true) {
    return { allowed: false, reason: 'Record is not marked public.' };
  }
  if (record.isUserSubmitted === true || record.layer === 'community_report' || record.layer === 'private_draft') {
    return { allowed: false, reason: 'User-submitted and private drafts cannot enter official exports.' };
  }
  if (record.layer === 'broadcaster_report') {
    return { allowed: false, reason: 'Broadcaster reports are segregated from official department exports.' };
  }
  if (record.officialUrl !== null && record.officialUrl !== undefined) {
    const check = validateOfficialUrl(record.officialUrl);
    if (!check.valid) {
      return { allowed: false, reason: check.reason };
    }
  }
  const combined = [record.title, record.summary, record.authority, record.coverageNote].join(' ');
  const scan = redactSensitiveText(combined, { maxLength: 3000 });
  if (scan.wasRedacted) {
    return { allowed: false, reason: `Contains sensitive pattern: ${scan.detectedCategories.join(', ')}` };
  }
  return { allowed: true, reason: 'Safe official public reference.' };
}
