/**
 * Privacy, official-URL safety, and structural-vulnerability redaction guards
 * for the Bridge Inspection Closure Notice & Alternative Crossing Hub (#6229).
 *
 * Public bridge notices MUST NOT expose:
 *  - Sensitive engineering/structural vulnerability details (e.g., crack coordinates,
 *    fracture measurements, tendon/cable loss, internal NDT defect IDs, load-failure
 *    thresholds, girder deflection limits, or bypass/security weaknesses).
 *  - Personal or confidential details (Aadhaar, PAN, phone, email, vehicle plate).
 */

const AADHAAR_PATTERN = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g;
const PAN_PATTERN = /\b[A-Z]{5}\d{4}[A-Z]\b/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+91[\s-]?)?\b[6-9]\d{9}\b/g;
const VEHICLE_PLATE_PATTERN = /\b[A-Z]{2}[\s-]?\d{1,2}[\s-]?[A-Z]{1,3}[\s-]?\d{4}\b/gi;

// Patterns indicative of sensitive structural vulnerability details that should
// not be published in public traffic-advisory records.
const STRUCTURAL_VULNERABILITY_PATTERNS = [
  {
    id: 'crack_measurement',
    pattern: /\b(?:crack|fissure|spall(?:ing)?)\s+(?:width|depth|length|opening|at|near|coord(?:inate)?s?)[^.;\n]{0,80}/gi,
    replacement: '[structural defect detail omitted for safety]',
  },
  {
    id: 'tendon_cable_failure',
    pattern: /\b(?:tendon|prestress(?:ing)?\s+cable|stay\s+cable|rebar|gusset\s+plate|bearing\s+pad|pin\s+joint)\s+(?:fracture|rupture|snap|corrosion|loss|failure|slip|buckl\w*)[^.;\n]{0,80}/gi,
    replacement: '[sensitive structural component detail omitted]',
  },
  {
    id: 'ndt_defect_code',
    pattern: /\b(?:NDT|UT|RT|MPI|GPR|BDI)[-\s/#:]*(?:DEF|CRK|FLW|VUL|FAIL)[A-Z0-9-/]*/gi,
    replacement: '[internal inspection code redacted]',
  },
  {
    id: 'failure_threshold',
    pattern: /\b(?:collapse|failure|yield|ultimate)\s+(?:load|stress|moment|capacity|threshold)\s*(?:is|of|=|:)?\s*\d+(?:\.\d+)?\s*(?:kN|MN|MPa|tons?|tonnes?|t|mm|cm)\b/gi,
    replacement: '[structural capacity detail omitted]',
  },
  {
    id: 'exact_pier_defect',
    pattern: /\b(?:pier|abutment|girder|truss|deck\s+slab)\s*(?:no\.?|#)?\s*[A-Z]?\d+\s+(?:shows?|has|with|exhibits?)\s+(?:severe\s+)?(?:shear|buckl\w*|crack\w*|scour|rot|corrosion|displacement|settlement)[^.;\n]{0,80}/gi,
    replacement: '[element-level vulnerability detail omitted]',
  },
  {
    id: 'security_bypass',
    pattern: /\b(?:barrier|barricade|checkpoint|gate|sensor|camera)\s+(?:bypass|blind\s+spot|unmonitored|gap|weak\s+point)[^.;\n]{0,80}/gi,
    replacement: '[security-sensitive detail omitted]',
  },
];

export const SAFE_TEXT_MAX_LENGTH = 500;

/**
 * Redacts personal identifiers from any free-text string.
 */
export function redactPersonalInfo(input) {
  if (typeof input !== 'string') return '';
  return input
    .replace(AADHAAR_PATTERN, '[ID redacted]')
    .replace(PAN_PATTERN, '[PAN redacted]')
    .replace(EMAIL_PATTERN, '[email redacted]')
    .replace(PHONE_PATTERN, '[phone redacted]')
    .replace(VEHICLE_PLATE_PATTERN, '[vehicle number redacted]');
}

/**
 * Redacts sensitive structural vulnerability details and returns both the
 * sanitized text and the list of triggered rule IDs.
 */
export function redactStructuralVulnerabilities(input) {
  if (typeof input !== 'string') {
    return { text: '', redactedRules: [], wasRedacted: false };
  }
  let text = input;
  const triggered = [];

  for (const rule of STRUCTURAL_VULNERABILITY_PATTERNS) {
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
 * Sanitizes public-facing notice text or user-entered editorial notes:
 * strips control characters, redacts PII and sensitive structural details,
 * and optionally enforces a max length.
 */
export function sanitizePublicText(input, maxLength = SAFE_TEXT_MAX_LENGTH) {
  if (typeof input !== 'string') {
    return { text: '', redactedRules: [], piiRedacted: false, structuralRedacted: false };
  }
  const cleaned = input
    // Remove ASCII control characters except tab/newline
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();

  const piiStripped = redactPersonalInfo(cleaned);
  const piiRedacted = piiStripped !== cleaned;
  const structuralResult = redactStructuralVulnerabilities(piiStripped);

  const bounded = maxLength > 0 && structuralResult.text.length > maxLength
    ? `${structuralResult.text.slice(0, maxLength).trimEnd()}…`
    : structuralResult.text;

  return {
    text: bounded,
    redactedRules: structuralResult.redactedRules,
    piiRedacted,
    structuralRedacted: structuralResult.wasRedacted,
  };
}

/**
 * Validates that an official source URL uses HTTPS and has a valid hostname.
 * Blocks javascript:, data:, http:, file:, and malformed URLs.
 */
export function validateOfficialUrl(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) {
    return { valid: false, url: null, reason: 'missing' };
  }
  const candidate = rawUrl.trim();
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:') {
      return { valid: false, url: null, reason: 'non_https' };
    }
    if (!parsed.hostname || parsed.hostname.includes('..') || !parsed.hostname.includes('.')) {
      return { valid: false, url: null, reason: 'invalid_host' };
    }
    return { valid: true, url: parsed.toString(), reason: null };
  } catch {
    return { valid: false, url: null, reason: 'malformed' };
  }
}

/**
 * Validates that a notice emergency helpline string is a short public number
 * (3 to 6 digits, e.g., 112) rather than a personal mobile number.
 */
export function isShortPublicEmergencyNumber(value) {
  if (typeof value !== 'string') return false;
  return /^\d{3,6}$/.test(value.trim());
}
