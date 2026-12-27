/**
 * @file privacy.js
 * @description Privacy and sensitive ecological coordinate safeguards (#6208).
 *
 * Ensures:
 * 1. Only safe HTTPS external links are rendered (never javascript:, data:, ftp:).
 * 2. Any raw/restricted ecological coordinate fields are stripped from public records.
 * 3. User-entered local preparation notes are screened for PII and high-precision
 *    coordinates or sensitive habitat terms before saving/sharing.
 */

const BLOCKED_PUBLIC_KEYS = new Set([
  'sensitiveCoordinates',
  'exactGps',
  'privateLatLng',
  'nestingPoint',
  'nestingCoordinates',
  'roostCoordinates',
  'breedingLocation',
  'rawCoordinates',
  'collectorPhone',
  'collectorEmail',
  'aadhaar',
  'panNumber',
]);

const HIGH_PRECISION_COORD_RE =
  /[-+]?\d{1,2}\.\d{5,}\s*[,;/]\s*[-+]?\d{1,3}\.\d{5,}/;

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/;
const AADHAAR_LIKE_RE = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const PAN_LIKE_RE = /\b[A-Z]{5}\d{4}[A-Z]\b/;
const SENSITIVE_HABITAT_RE =
  /\b(nest(?:ing)?\s+site|rookery|breeding\s+ground|roost(?:ing)?\s+tree|egg[-\s]?laying|endangered\s+den|camera\s+trap\s+location)\b/i;

/**
 * Validates that a URL uses HTTPS with no embedded credentials.
 * Optionally checks against a jurisdiction host allowlist.
 */
export function isSafeOfficialUrl(rawUrl, allowedHosts = null) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return false;
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    if (Array.isArray(allowedHosts) && allowedHosts.length > 0) {
      const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '');
      return allowedHosts.some((host) => {
        const normalized = host.toLowerCase().replace(/^www\./, '');
        return hostname === normalized || hostname.endsWith(`.${normalized}`);
      });
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Recursively removes blocked sensitive ecological or personal fields from
 * a wetland record before rendering or export.
 */
export function sanitizePublicBoundaryRecord(value, removedFields = []) {
  if (Array.isArray(value)) {
    return {
      sanitized: value.map((item) => sanitizePublicBoundaryRecord(item, removedFields).sanitized),
      removedFields,
    };
  }
  if (value && typeof value === 'object') {
    const clean = {};
    for (const [key, entry] of Object.entries(value)) {
      if (BLOCKED_PUBLIC_KEYS.has(key)) {
        removedFields.push(key);
        continue;
      }
      clean[key] = sanitizePublicBoundaryRecord(entry, removedFields).sanitized;
    }
    return { sanitized: clean, removedFields };
  }
  return { sanitized: value, removedFields };
}

/**
 * Screens local representation notes for PII, credentials, high-precision GPS
 * pairs (5+ decimals), and sensitive ecological habitat indicators.
 */
export function scanRepresentationNotes(text) {
  const input = typeof text === 'string' ? text : '';
  const findings = [];

  if (!input.trim()) return { hasWarnings: false, findings };

  if (HIGH_PRECISION_COORD_RE.test(input)) {
    findings.push({
      code: 'high-precision-coordinates',
      severity: 'high',
      message:
        'High-precision coordinates detected (5+ decimal places). Remove exact point coordinates for private homes or sensitive ecological habitats before sharing.',
    });
  }
  if (SENSITIVE_HABITAT_RE.test(input)) {
    findings.push({
      code: 'sensitive-habitat',
      severity: 'high',
      message:
        'Sensitive ecological habitat reference detected (e.g., nesting site, rookery, breeding ground). Do not publish exact locations in public representations.',
    });
  }
  if (EMAIL_RE.test(input)) {
    findings.push({
      code: 'email',
      severity: 'medium',
      message:
        'Email address detected. Keep personal contact details out of shared meeting summaries unless required by the official filing form.',
    });
  }
  if (PHONE_RE.test(input)) {
    findings.push({
      code: 'phone',
      severity: 'medium',
      message:
        'Phone number detected. Avoid embedding personal phone numbers in downloadable or printable community notes.',
    });
  }
  if (AADHAAR_LIKE_RE.test(input)) {
    findings.push({
      code: 'id-number',
      severity: 'high',
      message:
        '12-digit identifier pattern detected. Never store government ID numbers in browser notes.',
    });
  }
  if (PAN_LIKE_RE.test(input)) {
    findings.push({
      code: 'pan-pattern',
      severity: 'high',
      message:
        'PAN-like identifier pattern detected. Remove personal tax identifiers from notes.',
    });
  }

  return {
    hasWarnings: findings.length > 0,
    findings,
  };
}
