/**
 * @file privacy.js
 * @description Official-domain allowlisting, data minimization, PII/secret redaction,
 * sensitive-submission blocking, hazard-prediction & unverified-route guards,
 * safe contact hrefs, and CWE-1236 CSV neutralization for Issue #8032.
 *
 * Reuses repository-shared `src/utils/dataMinimization.js` and `src/utils/safeContent.js`.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  safeMailtoHref,
  safeTelHref,
  sanitizePlainText,
} from '../../utils/safeContent.js';

/**
 * Verified official HTTPS government hosts confirmed inside this repository.
 * Add a domain only after directly verifying HTTPS ownership.
 */
export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  '112.gov.in',
  'www.112.gov.in',
  'ndma.gov.in',
  'www.ndma.gov.in',
  'sachet.ndma.gov.in',
  'bhusanket.gsi.gov.in',
  'ndrf.gov.in',
  'www.ndrf.gov.in',
  'ndmindia.mha.gov.in',
  'www.ndmindia.mha.gov.in',
  'mha.gov.in',
  'www.mha.gov.in',
  'mausam.imd.gov.in',
  'morth.gov.in',
  'www.morth.gov.in',
  'nhai.gov.in',
  'www.nhai.gov.in',
  'bro.gov.in',
  'www.bro.gov.in',
  'pgportal.gov.in',
  'www.pgportal.gov.in',
  'india.gov.in',
  'www.india.gov.in',
  'telemanas.mohfw.gov.in',
  'mohfw.gov.in',
  'www.mohfw.gov.in',
  // Verified State & District portals
  'usdma.uk.gov.in',
  'pwd.uk.gov.in',
  'mispwd.uk.gov.in',
  'chamoli.nic.in',
  'hpsdma.nic.in',
  'hppwd.hp.gov.in',
  'hpmandi.nic.in',
  'sdma.kerala.gov.in',
  'www.pwd.kerala.gov.in',
  'wayanad.gov.in',
  'mangan.nic.in',
  'asdma.assam.gov.in',
  'msdma.maharashtra.gov.in',
  'wbdmd.gov.in',
  'tnsmart.tn.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const EXTRA_SENSITIVE_PATTERNS = Object.freeze([
  {
    label: 'OTP / verification code',
    pattern: /\b(?:otp|one[\s-]?time[\s-]?password|verification\s*code|passcode)\s*[:=#-]?\s*\d{4,8}\b/gi,
    replacement: '[REDACTED_OTP]',
  },
  {
    label: 'Password / PIN',
    pattern: /\b(?:password|passwd|pwd|pin\s*code|login\s*pin|mpin|upi\s*pin|cvv|secret)\s*[:=]\s*[^\s,;]+/gi,
    replacement: '[REDACTED_CREDENTIAL]',
  },
  {
    label: 'Bank account number',
    pattern: /\b(?:a\/c|acct|account(?:\s*no\.?|\s*number)?)\s*[:=#-]?\s*\d{9,18}\b/gi,
    replacement: '[REDACTED_BANK_ACCOUNT]',
  },
  {
    label: 'IFSC code',
    pattern: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    label: 'UPI ID',
    pattern: /\b[A-Za-z0-9._-]{2,64}@(?:okaxis|okhdfcbank|okicici|oksbi|ybl|paytm|upi|ibl|axl|apl|fbl|kotak|sbi|icici)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    label: 'Payment card number',
    pattern: /\b(?:\d{4}[\s-]?){3}\d{4}\b/g,
    replacement: '[REDACTED_CARD]',
  },
  {
    label: 'ABHA health ID',
    pattern: /\b\d{2}[\s-]\d{4}[\s-]\d{4}[\s-]\d{4}\b/g,
    replacement: '[REDACTED_ABHA]',
  },
  {
    label: 'Driving licence number',
    pattern: /\b[A-Z]{2}[-\s]?\d{2}[-\s]?(?:19|20)\d{2}[-\s]?\d{7}\b/g,
    replacement: '[REDACTED_ID]',
  },
  {
    label: 'Vehicle registration number',
    pattern: /\b[A-Z]{2}[-\s]?\d{1,2}[-\s]?[A-Z]{1,3}[-\s]?\d{4}\b/g,
    replacement: '[REDACTED_VEHICLE_REF]',
  },
  {
    label: 'Labeled personal name',
    pattern:
      /\b(?:name|reporter|applicant|contact\s*person|caller|relative|guardian|family\s*of|victim|deceased|missing|trapped|injured)\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{1,40}(?=\s*(?:\[|,|;|\n|\d|$))/gi,
    replacement: '[REDACTED_NAME]',
  },
]);

const REPO_REDACTION_LABELS = Object.freeze([
  { token: '[REDACTED_SECRET]', label: 'Secret / token' },
  { token: '[REDACTED_EMAIL]', label: 'Email address' },
  { token: '[REDACTED_PHONE]', label: 'Phone number' },
  { token: '[REDACTED_AADHAAR]', label: '12-digit ID / Aadhaar-like number' },
  { token: '[REDACTED_PAN]', label: 'PAN-like identifier' },
  { token: '[REDACTED_ID]', label: 'Identity document number' },
  { token: '[REDACTED_REF]', label: 'Personal reference ID' },
  { token: '[REDACTED_LOCATION]', label: 'Precise coordinates' },
]);

const VICTIM_OR_CASUALTY_PATTERNS = Object.freeze([
  /\b(?:victim|deceased|dead\s+body|corpse|missing\s+person|trapped\s+person|injured\s+person|casualty\s+list|survivor\s+list|patient\s+name)\s*[:=-]/i,
  /\b\d+\s*(?:people|persons|residents|passengers|workers|children|victims|bodies|fatalities|casualties)?\s*(?:dead|killed|deceased|missing|trapped|injured|buried)\b/i,
  /\b(?:death\s+toll|casualty\s+count|casualties|fatalities)\s*[:=-]?\s*\d+/i,
  /\bidentified\s+as\s+[A-Z][a-z]+(?:\s+[A-Z][a-z]+){0,2}/,
]);

const HAZARD_PREDICTION_PATTERNS = Object.freeze([
  /\b(?:predicted|forecasted|expected)\s+(?:landslide|slope\s+collapse|rockfall|mudslide|failure)\s+(?:probability|score|risk|chance|in\s+\d+\s*(?:hours?|days?))\b/i,
  /\b\d{1,3}\s*%\s*(?:chance|probability|likelihood)\s+of\s+(?:a\s+)?(?:landslide|collapse|rockfall|mudslide|slope\s+failure)\b/i,
  /\b(?:landslide|slope|hillside)\s+(?:will|is\s+guaranteed\s+to|definitely\s+will)\s+(?:collapse|slide|fail|fall)\b/i,
  /\b(?:ai|ml|algorithm|model)\s+(?:hazard\s+)?(?:prediction|risk\s+score|forecast)\b/i,
  /\bpredict(?:s|ing)?\s+(?:next|another|future)\s+(?:landslide|rockfall|mudslide|closure)\b/i,
]);

const UNVERIFIED_ROUTE_PATTERNS = Object.freeze([
  /\b(?:recommended|suggested|best|safe|safest|fastest)\s+(?:alternate|alternative|detour|bypass|shortcut|route)\s*(?::|is|via|through)\b/i,
  /\btake\s+(?:the\s+)?(?:shortcut|back\s*road|forest\s*track|estate\s*road|village\s*track|bypass|detour)\b/i,
  /\bguaranteed\s+(?:open|safe|clear)\s+(?:road|route|highway|pass)\b/i,
  /\broute\s+via\s+[A-Za-z][A-Za-z\s]{2,30}\s+(?:is\s+open|is\s+safe|works|clear)\b/i,
  /\bdrive\s+through\s+(?:the\s+)?(?:barricade|cordon|closed\s+stretch)\b/i,
]);

/**
 * Returns a normalized credential-free HTTPS URL if its host is on the
 * verified official allowlist, otherwise null.
 */
export function safeOfficialUrl(value) {
  const safe = safeHttpUrl(value);
  if (!safe) return null;
  try {
    const parsed = new URL(safe);
    if (parsed.protocol !== 'https:') return null;
    if (!ALLOWED_HOST_SET.has(parsed.hostname.toLowerCase())) return null;
    return parsed.href;
  } catch {
    return null;
  }
}

export function isSafeOfficialUrl(value) {
  return Boolean(safeOfficialUrl(value));
}

export function isSafeHttpUrl(value) {
  return Boolean(safeHttpUrl(value));
}

export function redactSensitiveText(input, { maxLength = 1200 } = {}) {
  const cleaned = sanitizePlainText(input, { max: maxLength, multiline: true });
  if (!cleaned) {
    return { text: '', redactedKinds: [], hadSensitiveData: false };
  }

  const foundLabels = new Set();
  let next = cleaned;

  for (const rule of EXTRA_SENSITIVE_PATTERNS) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(next)) {
      foundLabels.add(rule.label);
      rule.pattern.lastIndex = 0;
      next = next.replace(rule.pattern, rule.replacement);
    }
  }

  next = minimizeForExternal(next);

  for (const marker of REPO_REDACTION_LABELS) {
    if (next.includes(marker.token)) {
      foundLabels.add(marker.label);
    }
  }

  const redactedKinds = Array.from(foundLabels);
  return {
    text: next,
    redactedKinds,
    hadSensitiveData: redactedKinds.length > 0,
  };
}

