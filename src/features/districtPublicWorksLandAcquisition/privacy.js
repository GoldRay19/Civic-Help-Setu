/**
 * @file privacy.js
 * @description Privacy-by-design safeguards for District Public Works Land
 * Acquisition Compensation Record Navigation Workspace (#5619).
 *
 * Reuses Civic Help Setu shared helpers:
 *  - PROHIBITED_PII_PATTERNS (src/constants/stormwaterAccountability.js)
 *  - sanitizePlainText, safeHttpUrl (src/utils/safeContent.js)
 *  - sanitizeErrorMessage (src/services/asyncRetryPolicyService.js)
 *  - inspectOfficialSource (src/services/sourceVerificationService.js)
 *
 * Prevents storing sensitive landholder details (names, Aadhaar, PAN, bank/IFSC/UPI,
 * phone, email, OTP/passwords, exact door/plot addresses, GPS coordinates, or
 * khasra/khata owner names), enforces credential-free HTTPS official URLs,
 * and neutralizes CSV formula injection.
 */

import { PROHIBITED_PII_PATTERNS } from '../../constants/stormwaterAccountability.js';
import { sanitizeErrorMessage } from '../../services/asyncRetryPolicyService.js';
import { inspectOfficialSource } from '../../services/sourceVerificationService.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

const OFFICIAL_GOV_HOST_RE = /\.(?:gov|nic)\.in$/i;
const GPS_COORD_RE = /\b-?\d{1,2}\.\d{4,}\s*,\s*-?\d{1,3}\.\d{4,}\b/g;
const LANDHOLDER_NAME_RE =
  /\b(owner|landholder|khatedar|claimant|heir|applicant|resident|name|tenant|pattadar|seller|buyer)\s*[:=-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2})/gi;
const KHATA_OR_DEED_ID_RE =
  /\b(khasra|khatauni|gat|survey|deed|mutation|bank\s*a\/?c|account)(?:\s*(?:no\.?|number|#))?\s*[:=-]?\s*[A-Z0-9/-]{3,}/gi;

export function sanitizeText(value, max = 400, multiline = false) {
  return sanitizePlainText(value, { max, multiline });
}

export function sanitizePublicError(err, fallback = 'Action could not be completed safely.') {
  return sanitizeErrorMessage(err, fallback);
}

/**
 * Restricts parcel reference aliases to short non-identifying tags (e.g. P-01, LOT-A).
 * Rejects full survey/khasra numbers, phone numbers, or sensitive IDs.
 */
export function sanitizeParcelAlias(value, max = 12) {
  const cleaned = sanitizePlainText(value, { max, multiline: false })
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '');
  if (!cleaned) return '';
  if (containsSensitiveLandholderData(cleaned) || /\d{5,}/.test(cleaned)) {
    return '';
  }
  return cleaned;
}

/**
 * Detects prohibited PII, credentials, GPS coordinates, labeled landholder names,
 * or specific khasra/khatauni/deed/account identifiers.
 */
export function containsSensitiveLandholderData(value) {
  if (typeof value !== 'string' || !value.trim()) return false;
  const text = value.trim();
  if (PROHIBITED_PII_PATTERNS.some((entry) => entry.regex.test(text))) {
    return true;
  }
  const tests = [GPS_COORD_RE, LANDHOLDER_NAME_RE, KHATA_OR_DEED_ID_RE];
  for (const re of tests) {
    re.lastIndex = 0;
    if (re.test(text)) {
      re.lastIndex = 0;
      return true;
    }
  }
  return /\b(?:aadhaar|pan\s*(?:no|card)|otp|password|biometric|fingerprint|bearer\s+token)\b/i.test(
    text,
  );
}

/**
 * Redacts sensitive landholder details before local persistence or export.
 */
export function redactLandholderText(input, max = 600) {
  const raw = typeof input === 'string' ? input : '';
  const redactions = [];
  let text = sanitizePlainText(raw, { max: Math.max(max * 2, 1200), multiline: false });

  for (const entry of PROHIBITED_PII_PATTERNS) {
    const flags = entry.regex.flags.includes('g') ? entry.regex.flags : `${entry.regex.flags}g`;
    const globalRe = new RegExp(entry.regex.source, flags);
    text = text.replace(globalRe, () => {
      redactions.push(entry.id);
      return `[REDACTED-${entry.id.toUpperCase()}]`;
    });
  }

  GPS_COORD_RE.lastIndex = 0;
  text = text.replace(GPS_COORD_RE, () => {
    redactions.push('gps');
    return '[REDACTED-GPS]';
  });

  LANDHOLDER_NAME_RE.lastIndex = 0;
  text = text.replace(LANDHOLDER_NAME_RE, (_match, label) => {
    redactions.push('landholder_name');
    return `${label}: [REDACTED-NAME]`;
  });

  KHATA_OR_DEED_ID_RE.lastIndex = 0;
  text = text.replace(KHATA_OR_DEED_ID_RE, (_match, label) => {
    redactions.push('land_record_identifier');
    return `${label}: [REDACTED-RECORD-ID]`;
  });

  return {
    sanitized: sanitizePlainText(text, { max, multiline: false }),
    redactions: [...new Set(redactions)],
  };
}

/**
 * Validates strictly credential-free HTTPS URLs.
 * When `officialOnly` is true, enforces `.gov.in` or `.nic.in` domain (or optional allowlist).
 */
export function getSafeOfficialHttpsUrl(value, { officialOnly = true, allowedHosts = [] } = {}) {
  const safe = safeHttpUrl(value);
  if (!safe || !safe.startsWith('https://')) return '';
  if (!officialOnly) return safe;

  const inspected = inspectOfficialSource({ url: safe });
  if (!inspected.isValid) return '';

  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    const isGovHost = OFFICIAL_GOV_HOST_RE.test(host);
    if (!isGovHost) return '';
    if (Array.isArray(allowedHosts) && allowedHosts.length > 0) {
      const matchesAllowlist = allowedHosts.some((allowed) => {
        const normalized = String(allowed || '').toLowerCase();
        return host === normalized || host.endsWith(`.${normalized}`);
      });
      return matchesAllowlist ? safe : '';
    }
    return safe;
  } catch {
    return '';
  }
}

