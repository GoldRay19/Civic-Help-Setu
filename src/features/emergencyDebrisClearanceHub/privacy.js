/**
 * Privacy, sensitive-route protection, and URL safety helpers (#8057).
 *
 * Reuses repository utilities (`src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`) and adds blockage/emergency-access-specific
 * redaction so precise coordinates, private addresses, personal identifiers,
 * reference codes, and sensitive operational routes are never stored or shown.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_SENSITIVE_PATTERNS = [
  // UPI handles or email-like strings
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  // Official / civic ticket, dispatch, badge, or acknowledgement IDs (preserve synthetic CHS-DEB-XXXX local refs)
  [
    /(?<!CHS-)\b(?:DDMA|SDMA|NDRF|SDRF|NHAI|MORTH|PWD|ULB|BMC|MCD|BBMP|DEB|BLK|RPT|TKT|ACK|REF|INC|CAD|FIR|EMP|BADGE|GATE|CONVOY)-[A-Z0-9-]{2,}\b/gi,
    '[REDACTED_REF]',
  ],
  // Ration / health / disability IDs prefixed explicitly
  [/\b(?:UDID|PMJAY|ABHA|RATION)\s*[:#=-]?\s*[A-Z0-9-]{5,}\b/gi, '[REDACTED_ID]'],
  // Lower-precision latitude/longitude pairs (e.g. 21.49, 86.93 or 21.49N 86.93E)
  [
    /(?<![A-Za-z0-9])[-+]?\d{1,2}\.\d{2,}\s*°?\s*[NS]?\s*[,;/ ]\s*[-+]?\d{1,3}\.\d{2,}\s*°?\s*[EW]?(?![A-Za-z0-9])/gi,
    '[REDACTED_COORDINATES]',
  ],
  // DMS coordinate strings (e.g. 21°29'N 86°55'E)
  [
    /\b\d{1,3}\s*°\s*\d{1,2}\s*['′]?\s*(?:\d{1,2}(?:\.\d+)?\s*["″]?)?\s*[NSEW]\b/gi,
    '[REDACTED_COORDINATES]',
  ],
  // Private flat, house, door, or apartment identifiers
  [
    /\b(?:flat|apt|apartment|house|h\.?\s*no\.?|door\s*no\.?|plot\s*no\.?|unit\s*no\.?)\s*[:#-]?\s*[A-Z0-9/-]{1,12}\b/gi,
    '[REDACTED_ADDRESS]',
  ],
  // Long digit strings (landlines, bank/account IDs, licence plates digits)
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  // OTP / passcode / PIN / door access codes
  [/\b(?:otp|pin|passcode|entry\s*code|gate\s*code|key\s*code)\s*[:#=-]?\s*[A-Z0-9]{3,8}\b/gi, '[REDACTED_CODE]'],
];

const SENSITIVE_OPERATIONAL_ROUTE_PATTERNS = [
  {
    code: 'emergency_staging_or_bay',
    label: 'emergency staging area, fire bay, or ambulance bay code',
    pattern: /\b(?:staging\s+(?:area|point|yard|zone)|ambulance\s+(?:bay|gate|corridor|code)|fire\s+(?:station\s+bay|bay|engine\s+corridor|exit\s+code)|ems\s+staging)\b/gi,
  },
  {
    code: 'convoy_or_tactical_corridor',
    label: 'convoy, VIP, defence, or tactical dispatch corridor',
    pattern: /\b(?:convoy\s+(?:route|corridor|lane)|tactical\s+(?:route|corridor|detour)|vip\s+(?:route|corridor|movement)|defence\s+(?:route|corridor|gate)|police\s+patrol\s+route|dispatch\s+corridor)\b/gi,
  },
  {
    code: 'restricted_radio_or_callsign',
    label: 'radio frequency, channel, or callsign',
    pattern: /\b(?:call\s*sign|radio\s+(?:channel|freq|frequency)|vhf\s+\d+|tetra\s+\d+|control\s+room\s+ext(?:ension)?\s*[:#=-]?\s*\d+)\b/gi,
  },
  {
    code: 'restricted_shelter_or_facility_gate',
    label: 'restricted rear gate, armory, or internal security access point',
    pattern: /\b(?:rear\s+(?:security\s+)?gate|service\s+back\s+gate|command\s+post\s+(?:door|gate|entrance)|armou?ry\s+route|back[-\s]?door\s+code)\b/gi,
  },
  {
    code: 'precise_coordinates',
    label: 'exact or approximate GPS coordinates',
    pattern: /(?<![A-Za-z0-9])[-+]?\d{1,2}\.\d{2,}\s*°?\s*[NS]?\s*[,;/ ]\s*[-+]?\d{1,3}\.\d{2,}\s*°?\s*[EW]?(?![A-Za-z0-9])/gi,
  },
];

/**
 * Strips markup, control chars, personal identifiers, coordinates,
 * private house numbers, and sensitive operational route specifics.
 */
export function redactUserText(value = '', { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_SENSITIVE_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  for (const rule of SENSITIVE_OPERATIONAL_ROUTE_PATTERNS) {
    if (rule.code === 'precise_coordinates') continue;
    masked = masked.replace(rule.pattern, '[WITHHELD_OPERATIONAL_ROUTE]');
  }
  return masked;
}

/**
 * Detects sensitive operational route details without mutating raw input
 * so the UI can warn the reporter and withhold sensitive route specifics
 * from public coordination views.
 */
export function detectSensitiveRouteExposure(value = '') {
  const raw = sanitizePlainText(String(value ?? ''), { max: 2000, multiline: true });
  if (!raw) {
    return { flagged: false, reasons: [], codes: [] };
  }
  const codes = [];
  const reasons = [];
  for (const rule of SENSITIVE_OPERATIONAL_ROUTE_PATTERNS) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(raw)) {
      codes.push(rule.code);
      reasons.push(rule.label);
    }
  }
  return {
    flagged: codes.length > 0,
    codes,
    reasons,
  };
}

/**
 * Detects whether automatic privacy or operational-route redaction modified user input.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1200,
    multiline: options.multiline ?? true,
  });
  const redacted = redactUserText(raw, options);
  const routeExposure = detectSensitiveRouteExposure(raw);
  return {
    changed: redacted !== raw,
    redacted,
    routeExposure,
  };
}

/**
 * Masks an official or external agency reference code so only the last
 * 4 characters remain visible in summaries and local storage.
 */
export function maskReferenceId(rawRef = '') {
  const clean = sanitizePlainText(String(rawRef ?? ''), { max: 80, multiline: false });
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Sanitizes an evidence filename so directory paths, control chars, and
 * personal/phone-like substrings are stripped before saving metadata only.
 */
export function sanitizeEvidenceFileName(rawName = '') {
  const base = String(rawName ?? '').split(/[\\/]/).pop() || '';
  const cleaned = sanitizePlainText(base, { max: 100, multiline: false });
  const redacted = redactUserText(cleaned, { max: 100, multiline: false });
  return redacted.replace(/\s+/g, '_') || 'evidence_file';
}

/**
 * Returns a validated http(s) URL stripped of query strings and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}