export function detectSensitiveData(input) {
  const result = redactSensitiveText(input);
  return {
    safe: !result.hadSensitiveData,
    findings: result.redactedKinds,
  };
}

export function detectVictimOrCasualtyContent(input) {
  const text = sanitizePlainText(input, { max: 2000, multiline: true });
  const matches = VICTIM_OR_CASUALTY_PATTERNS.filter((re) => re.test(text));
  return {
    blocked: matches.length > 0,
    reason:
      matches.length > 0
        ? 'Contains victim-identity or unverified casualty wording that must not be published.'
        : '',
  };
}

export function detectHazardPredictionClaim(input) {
  const text = sanitizePlainText(input, { max: 2000, multiline: true });
  const matches = HAZARD_PREDICTION_PATTERNS.filter((re) => re.test(text));
  return {
    blocked: matches.length > 0,
    reason:
      matches.length > 0
        ? 'Contains hazard-prediction wording. This tracker only consolidates sourced official notices.'
        : '',
  };
}

export function detectUnverifiedRouteClaim(input) {
  const text = sanitizePlainText(input, { max: 2000, multiline: true });
  const matches = UNVERIFIED_ROUTE_PATTERNS.filter((re) => re.test(text));
  return {
    blocked: matches.length > 0,
    reason:
      matches.length > 0
        ? 'Contains unverified route-recommendation wording. Never recommend detours from unverified observations.'
        : '',
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) before CSV quoting.
 */
export function escapeCsvCell(value) {
  const text = String(value ?? '').replace(/\r\n|\r|\n/g, ' ');
  const neutralized = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export function stripShareableUrl(url) {
  const safe = safeHttpUrl(url);
  if (!safe) return '';
  return stripUrlForSharing(safe);
}

export { safeHttpUrl, safeTelHref, safeMailtoHref, sanitizePlainText };