/**
 * Canonicalizes a source URL for deduplication (strips URL fragment `#page=...`
 * while preserving scheme, host, path, and query string).
 */
export function canonicalizeSourceUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return '';
  try {
    const url = new URL(safe);
    url.hash = '';
    return url.href;
  } catch {
    return '';
  }
}

/**
 * Neutralizes CSV spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const neutralized = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

/**
 * Audits an export bundle text/JSON payload for residual sensitive patterns.
 * Verified official `.gov.in`/`.nic.in` `sourceUrl` fields are validated as
 * credential-free official HTTPS URLs instead of digit-scanned so official
 * repository query IDs (for example, India Code act timestamps) do not cause
 * false-positive account/card alerts.
 */
export function auditPayloadForSensitiveData(input, { allowedOfficialUrls = [] } = {}) {
  const findings = [];
  const collectText = (value, out) => {
    if (typeof value === 'string') {
      out.push(value);
      return;
    }
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      value.forEach((item) => collectText(item, out));
      return;
    }
    for (const [key, val] of Object.entries(value)) {
      if (
        (key === 'sourceUrl' && typeof val === 'string' && getSafeOfficialHttpsUrl(val, { officialOnly: true })) ||
        ((key === 'checksum' || key === 'bundleChecksum' || key === 'eventDigest' || key === 'prevDigest') &&
          typeof val === 'string' &&
          /^fnv1a-[0-9a-f]{8}$/.test(val))
      ) {
        continue;
      }
      collectText(val, out);
    }
  };

  let sample;
  if (typeof input === 'string') {
    sample = input.replace(/\bfnv1a-[0-9a-f]{8}\b/g, '[CHECKSUM]');
    for (const rawUrl of allowedOfficialUrls) {
      const safe = getSafeOfficialHttpsUrl(rawUrl, { officialOnly: true });
      if (safe) {
        sample = sample.split(safe).join('[OFFICIAL-SOURCE-URL]');
      }
    }
  } else {
    const parts = [];
    collectText(input, parts);
    sample = parts.join('\n');
  }

  for (const entry of PROHIBITED_PII_PATTERNS) {
    if (entry.regex.test(sample)) {
      findings.push(entry.id);
    }
  }
  GPS_COORD_RE.lastIndex = 0;
  if (GPS_COORD_RE.test(sample)) findings.push('gps');
  LANDHOLDER_NAME_RE.lastIndex = 0;
  if (LANDHOLDER_NAME_RE.test(sample)) findings.push('landholder_name');
  KHATA_OR_DEED_ID_RE.lastIndex = 0;
  if (KHATA_OR_DEED_ID_RE.test(sample)) findings.push('land_record_identifier');
  return {
    clean: findings.length === 0,
    findings: [...new Set(findings)],
  };
}
