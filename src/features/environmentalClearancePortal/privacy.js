import { ALLOWED_AUTHORITY_HOSTS } from './catalog.js';

const RESTRICTED_RECORD_KEYS = Object.freeze([
  'exactGps',
  'rawCoordinates',
  'privateLatLng',
  'nestingSiteLatLng',
  'roostCoordinates',
  'breedingLocation',
  'inspectorPersonalId',
  'personalPhone',
  'personalEmail',
  'aadhaar',
  'panNumber',
]);

const HIGH_PRECISION_COORD_RE = /-?\d{1,3}\.\d{5,}\s*[,;\s]\s*-?\d{1,3}\.\d{5,}/g;
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const PHONE_RE = /(?:\+91[-\s]?)?[6-9]\d{9}\b/g;
const AADHAAR_LIKE_RE = /\b\d{4}[-\s]?\d{4}[-\s]?\d{4}\b/g;
const SENSITIVE_ECOLOGY_RE =
  /\b(nesting\s+site|rookery|breeding\s+ground|exact\s+gps|den\s+location|endangered\s+habitat\s+pin)\b/gi;

/**
 * Validates that a URL uses HTTPS, has no embedded credentials, and optionally
 * matches the repository's allowlist of official environmental authority hosts.
 */
export function isSafeOfficialUrl(url, allowedHosts = ALLOWED_AUTHORITY_HOSTS) {
  if (typeof url !== 'string' || !url.trim()) return false;
  let parsed;
  try {
    parsed = new URL(url.trim());
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username || parsed.password) return false;
  if (!Array.isArray(allowedHosts) || allowedHosts.length === 0) return true;

  const hostname = parsed.hostname.toLowerCase();
  return allowedHosts.some((host) => {
    const normalized = String(host).toLowerCase();
    return hostname === normalized || hostname.endsWith(`.${normalized}`);
  });
}

/**
 * Generalizes coordinates when ecological sensitivity indicates disclosure could
 * cause harm (e.g., nesting sites, roosts, riparian refuges).
 */
export function generalizeCoordinates(coordinates, ecologicalSensitivity) {
  if (!coordinates || typeof coordinates !== 'object') {
    return {
      isGeneralized: false,
      displayLabel: ecologicalSensitivity?.gridZone || 'Not published',
      lat: null,
      lng: null,
      note: ecologicalSensitivity?.reason || 'No coordinates disclosed in source record.',
    };
  }

  const lat = Number(coordinates.lat);
  const lng = Number(coordinates.lng);
  const validPair = Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;

  if (!validPair) {
    return {
      isGeneralized: Boolean(ecologicalSensitivity?.requiresGeneralization),
      displayLabel: ecologicalSensitivity?.gridZone || 'Coordinates unavailable',
      lat: null,
      lng: null,
      note: ecologicalSensitivity?.reason || 'Source record does not contain valid numeric coordinates.',
    };
  }

  if (ecologicalSensitivity?.requiresGeneralization) {
    // Round to nearest 0.05 degree (~5.5 km grid cell) so exact sites cannot be targeted.
    const roundedLat = Math.round(lat * 20) / 20;
    const roundedLng = Math.round(lng * 20) / 20;
    return {
      isGeneralized: true,
      displayLabel: `${ecologicalSensitivity.gridZone || 'Generalized regional grid'} (~${roundedLat.toFixed(2)}°, ${roundedLng.toFixed(2)}°)`,
      lat: roundedLat,
      lng: roundedLng,
      note:
        ecologicalSensitivity.reason ||
        'Exact coordinates withheld and rounded to prevent ecological harm.',
    };
  }

  return {
    isGeneralized: false,
    displayLabel: `${lat.toFixed(4)}°, ${lng.toFixed(4)}°`,
    lat: Number(lat.toFixed(4)),
    lng: Number(lng.toFixed(4)),
    note: coordinates.precisionLabel || 'Published project location coordinates.',
  };
}

/**
 * Strips restricted personal or sensitive ecological keys from a clearance record
 * and enforces coordinate generalization before rendering or export.
 */
