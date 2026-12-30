/**
 * @file privacy.js
 * @description Official-host allowlist, domain verifier, PII/unredacted-ID detection & redaction,
 * reference masking, CWE-1236 CSV formula neutralization, and public/private isolation
 * for Issue #8131. Reuses shared helpers from src/utils/dataMinimization.js and safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  // Central digital recovery, identity, civil, education, transport & pension portals
  'digilocker.gov.in',
  'www.digilocker.gov.in',
  'umang.gov.in',
  'www.umang.gov.in',
  'crsorgi.gov.in',
  'dc.crsorgi.gov.in',
  'nad.gov.in',
  'www.nad.gov.in',
  'abc.gov.in',
  'www.abc.gov.in',
  'cbse.gov.in',
  'www.cbse.gov.in',
  'cbseit.in',
  'myaadhaar.uidai.gov.in',
  'uidai.gov.in',
  'www.uidai.gov.in',
  'voters.eci.gov.in',
  'www.incometax.gov.in',
  'incometax.gov.in',
  'www.onlineservices.nsdl.com',
  'www.pan.utiitsl.com',
  'www.passportindia.gov.in',
  'passportindia.gov.in',
  'parivahan.gov.in',
  'www.parivahan.gov.in',
  'jeevanpramaan.gov.in',
  'www.jeevanpramaan.gov.in',
  'pensionersportal.gov.in',
  'www.pensionersportal.gov.in',
  'pgportal.gov.in',
  'www.pgportal.gov.in',
  'epfindia.gov.in',
  'www.epfindia.gov.in',
  'nsap.nic.in',
  'eshram.gov.in',
  'www.eshram.gov.in',
  'dolr.gov.in',
  'www.dolr.gov.in',
  'dilrmp.gov.in',
  'www.dilrmp.gov.in',
  'csc.gov.in',
  'www.csc.gov.in',
  'www.india.gov.in',
  'india.gov.in',
  // Police reporting, emergency, legal aid & scam reporting
  'digitalpolicecitizenservices.gov.in',
  'www.digitalpolicecitizenservices.gov.in',
  'lostfound.delhipolice.gov.in',
  'nalsa.gov.in',
  'www.nalsa.gov.in',
  'tele-law.in',
  'www.tele-law.in',
  'cybercrime.gov.in',
  'www.cybercrime.gov.in',
  'sancharsaathi.gov.in',
  'www.sancharsaathi.gov.in',
  '112.gov.in',
  'www.112.gov.in',
  'sachet.ndma.gov.in',
  'ndmindia.mha.gov.in',
  // Verified State / UT land, civil & disaster portals
  'entebhoomi.kerala.gov.in',
  'sdma.kerala.gov.in',
  'bhulekh.odisha.gov.in',
  'osdma.org',
  'www.osdma.org',
  'revenue.odisha.gov.in',
  'bhulekh.mahabhumi.gov.in',
  'msdma.maharashtra.gov.in',
  'eservices.tn.gov.in',
  'crstn.org',
  'www.crstn.org',
  'tnsmart.tn.gov.in',
  'upbhulekh.gov.in',
  'rahat.up.nic.in',
  'ilrms.assam.gov.in',
  'asdma.assam.gov.in',
  'biharbhumi.bihar.gov.in',
  'bsdma.bihar.gov.in',
  'anyror.gujarat.gov.in',
  'gsdma.org',
  'www.gsdma.org',
  'apnakhata.rajasthan.gov.in',
  'dmrelief.rajasthan.gov.in',
  'banglarbhumi.gov.in',
  'wbdmd.gov.in',
  'landrecords.karnataka.gov.in',
  'rtc.karnataka.gov.in',
  'ksndmc.org',
  'www.ksndmc.org',
  'meebhoomi.ap.gov.in',
  'apsdma.ap.gov.in',
  'bhubharati.telangana.gov.in',
  'webgis2.mpbhulekh.gov.in',
  'dlrc.delhi.gov.in',
  'ddma.delhi.gov.in',
  'usdma.uk.gov.in',
  'hpsdma.nic.in',
  'revenue.punjab.gov.in',
  'sdma.cg.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const EXTRA_SENSITIVE_PATTERNS = Object.freeze([
  {
    id: 'otp_secret',
    label: 'OTP / PIN / password / token',
    regex: /\b(otp|pin|passcode|password|mpin|cvv|secret|bearer)\s*[:=-]?\s*[a-zA-Z0-9._~+@#*-]{3,32}\b/gi,
    replacement: '$1 [REDACTED]',
  },
  {
    id: 'upi',
    label: 'UPI ID',
    regex: /\b[a-zA-Z0-9._-]{2,64}@(okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|kotak|sbi|icici)\b/gi,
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
    id: 'labeled_record_id',
    label: 'Document / PPO / FIR / survey / account ID',
    regex:
      /\b(ppo|uan|pf|pan|epic|voter|passport|dl|rc|aadhaar|vid|ration|fir|ncr|khata|khasra|patta|survey|deed|roll|enrol|enrollment|marksheet|ack|acknowledgement|case|account|acct|a\/c)\s*(?:(?:no\.?|number|id|#)\s*[:=-]?|[:=-])\s*(?=[a-zA-Z0-9/-]*\d)[a-zA-Z0-9/-]{4,28}\b/gi,
    replacement: '$1 [REDACTED-REF]',
  },
  {
    id: 'bank_account',
    label: 'Long numeric ID / bank account (9-18 digits)',
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED-ACCOUNT]',
  },
  {
    id: 'labeled_name',
    label: 'Personal name label',
    regex: /\b(name|applicant|owner|pensioner|student|father|mother|spouse|s\/o|d\/o|w\/o)\s*[:=-]\s*[A-Za-z][A-Za-z .'-]{1,48}/gi,
    replacement: '$1: [REDACTED-NAME]',
  },
]);

/**
 * Validates that a URL is credential-free HTTPS and points to an allowlisted official host.
 * Returns normalized HTTPS URL or empty string when invalid/untrusted.
 * @param {unknown} value
 * @returns {string}
 */
