/**
 * @file privacy.js
 * @description Domain-specific PII/secret detection, redaction, official-host allowlisting,
 * public-view projection, and CSV formula-injection neutralization for Issue #6909.
 * Reuses repository helpers `dataMinimization.js` and `safeContent.js`.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

/**
 * Strictly allowlisted official government/regulator hostnames.
 * Only credential-free HTTPS URLs matching an exact entry here may be rendered or accepted.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'pgportal.gov.in',
  'darpg.gov.in',
  'rtionline.gov.in',
  'cvc.gov.in',
  'cms.rbi.org.in',
  'consumerhelpline.gov.in',
  'nalsa.gov.in',
  'www.india.gov.in',
  'grievances.maharashtra.gov.in',
  'aaplesarkar.mahaonline.gov.in',
  'lokshikayat.bihar.gov.in',
  'sakala.kar.nic.in',
  'jansunwai.up.nic.in',
  'sampark.rajasthan.gov.in',
  'pgms.delhi.gov.in',
  'cmhelpline.mp.gov.in',
  'cmhelpline.tn.gov.in',
  'bsk.wb.gov.in',
  'connect.punjab.gov.in',
  'janasunani.odisha.gov.in',
  'swagat.gujarat.gov.in',
  'meekosam.ap.gov.in',
  'prajavani.cgg.gov.in',
  'cmo.kerala.gov.in',
  'sewasetu.assam.gov.in',
  'cmhelpline.uk.gov.in',
  'cmsankalp.hp.gov.in',
  'cgstate.gov.in',
  'sarkaraapkedwar.jharkhand.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const EXTRA_SENSITIVE_RULES = Object.freeze([
  {
    type: 'credential',
    pattern: /\b(?:otp|pin|passcode|mpin|cvv)\s*[:=#-]?\s*[A-Za-z0-9]{4,10}\b/gi,
    replacement: '[REDACTED_CREDENTIAL]',
    warning: 'OTP, PIN, or passcode-like pattern detected and redacted.',
  },
  {
    type: 'upi',
    pattern: /\b[A-Za-z0-9._-]{2,64}@(?:upi|ybl|ibl|axl|okaxis|okhdfcbank|okicici|oksbi|paytm|apl)\b/gi,
    replacement: '[REDACTED_UPI]',
    warning: 'UPI handle detected and redacted.',
  },
  {
    type: 'ifsc',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
    warning: 'IFSC code detected and redacted.',
  },
  {
    type: 'vid_16',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_VID]',
    warning: '16-digit VID/card-like number detected and redacted.',
  },
  {
    type: 'labeled_grievance_ref',
    pattern: /\b(?:dpg|darpg|cpgrams|pgportal|rti|fir|gd|crn|case|docket|ticket|complaint|grievance|appeal|ack(?:nowledgement)?|arn|ref(?:erence)?|policy|claim|ration|khata|khasra|account|acc|a\/c|mrn|abha)\s*(?:no|num|number|id|#)?\s*[:=-]\s*[A-Za-z0-9/-]{4,32}\b/gi,
    replacement: '[REDACTED_CASE_REF]',
    warning: 'Labeled grievance, RTI, FIR, or account reference ID detected and redacted.',
  },
  {
    type: 'cpgrams_code',
    pattern: /\b[A-Z]{4,6}\/[PE]\/\d{4}\/\d{4,8}\b/gi,
    replacement: '[REDACTED_CASE_REF]',
    warning: 'Portal registration number pattern (e.g. ministry code/year/id) detected and redacted.',
  },
  {
    type: 'bank_account_digits',
    pattern: /(?<!\d)(?:\d{9,18})(?!\d)/g,
    replacement: '[REDACTED_NUMBER]',
    warning: 'Long numeric ID or bank account-like number detected and redacted.',
  },
  {
    type: 'labeled_name',
    pattern: /\b(?:name|applicant|complainant|petitioner|citizen|father|mother|spouse|s\/o|d\/o|w\/o)\s*[:=-]\s*[A-Za-z][A-Za-z.' ]{1,48}(?=[,\n;.]|$)/gi,
    replacement: '[REDACTED_NAME]',
    warning: 'Labeled personal name detected and redacted.',
  },
]);

const BASE_REDACTION_MARKERS = Object.freeze([
  ['[REDACTED_EMAIL]', 'email', 'Email address detected and redacted.'],
  ['[REDACTED_PHONE]', 'phone', 'Phone number detected and redacted.'],
  ['[REDACTED_AADHAAR]', 'aadhaar', 'Aadhaar-like 12-digit number detected and redacted.'],
  ['[REDACTED_PAN]', 'pan', 'PAN-like identifier detected and redacted.'],
  ['[REDACTED_ID]', 'id_doc', 'Voter ID or passport-like identifier detected and redacted.'],
  ['[REDACTED_REF]', 'app_ref', 'Application reference ID detected and redacted.'],
  ['[REDACTED_LOCATION]', 'coordinates', 'Exact GPS coordinates detected and redacted.'],
  ['[REDACTED_SECRET]', 'secret', 'Token, password, or secret pattern detected and redacted.'],
]);

/**
 * Strips tags/control characters, applies shared `minimizeForExternal` plus domain-specific
 * grievance/financial redaction, and returns both redacted text and transparent findings.
 */
