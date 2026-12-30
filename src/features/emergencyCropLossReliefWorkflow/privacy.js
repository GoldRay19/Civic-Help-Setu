/**
 * @file privacy.js
 * @description Privacy minimization, official URL allowlisting, sensitive data redaction,
 * and CWE-1236 CSV neutralization for Issue #8097.
 * Reuses repository helpers in src/utils/dataMinimization.js and src/utils/safeContent.js.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import { safeHttpUrl, sanitizePlainText } from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  'pmfby.gov.in',
  'www.pmfby.gov.in',
  'agriwelfare.gov.in',
  'www.agriwelfare.gov.in',
  'agristack.gov.in',
  'hrfr.agristack.gov.in',
  'ndmindia.mha.gov.in',
  'ndma.gov.in',
  'sachet.ndma.gov.in',
  '112.gov.in',
  'mausam.imd.gov.in',
  'pmkisan.gov.in',
  'pgportal.gov.in',
  'rtionline.gov.in',
  'bimabharosa.irdai.gov.in',
  'irdai.gov.in',
  'nalsa.gov.in',
  'csc.gov.in',
  'digilocker.gov.in',
  'pfms.nic.in',
  'pib.gov.in',
  'www.india.gov.in',
  'rnr.maharashtra.gov.in',
  'krishi.maharashtra.gov.in',
  'mahadbt.maharashtra.gov.in',
  'bhulekh.mahabhumi.gov.in',
  'msdma.maharashtra.gov.in',
  'rahat.up.nic.in',
  'dbtagriculture.bihar.gov.in',
  'biharbhumi.bihar.gov.in',
  'bsdma.bihar.gov.in',
  'dmrelief.rajasthan.gov.in',
  'sso.rajasthan.gov.in',
  'ikhedut.gujarat.gov.in',
  'www.gsdma.org',
  'agri.odisha.gov.in',
  'krushak.odisha.gov.in',
  'revenue.odisha.gov.in',
  'www.osdma.org',
  'www.samrakshane.karnataka.gov.in',
  'ksndmc.org',
  'mfmb.haryana.gov.in',
  'bsb.wb.gov.in',
  'banglarbhumi.gov.in',
  'wbdmd.gov.in',
  'www.jrfry.jharkhand.gov.in',
  'www.jharkhand.gov.in',
  'tnhorticulture.tn.gov.in',
  'www.tn.gov.in',
  'eservices.tn.gov.in',
  'tnsmart.tn.gov.in',
  'asdma.assam.gov.in',
  'sdma.kerala.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const BLOCKED_SHORTENERS = new Set([
  'bit.ly',
  'tinyurl.com',
  't.co',
  'goo.gl',
  'ow.ly',
  'is.gd',
  'rb.gy',
  'shorturl.at',
]);

const IPV4_RE = /^\d{1,3}(?:\.\d{1,3}){3}$/;

const DOMAIN_SENSITIVE_PATTERNS = Object.freeze([
  {
    key: 'otp_or_secret',
    pattern: /\b(?:otp|pin|password|passcode|token|secret)\s*[:=]\s*[^\s,;]{2,}/gi,
    replacement: '[REDACTED_SECRET]',
  },
  {
    key: 'upi_id',
    pattern:
      /\b[a-z0-9._-]{2,}@(?:upi|ybl|ibl|axl|okaxis|okicici|oksbi|okhdfcbank|paytm|apl)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    key: 'vid_16',
    pattern: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    key: 'labeled_agri_ref',
    pattern:
      /\b(?:pmfby|policy|claim|application|ncip|kcc|khata|khasra|gata|survey|vk|ration|fir|acct|account(?:\s+no\.?)?|loan(?:\s+id|\s+no\.?)?)\s*(?:no\.?|id|number|#)?\s*[:=#-]\s*[A-Z0-9/-]{4,28}\b/gi,
    replacement: '[REDACTED_REF]',
  },
  {
    key: 'ifsc_standalone',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/gi,
    replacement: '[REDACTED_IFSC]',
  },
  {
    key: 'bank_digits',
    pattern: /\b\d{9,18}\b/g,
    replacement: '[REDACTED_ACCOUNT]',
  },
  {
    key: 'precise_gps',
    pattern: /[-+]?\d{1,2}\.\d{3,}\s*[,/]\s*[-+]?\d{1,3}\.\d{3,}/g,
    replacement: '[REDACTED_LOCATION]',
  },
  {
    key: 'labeled_person_name',
    pattern:
      /\b(?:farmer|applicant|claimant|surveyor|owner|complainant|beneficiary|name)\s*[:=-]\s*[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/gi,
    replacement: '[REDACTED_NAME]',
  },
]);

export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, reason: 'missing_url', host: null, url: null };
  }
  const checked = safeHttpUrl(rawUrl);
  if (!checked) {
    return { valid: false, reason: 'unsafe_or_invalid_url', host: null, url: null };
  }
  let parsed;
  try {
    parsed = new URL(checked);
  } catch {
    return { valid: false, reason: 'parse_error', host: null, url: null };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'https_required', host: parsed.hostname.toLowerCase(), url: null };
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || IPV4_RE.test(host) || host.includes(':')) {
    return { valid: false, reason: 'disallowed_host', host, url: null };
  }
  if (BLOCKED_SHORTENERS.has(host)) {
    return { valid: false, reason: 'shortener_blocked', host, url: null };
  }
  if (!ALLOWED_HOST_SET.has(host)) {
    return { valid: false, reason: 'host_not_allowlisted', host, url: null };
  }
  return { valid: true, reason: null, host, url: parsed.href };
}

export function sanitizeShareableUrl(rawUrl) {
  const checked = validateOfficialUrl(rawUrl);
  if (!checked.valid) return '';
  return stripUrlForSharing(checked.url);
}

export function redactSensitiveText(input, maxLength = 800) {
  const cleaned = sanitizePlainText(input, { max: maxLength, multiline: true });
  if (!cleaned) {
    return { sanitized: '', redactions: [] };
  }
  let out = cleaned;
  const redactions = [];

  for (const rule of DOMAIN_SENSITIVE_PATTERNS) {
    const next = out.replace(rule.pattern, rule.replacement);
    if (next !== out) {
      redactions.push(rule.key);
      out = next;
    }
  }

  const minimized = minimizeForExternal(out);
  if (minimized !== out) {
    redactions.push('shared_minimizer');
    out = minimized;
  }

  return { sanitized: out.slice(0, maxLength), redactions };
}

export function maskReferenceCode(raw) {
  const clean = sanitizePlainText(raw, { max: 40, multiline: false }).replace(/[^A-Za-z0-9]/g, '');
  if (!clean) return '';
  if (clean.length <= 4) return `****${clean.slice(-2)}`;
  return `****${clean.slice(-4).toUpperCase()}`;
}

export function containsSensitiveData(text) {
  if (typeof text !== 'string' || !text.trim()) return false;
  return redactSensitiveText(text, 2000).redactions.length > 0;
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) including after leading whitespace.
 */
export function escapeCsvCell(value) {
  const text = sanitizePlainText(value === null || value === undefined ? '' : String(value), {
    max: 1000,
    multiline: false,
  });
  const formulaPrefix = /^[\s]*[=+\-@\t\r]/;
  const neutralized = formulaPrefix.test(text) ? `'${text}` : text;
  const escaped = neutralized.replace(/"/g, '""');
  return `"${escaped}"`;
}