export function validateOfficialUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return '';
    const hostname = parsed.hostname.toLowerCase();
    if (!ALLOWED_HOST_SET.has(hostname)) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

/**
 * Evaluates a user-pasted URL for the scam-prevention Official Domain Verifier.
 * Never fetches the URL; performs purely local structural and allowlist inspection.
 * @param {unknown} rawUrl
 * @returns {{ status: 'verified_official' | 'suspicious_spoof' | 'insecure_http' | 'unlisted' | 'invalid', hostname: string, reason: string, normalizedUrl: string }}
 */
export function checkOfficialDomain(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return {
      status: 'invalid',
      hostname: '',
      reason: 'Paste a full URL starting with https:// to inspect its hostname.',
      normalizedUrl: '',
    };
  }
  const trimmed = rawUrl.trim();
  const safe = safeHttpUrl(trimmed);
  if (!safe) {
    return {
      status: 'invalid',
      hostname: '',
      reason: 'Invalid or unsafe URL format (non-HTTP/HTTPS scheme, control characters, or embedded credentials rejected).',
      normalizedUrl: '',
    };
  }
  let parsed;
  try {
    parsed = new URL(safe);
  } catch {
    return {
      status: 'invalid',
      hostname: '',
      reason: 'Could not parse URL.',
      normalizedUrl: '',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (parsed.protocol !== 'https:') {
    return {
      status: 'insecure_http',
      hostname,
      reason: 'Uses insecure http:// instead of https://. Never enter OTPs, ID numbers, or payments on HTTP pages.',
      normalizedUrl: '',
    };
  }

  if (ALLOWED_HOST_SET.has(hostname)) {
    return {
      status: 'verified_official',
      hostname,
      reason:
        'Hostname matches this navigator’s curated allowlist. Still confirm the browser address bar shows no extra characters and verify links via india.gov.in if unsure.',
      normalizedUrl: stripUrlForSharing(parsed.href),
    };
  }

  // Flag deceptive lookalikes where an official hostname or ".gov.in" / ".nic.in" appears inside an untrusted host.
  const spoofHint =
    hostname.includes('.gov.in.') ||
    hostname.includes('.nic.in.') ||
    hostname.includes('digilocker') ||
    hostname.includes('uidai') ||
    hostname.includes('aadhaar') ||
    hostname.includes('parivahan') ||
    hostname.includes('bhulekh') ||
    hostname.includes('epfo') ||
    hostname.includes('crsorgi') ||
    hostname.includes('passportindia') ||
    hostname.includes('cybercrime');

  if (spoofHint) {
    return {
      status: 'suspicious_spoof',
      hostname,
      reason:
        'Possible lookalike or spoofed domain! Real Indian government portals end in .gov.in or .nic.in (with rare notified exceptions) — do NOT upload IDs, enter OTPs, or pay fees here.',
      normalizedUrl: '',
    };
  }

  return {
    status: 'unlisted',
    hostname,
    reason:
      'Not in this navigator’s curated official-domain allowlist. Do not assume safety: verify the URL directly from india.gov.in or the issuing department’s printed office notice before sharing documents or paying.',
    normalizedUrl: '',
  };
}

/**
 * Detects likely sensitive / unredacted identity data in free text.
 * @param {unknown} text
 * @returns {string[]} Human-readable labels of detected sensitive categories.
 */
export function detectSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) return [];
  const findings = new Set();

  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(text)) {
    findings.add('Email address');
  }
  if (/(?<![\d])(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}(?![\d])/.test(text)) {
    findings.add('Mobile / phone number');
  }
  if (/\b[A-Z]{5}[0-9]{4}[A-Z]\b/i.test(text)) {
    findings.add('PAN number');
  }
  if (/\b[A-Z]{3}[0-9]{7}\b/i.test(text)) {
    findings.add('Voter ID (EPIC)-like code');
  }
  if (/\b[A-PR-WY][0-9]{7}\b/i.test(text)) {
    findings.add('Passport-like number');
  }
  if (/-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/.test(text)) {
    findings.add('GPS coordinates');
  }

  for (const rule of EXTRA_SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    if (rule.regex.test(text)) {
      findings.add(rule.label);
    }
    rule.regex.lastIndex = 0;
  }

  return [...findings];
}