export function inspectAndRedactText(raw, { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(raw, { max, multiline });
  if (!cleaned) {
    return {
      text: '',
      hadRedactions: false,
      findings: [],
      warnings: [],
    };
  }

  let out = cleaned;
  const findings = [];
  const warningSet = new Set();

  const afterShared = minimizeForExternal(out);
  if (afterShared !== out) {
    out = afterShared;
    for (const [marker, type, warning] of BASE_REDACTION_MARKERS) {
      if (out.includes(marker)) {
        findings.push(type);
        warningSet.add(warning);
      }
    }
  }

  for (const rule of EXTRA_SENSITIVE_RULES) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(out)) {
      rule.pattern.lastIndex = 0;
      out = out.replace(rule.pattern, rule.replacement);
      findings.push(rule.type);
      warningSet.add(rule.warning);
    }
  }

  return {
    text: out,
    hadRedactions: findings.length > 0,
    findings: [...new Set(findings)],
    warnings: [...warningSet],
  };
}

export function redactSensitiveText(raw, options) {
  return inspectAndRedactText(raw, options).text;
}

/**
 * Validates that a URL is credential-free HTTPS on an allowlisted official hostname.
 * Strips query strings and fragments before returning for safe outbound linking.
 */
export function validateOfficialUrl(raw, { allowEmpty = false } = {}) {
  if (raw === null || raw === undefined || String(raw).trim() === '') {
    return allowEmpty
      ? { valid: true, url: '', reason: '' }
      : { valid: false, url: '', reason: 'Official URL is missing or unconfirmed.' };
  }

  const safe = safeHttpUrl(String(raw));
  if (!safe) {
    return {
      valid: false,
      url: '',
      reason: 'URL was rejected (must be credential-free HTTPS without control characters).',
    };
  }

  let parsed;
  try {
    parsed = new URL(safe);
  } catch {
    return { valid: false, url: '', reason: 'URL could not be parsed.' };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      url: '',
      reason: 'Only HTTPS official government or regulator URLs are allowed.',
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOST_SET.has(hostname)) {
    return {
      valid: false,
      url: '',
      reason: `Hostname "${hostname}" is not in the verified official source allowlist.`,
    };
  }

  return {
    valid: true,
    url: stripUrlForSharing(parsed.href),
    reason: '',
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats a CSV cell safely.
 */
export function neutralizeCsvCell(value) {
  let text = sanitizePlainText(value, { max: 1000, multiline: false });
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  const escaped = text.replaceAll('"', '""');
  return `"${escaped}"`;
}

/**
 * Explicit allowlist projection for public catalog exports.
 * Never emits user inputs, notes, reference IDs, or private fields.
 */
export function toPublicSourceRecord(source = {}) {
  const checkedUrl = source.sourceUrl
    ? validateOfficialUrl(source.sourceUrl, { allowEmpty: true })
    : { valid: true, url: '' };
  return {
    id: sanitizePlainText(source.id || '', { max: 80, multiline: false }),
    tier: sanitizePlainText(source.tier || '', { max: 30, multiline: false }),
    geography: sanitizePlainText(source.geography || '', { max: 120, multiline: false }),
    authorityName: sanitizePlainText(source.authorityName || '', { max: 180, multiline: false }),
    issuingAuthority: sanitizePlainText(source.issuingAuthority || '', { max: 180, multiline: false }),
    title: sanitizePlainText(source.title || '', { max: 220, multiline: false }),
    sourceUrl: checkedUrl.valid ? checkedUrl.url : '',
    ruleOrNoticeVersion: sanitizePlainText(source.ruleOrNoticeVersion || '', { max: 160, multiline: false }),
    publicationDate: sanitizePlainText(source.publicationDate || 'Not pinned', { max: 30, multiline: false }),
    lastVerifiedDate: sanitizePlainText(source.lastVerifiedDate || '', { max: 30, multiline: false }),
    verificationStatus: sanitizePlainText(source.verificationStatus || 'unavailable', { max: 40, multiline: false }),
    dayCountBasis: sanitizePlainText(source.dayCountBasis || 'unspecified', { max: 30, multiline: false }),
    deadlineSummary: sanitizePlainText(source.deadlineSummary || '', { max: 260, multiline: false }),
    conflictOrGapNote: sanitizePlainText(source.conflictOrGapNote || '', { max: 400, multiline: false }),
  };
}

const CSV_FIELDS = Object.freeze([
  ['id', (r) => r.id],
  ['tier', (r) => r.tier],
  ['geography', (r) => r.geography],
  ['authorityName', (r) => r.authorityName],
  ['issuingAuthority', (r) => r.issuingAuthority],
  ['title', (r) => r.title],
  ['sourceUrl', (r) => r.sourceUrl],
  ['ruleOrNoticeVersion', (r) => r.ruleOrNoticeVersion],
  ['publicationDate', (r) => r.publicationDate],
  ['lastVerifiedDate', (r) => r.lastVerifiedDate],
  ['verificationStatus', (r) => r.verificationStatus],
  ['dayCountBasis', (r) => r.dayCountBasis],
  ['deadlineSummary', (r) => r.deadlineSummary],
  ['conflictOrGapNote', (r) => r.conflictOrGapNote],
]);

/**
 * Builds a public-safe CSV of official source catalog entries only.
 */
export function buildPublicCatalogCsv(sources = []) {
  const rows = [CSV_FIELDS.map(([name]) => neutralizeCsvCell(name)).join(',')];
  for (const raw of sources) {
    const rec = toPublicSourceRecord(raw);
    rows.push(CSV_FIELDS.map(([, getter]) => neutralizeCsvCell(getter(rec))).join(','));
  }
  return rows.join('\n');
}

/**
 * Wraps private user-generated packets or correction drafts so downstream code
 * always sees `isPublicView: false` and explicit non-submission metadata.
 */
export function buildPrivatePacket(kind, payload = {}) {
  return {
    isPublicView: false,
    transmittedToServer: false,
    officialSubmission: false,
    kind: sanitizePlainText(kind, { max: 60, multiline: false }),
    ...payload,
  };
}