export function sanitizeClearanceRecord(record) {
  if (!record || typeof record !== 'object') return null;

  const sanitized = { ...record };
  const strippedFields = [];

  for (const key of RESTRICTED_RECORD_KEYS) {
    if (key in sanitized) {
      delete sanitized[key];
      strippedFields.push(key);
    }
  }

  sanitized.safeCoordinates = generalizeCoordinates(
    record.coordinates,
    record.ecologicalSensitivity,
  );
  sanitized.redactedFieldCount = strippedFields.length;
  sanitized.sourceUrlIsSafe = isSafeOfficialUrl(record.sourceUrl);
  sanitized.safeSourceUrl = sanitized.sourceUrlIsSafe ? record.sourceUrl : null;

  // Replace raw coordinates with generalized representation so callers cannot leak exact points.
  sanitized.coordinates = sanitized.safeCoordinates.lat !== null
    ? {
        lat: sanitized.safeCoordinates.lat,
        lng: sanitized.safeCoordinates.lng,
        precisionLabel: sanitized.safeCoordinates.isGeneralized
          ? 'Generalized (~5 km cell)'
          : sanitized.safeCoordinates.note,
      }
    : null;

  if (Array.isArray(record.volumes)) {
    sanitized.volumes = record.volumes.map((vol) => ({
      ...vol,
      sourceUrlIsSafe: isSafeOfficialUrl(vol.sourceUrl),
      safeSourceUrl: isSafeOfficialUrl(vol.sourceUrl) ? vol.sourceUrl : null,
    }));
  }

  if (Array.isArray(record.conditions)) {
    sanitized.conditions = record.conditions.map((cond) => ({
      ...cond,
      sourceUrlIsSafe: isSafeOfficialUrl(cond.sourceUrl),
      safeSourceUrl: isSafeOfficialUrl(cond.sourceUrl) ? cond.sourceUrl : null,
    }));
  }

  if (Array.isArray(record.revisions)) {
    sanitized.revisions = record.revisions.map((rev) => ({
      ...rev,
      sourceUrlIsSafe: isSafeOfficialUrl(rev.sourceUrl),
      safeSourceUrl: isSafeOfficialUrl(rev.sourceUrl) ? rev.sourceUrl : null,
    }));
  }

  return sanitized;
}

/**
 * Scans user-submitted OCR correction notes or researcher notes for sensitive
 * ecological locations, high-precision coordinates, or personal identifiers.
 */
export function scanCorrectionNotes(text) {
  const input = typeof text === 'string' ? text : '';
  if (!input.trim()) {
    return { hasWarnings: false, findings: [] };
  }

  const findings = [];
  if (HIGH_PRECISION_COORD_RE.test(input)) {
    findings.push({
      type: 'high_precision_coordinates',
      message: 'High-precision coordinates (5+ decimals) detected. Generalize before sharing publicly.',
    });
  }
  HIGH_PRECISION_COORD_RE.lastIndex = 0;

  if (SENSITIVE_ECOLOGY_RE.test(input)) {
    findings.push({
      type: 'sensitive_ecology',
      message: 'Sensitive habitat term detected (e.g., nesting site or breeding ground). Avoid publishing pinpoint locations.',
    });
  }
  SENSITIVE_ECOLOGY_RE.lastIndex = 0;

  if (EMAIL_RE.test(input)) {
    findings.push({
      type: 'email',
      message: 'Email address detected. Remove personal contact details from public correction notes.',
    });
  }
  EMAIL_RE.lastIndex = 0;

  if (PHONE_RE.test(input)) {
    findings.push({
      type: 'phone',
      message: 'Phone number detected. Remove personal phone numbers before saving.',
    });
  }
  PHONE_RE.lastIndex = 0;

  if (AADHAAR_LIKE_RE.test(input)) {
    findings.push({
      type: 'id_number',
      message: '12-digit ID-like pattern detected. Do not enter Aadhaar or personal ID numbers.',
    });
  }
  AADHAAR_LIKE_RE.lastIndex = 0;

  return {
    hasWarnings: findings.length > 0,
    findings,
  };
}
