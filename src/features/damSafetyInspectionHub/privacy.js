/**
 * Privacy, official-URL safety, and operational-vulnerability redaction guards
 * for the Public Dam Safety Inspection Notice & Downstream Preparedness Hub (#6210).
 *
 * Public dam safety directories MUST NOT expose:
 *  - Operational vulnerabilities, control-system details, security blind spots,
 *    internal structural weakness coordinates, seepage/failure thresholds, or
 *    unapproved internal inspection findings.
 *  - Personal or confidential details (Aadhaar, PAN, emails, personal 10-digit
 *    mobile numbers, vehicle plates).
 */

import { safeHttpUrl } from '../../utils/safeContent.js';

const AADHAAR_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const MOBILE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g;
const VEHICLE_PLATE_PATTERN = /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi;

const OPERATIONAL_VULNERABILITY_PATTERNS = [
  {
    id: 'control_override',
    pattern:
      /\b(?:scada|plc|rtu|telemetry|gate\s+control|spillway\s+override|valve\s+control)\s*(?:password|passcode|pin|key|login|credential|token|ip|port|override|bypass)[^.;\n]{0,80}/gi,
    replacement: '[control-system detail omitted for safety]',
  },
  {
    id: 'seepage_or_foundation_defect',
    pattern:
      /\b(?:piping|seepage|boil|crack|fissure|under-?seepage|uplift)\s+(?:coordinate|coord|location|depth|width|opening|rate\s+at|at\s+chainage|near\s+gallery)[^.;\n]{0,90}/gi,
    replacement: '[sensitive structural defect detail omitted]',
  },
  {
    id: 'failure_threshold',
    pattern:
      /\b(?:overtopping|breach|collapse|failure|buckling|slip)\s+(?:threshold|level|head|load|capacity|time|factor)\s*(?:is|of|=|:)?\s*\d+(?:\.\d+)?\s*(?:m|cm|mm|cumecs?|cusecs?|kN|MN|MPa|hrs?|hours?|mins?|minutes?)?\b/gi,
    replacement: '[restricted failure threshold omitted]',
  },
  {
    id: 'internal_defect_code',
    pattern:
      /\b(?:DSO|NDSA|NDT|DRIP|EAP)[-\s/#:]*(?:VUL|DEF|CRK|FLW|SEC|OVT|FAIL)[A-Z0-9-/]*/gi,
    replacement: '[internal inspection code redacted]',
  },
  {
    id: 'security_weakness',
    pattern:
      /\b(?:perimeter|fence|cctv|camera|siren|guard|patrol|gate|access\s+tunnel|gallery)\s+(?:blind\s+spot|unmonitored|unmanned|gap|weak\s+point|bypass|offline\s+schedule|key\s+location)[^.;\n]{0,80}/gi,
    replacement: '[security-sensitive detail omitted]',
  },
  {
    id: 'restricted_coordinates',
    pattern:
      /\b(?:valve\s+chamber|control\s+room|drainage\s+gallery|instrumentation\s+shaft)\s*(?:no\.?|#)?\s*[A-Z]?\d+\s*(?:at|coord(?:inate)?s?|unlocked|damaged|exposed|weak)[^.;\n]{0,80}/gi,
    replacement: '[restricted infrastructure detail omitted]',
  },
];

export const SAFE_TEXT_MAX_LENGTH = 600;

/**
 * Redacts personal identifiers from any free-text string.
 */
export function redactPersonalInfo(input) {
  if (typeof input !== 'string') return '';
  return input
    .replace(AADHAAR_PATTERN, '[ID redacted]')
    .replace(PAN_PATTERN, '[PAN redacted]')
    .replace(EMAIL_PATTERN, '[email redacted]')
    .replace(MOBILE_PATTERN, '[phone redacted]')
    .replace(VEHICLE_PLATE_PATTERN, '[vehicle number redacted]');
}

/**
 * Redacts operational vulnerabilities and restricted infrastructure details.
 */
export function redactDamSecurityDetails(input) {
  if (typeof input !== 'string') {
    return { text: '', redactedRules: [], wasRedacted: false };
  }
  let text = input;
  const triggered = [];

  for (const rule of OPERATIONAL_VULNERABILITY_PATTERNS) {
    rule.pattern.lastIndex = 0;
    if (rule.pattern.test(text)) {
      triggered.push(rule.id);
      rule.pattern.lastIndex = 0;
      text = text.replace(rule.pattern, rule.replacement);
    }
  }

  return {
    text,
    redactedRules: triggered,
    wasRedacted: triggered.length > 0,
  };
}

/**
 * Strips control characters, redacts PII and operational vulnerabilities,
 * and caps string length for safe public rendering or local notes.
 */
export function sanitizePublicText(input, maxLength = SAFE_TEXT_MAX_LENGTH) {
  if (typeof input !== 'string') {
    return {
      text: '',
      redactedRules: [],
      piiRedacted: false,
      securityRedacted: false,
    };
  }

  const cleaned = input
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();

  const piiStripped = redactPersonalInfo(cleaned);
  const piiRedacted = piiStripped !== cleaned;
  const securityResult = redactDamSecurityDetails(piiStripped);

  const bounded =
    maxLength > 0 && securityResult.text.length > maxLength
      ? `${securityResult.text.slice(0, maxLength).trimEnd()}…`
      : securityResult.text;

  return {
    text: bounded,
    redactedRules: securityResult.redactedRules,
    piiRedacted,
    securityRedacted: securityResult.wasRedacted,
  };
}

/**
 * Validates that an official source or bulletin URL uses HTTPS and passes
 * repository safeHttpUrl checks (no credentials, control chars, or script URLs).
 */
export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, url: null, reason: 'missing' };
  }
  const normalized = safeHttpUrl(rawUrl);
  if (!normalized) {
    return { valid: false, url: null, reason: 'malformed_or_unsafe' };
  }
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') {
      return { valid: false, url: null, reason: 'non_https' };
    }
    if (
      !parsed.hostname ||
      parsed.hostname.includes('..') ||
      !parsed.hostname.includes('.')
    ) {
      return { valid: false, url: null, reason: 'invalid_host' };
    }
    return { valid: true, url: parsed.toString(), reason: null };
  } catch {
    return { valid: false, url: null, reason: 'malformed_or_unsafe' };
  }
}

/**
 * Allows only short public emergency/control-room helplines (3–6 digits such as
 * 112, 1070, 1077) or toll-free 1800/1900 numbers — blocks personal mobile numbers.
 */
export function isAllowedPublicPhone(value) {
  if (typeof value !== 'string') return false;
  const compact = value.trim().replace(/[\s-]/g, '');
  if (/^\d{3,6}$/.test(compact)) return true;
  if (/^1800\d{6,7}$/.test(compact)) return true;
  return false;
}

/**
 * Checks whether a hostname matches recognized Indian government domains.
 */
export function isGovernmentDomain(rawUrl) {
  const checked = validateOfficialUrl(rawUrl);
  if (!checked.valid) return false;
  const host = new URL(checked.url).hostname.toLowerCase();
  return /\.(gov\.in|nic\.in|gov)$/i.test(host);
}