/**
 * Strips HTML/control chars, redacts secrets and PII, and returns the sanitized string + findings.
 * @param {unknown} rawText
 * @param {number} [maxLength]
 * @returns {{ text: string, redactions: string[], wasRedacted: boolean }}
 */
export function redactFreeText(rawText, maxLength = 1200) {
  const plain = sanitizePlainText(rawText, { max: maxLength, multiline: true });
  if (!plain) {
    return { text: '', redactions: [], wasRedacted: false };
  }
  const findings = detectSensitiveData(plain);
  let out = plain;
  for (const rule of EXTRA_SENSITIVE_PATTERNS) {
    rule.regex.lastIndex = 0;
    out = out.replace(rule.regex, rule.replacement);
    rule.regex.lastIndex = 0;
  }
  out = minimizeForExternal(out);
  const wasRedacted = out !== plain || findings.length > 0;
  return {
    text: out,
    redactions: findings,
    wasRedacted,
  };
}

/**
 * Masks an optional tracking reference to only its last 4 alphanumeric characters.
 * @param {unknown} rawRef
 * @returns {string}
 */
export function maskReferenceHint(rawRef) {
  const cleaned = sanitizePlainText(rawRef, { max: 40, multiline: false }).replace(
    /[^A-Za-z0-9]/g,
    ''
  );
  if (!cleaned) return '';
  if (cleaned.length <= 4) return '****';
  return `****${cleaned.slice(-4)}`;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats one RFC 4180 CSV cell.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeCsvCell(value) {
  let str = value === null || value === undefined ? '' : String(value);
  str = sanitizePlainText(str, { max: 2000, multiline: false });
  if (/^\s*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Enforces strict public/private isolation for exported source catalog records.
 * Rejects non-public objects, untrusted URLs, and strings containing sensitive IDs.
 * @param {object} record
 * @returns {object | null}
 */
export function toPublicSourceRecord(record) {
  if (!record || typeof record !== 'object' || record.isPublicView !== true) {
    return null;
  }
  if (record.userSubmitted === true || record.privateNotes || record.referenceHint) {
    return null;
  }
  const safeUrl = record.sourceUrl ? validateOfficialUrl(record.sourceUrl) : '';
  if (record.sourceUrl && !safeUrl) {
    return null;
  }
  const fields = {
    id: sanitizePlainText(record.id, { max: 80, multiline: false }),
    title: sanitizePlainText(record.title, { max: 200, multiline: false }),
    issuingAuthority: sanitizePlainText(record.issuingAuthority, { max: 200, multiline: false }),
    sourceType: sanitizePlainText(record.sourceType, { max: 60, multiline: false }),
    domainIds: Array.isArray(record.domainIds) ? record.domainIds.join('|') : '',
    stateScope: Array.isArray(record.stateCodes) ? record.stateCodes.join('|') : 'ALL',
    sourceUrl: safeUrl ? stripUrlForSharing(safeUrl) : '',
    publicationDate: record.publicationDate || '',
    effectiveDate: record.effectiveDate || '',
    lastVerifiedDate: record.lastVerifiedDate || '',
    verificationStatus: sanitizePlainText(record.verificationStatus, { max: 40, multiline: false }),
    ruleOrNoticeVersion: sanitizePlainText(record.ruleOrNoticeVersion, { max: 160, multiline: false }),
  };

  for (const val of Object.values(fields)) {
    if (typeof val === 'string' && detectSensitiveData(val).length > 0) {
      return null;
    }
  }
  return fields;
}
