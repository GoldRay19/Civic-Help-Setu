/**
 * @file privacy.js
 * @description Official HTTPS URL allowlisting, PII redaction, location
 * precision coarsening, unsafe-entry detection, safe contact hrefs, and
 * CWE-1236 CSV neutralization for Issue #8025.
 *
 * Reuses shared helpers from `src/utils/dataMinimization.js` and
 * `src/utils/safeContent.js`.
 */

import { minimizeForExternal, stripUrlForSharing } from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  safeTelHref,
  safeMailtoHref,
  sanitizePlainText,
} from '../../utils/safeContent.js';

export const ALLOWED_OFFICIAL_HOSTS = Object.freeze([
  // National emergency, disaster management & seismology agencies
  '112.gov.in',
  'www.112.gov.in',
  'ndma.gov.in',
  'www.ndma.gov.in',
  'sachet.ndma.gov.in',
  'seismo.gov.in',
  'www.seismo.gov.in',
  'nidm.gov.in',
  'www.nidm.gov.in',
  'ndrf.gov.in',
  'www.ndrf.gov.in',
  'ndmindia.mha.gov.in',
  'www.ndmindia.mha.gov.in',
  'mha.gov.in',
  'www.mha.gov.in',
  // Standards, hazard mapping, public works & transparency portals
  'bis.gov.in',
  'www.bis.gov.in',
  'bmtpc.org',
  'www.bmtpc.org',
  'vai.bmtpc.org',
  'cpwd.gov.in',
  'www.cpwd.gov.in',
  'mohua.gov.in',
  'www.mohua.gov.in',
  'igod.gov.in',
  'www.igod.gov.in',
  'pgportal.gov.in',
  'www.pgportal.gov.in',
  'rtionline.gov.in',
  'www.rtionline.gov.in',
  'data.gov.in',
  'www.data.gov.in',
  'indiacode.nic.in',
  'www.indiacode.nic.in',
  'india.gov.in',
  'www.india.gov.in',
  'nalsa.gov.in',
  'www.nalsa.gov.in',
  // Verified State / UT disaster management portals
  'apsdma.ap.gov.in',
  'asdma.assam.gov.in',
  'sdma.cg.gov.in',
  'ddma.delhi.gov.in',
  'gsdma.org',
  'www.gsdma.org',
  'hpsdma.nic.in',
  'sdma.kerala.gov.in',
  'msdma.maharashtra.gov.in',
  'osdma.org',
  'www.osdma.org',
  'dmrelief.rajasthan.gov.in',
  'tnsmart.tn.gov.in',
  'usdma.uk.gov.in',
  'rahat.up.nic.in',
  'wbdmd.gov.in',
]);

const ALLOWED_HOST_SET = new Set(ALLOWED_OFFICIAL_HOSTS);

const EXTRA_PII_PATTERNS = Object.freeze([
  {
    regex: /\b(otp|pin|passcode|password|mpin|cvv|secret|bearer)\s*[:=-]?\s*[a-zA-Z0-9._~+@#*-]{3,32}\b/gi,
    replacement: '$1 [REDACTED]',
  },
  {
    regex: /\b[a-zA-Z0-9._-]{2,64}@(okaxis|okhdfcbank|okicici|oksbi|ybl|ibl|axl|paytm|upi|apl|fbl|kotak|sbi|icici)\b/gi,
    replacement: '[REDACTED_UPI]',
  },
  {
    regex: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g,
    replacement: '[REDACTED_IFSC]',
  },
  {
    regex: /\b\d{6}\b/g,
    replacement: '[REDACTED_PIN]',
  },
  {
    regex: /\b(?:flat|door|house|apt|apartment|unit|room|plot)\s*(?:no\.?|number|#)?\s*[:=-]?\s*[A-Za-z0-9/-]{1,12}\b/gi,
    replacement: '[REDACTED_UNIT]',
  },
  {
    regex: /\b(name|owner|tenant|resident|reporter|complainant|contact|victim|patient|injured|missing|deceased|trapped)\s*[:=-]\s*[A-Za-z][A-Za-z\s.]{1,40}(?=\s*(?:\[|,|;|\n|\d|$))/gi,
    replacement: '$1: [REDACTED_NAME]',
  },
  {
    regex: /\b\d{9,18}\b/g,
    replacement: '[REDACTED_NUMBER]',
  },
]);

const UNSAFE_ENTRY_PATTERNS = Object.freeze([
  /\b(went|entered|climbed|walked|stepped|crawled)\s+(?:back\s+)?(?:inside|into)\s+(?:the\s+)?(?:damaged|cracked|leaning|collapsed|closed|condemned|cordoned|unsafe|basement|building|structure)\b/i,
  /\b(crossed|ignored|removed|bypassed)\s+(?:the\s+)?(?:barricade|cordon|police tape|closure notice|danger tape)\b/i,
  /\b(tested|chipped|pried|removed|repaired)\s+(?:the\s+)?(?:crack|pillar|column|beam|rebar|concrete|gas pipe|electric wire)\b/i,
  /\bentered\s+(?:the\s+)?restricted\s+(?:area|zone|floor|room)\b/i,
]);

const FORBIDDEN_EXPORT_KEYS = new Set([
  'email',
  'phone',
  'mobile',
  'aadhaar',
  'pan',
  'passport',
  'epic',
  'rawLatitude',
  'rawLongitude',
  'exactAddress',
  'flatNumber',
  'ownerName',
  'reporterName',
  'victimName',
  'photoData',
  'attachments',
]);

/**
 * Allows only credential-free HTTPS URLs on explicitly allowlisted official
 * government or statutory domains. Returns '' for anything else.
 */
export function safeOfficialUrl(rawUrl) {
  const normalized = safeHttpUrl(rawUrl);
  if (!normalized) return '';
  try {
    const parsed = new URL(normalized);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    const hostname = parsed.hostname.toLowerCase();
    if (!ALLOWED_HOST_SET.has(hostname)) return '';
    return stripUrlForSharing(parsed.href) || '';
  } catch {
    return '';
  }
}

export function safeEmergencyTel(phone) {
  return safeTelHref(phone);
}

export function safeOfficialMailto(email) {
  return safeMailtoHref(email);
}

/**
 * Sanitizes plain text and redacts personal identifiers, contact details,
 * exact unit numbers, PIN codes, and raw GPS coordinates.
 */
export function redactSensitiveText(raw, { max = 500, multiline = false } = {}) {
  const cleaned = sanitizePlainText(raw, { max: Math.max(max * 2, 1000), multiline });
  if (!cleaned) return '';
  let text = cleaned.replace(/[\r\n\t]+/g, multiline ? '\n' : ' ');
  text = minimizeForExternal(text);
  for (const { regex, replacement } of EXTRA_PII_PATTERNS) {
    text = text.replace(regex, replacement);
  }
  if (!multiline) {
    text = text.replace(/\s+/g, ' ');
  }
  return text.trim().slice(0, max);
}

export function maskNoticeRef(rawRef) {
  const trimmed = String(rawRef ?? '').trim();
  if (/^\*{4}[A-Za-z0-9/-]{1,4}$/.test(trimmed)) return trimmed;
  const clean = sanitizePlainText(trimmed, { max: 40, multiline: false }).replace(/[^A-Za-z0-9/-]/g, '');
  if (!clean) return '';
  if (clean.length <= 4) return '****';
  return `****${clean.slice(-4)}`;
}

/**
 * Flags descriptions indicating someone may have crossed a cordon, re-entered
 * a visibly damaged building, or physically touched damaged structural parts.
 */
export function detectUnsafeEntrySignal(text) {
  const clean = sanitizePlainText(text, { max: 800, multiline: false });
  if (!clean) return { flagged: false, reason: '' };
  const hit = UNSAFE_ENTRY_PATTERNS.some((pattern) => pattern.test(clean));
  if (!hit) return { flagged: false, reason: '' };
  return {
    flagged: true,
    reason:
      'Your note appears to describe entering a damaged or restricted area or touching damaged elements. Stay outside cordons, do not re-enter, and call 112 if anyone is in immediate danger.',
  };
}

/**
 * Coarsens optional latitude/longitude to a ~1.1 km grid cell (2 decimal places).
 * Returns null if inputs are blank or invalid.
 */
export function parseAndCoarsenCoordinates(rawLat, rawLng) {
  const latStr = String(rawLat ?? '').trim();
  const lngStr = String(rawLng ?? '').trim();
  if (!latStr && !lngStr) {
    return { provided: false, valid: true, coords: null };
  }
  if (!latStr || !lngStr) {
    return {
      provided: true,
      valid: false,
      coords: null,
      error: 'Enter both latitude and longitude, or leave both blank.',
    };
  }
  const lat = Number(latStr);
  const lng = Number(lngStr);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return {
      provided: true,
      valid: false,
      coords: null,
      error: 'Enter valid latitude (-90 to 90) and longitude (-180 to 180), or leave both blank.',
    };
  }
  return {
    provided: true,
    valid: true,
    coords: Object.freeze({
      lat: Number(lat.toFixed(2)),
      lng: Number(lng.toFixed(2)),
      label: `${lat.toFixed(2)}, ${lng.toFixed(2)} (~1 km grid)`,
    }),
  };
}

/**
 * Applies the selected location precision control so raw addresses, unit
 * numbers, and exact GPS coordinates never enter saved drafts or exports.
 */
export function applyLocationPrecision({
  precisionLevel = 'area_ward',
  districtOrCity = '',
  coarseLocation = '',
  latitude = '',
  longitude = '',
} = {}) {
  const safeDistrict = redactSensitiveText(districtOrCity, { max: 80, multiline: false });
  const safeLocality = redactSensitiveText(coarseLocation, { max: 140, multiline: false });

  if (precisionLevel === 'district_only') {
    const label = safeDistrict || safeLocality || 'District not specified';
    return {
      precisionLevel: 'district_only',
      districtOrCity: safeDistrict,
      localityInput: '',
      displayLocation: safeDistrict ? `${safeDistrict} (district/city only)` : `${label} (locality omitted)`,
      locationTokenBase: safeDistrict.toLowerCase(),
      coarseCoords: null,
      coordsValid: true,
      coordsError: '',
      strippedFieldsNote: 'Ward/locality details, landmarks, unit numbers, and GPS coordinates are withheld.',
    };
  }

  if (precisionLevel === 'approx_1km_grid') {
    const parsed = parseAndCoarsenCoordinates(latitude, longitude);
    if (!parsed.valid) {
      return {
        precisionLevel: 'approx_1km_grid',
        districtOrCity: safeDistrict,
        localityInput: safeLocality,
        displayLocation: safeLocality || safeDistrict,
        locationTokenBase: `${safeDistrict} ${safeLocality}`.trim().toLowerCase(),
        coarseCoords: null,
        coordsValid: false,
        coordsError: parsed.error,
        strippedFieldsNote: 'Exact coordinates are never kept.',
      };
    }
    const parts = [safeDistrict, safeLocality, parsed.coords?.label].filter(Boolean);
    return {
      precisionLevel: 'approx_1km_grid',
      districtOrCity: safeDistrict,
      localityInput: safeLocality,
      displayLocation: parts.join(' — '),
      locationTokenBase: `${safeDistrict} ${safeLocality}`.trim().toLowerCase(),
      coarseCoords: parsed.coords,
      coordsValid: true,
      coordsError: '',
      strippedFieldsNote: parsed.coords
        ? 'Coordinates rounded to 2 decimal places (~1.1 km grid). Unrounded GPS and unit numbers are discarded.'
        : 'No coordinates stored. Unit numbers and raw GPS text are redacted.',
    };
  }

  const resolvedPrecision = precisionLevel === 'approx_landmark' ? 'approx_landmark' : 'area_ward';
  const parts = [safeDistrict, safeLocality].filter(Boolean);
  return {
    precisionLevel: resolvedPrecision,
    districtOrCity: safeDistrict,
    localityInput: safeLocality,
    displayLocation: parts.join(', '),
    locationTokenBase: parts.join(' ').toLowerCase(),
    coarseCoords: null,
    coordsValid: true,
    coordsError: '',
    strippedFieldsNote:
      resolvedPrecision === 'approx_landmark'
        ? 'Unit numbers and exact coordinates are stripped; only approximate public landmark text is kept.'
        : 'Default privacy mode: unit numbers, personal addresses, and exact GPS coordinates are stripped.',
  };
}

/**
 * Neutralizes CSV formula injection (CWE-1236) before quoting cells.
 */
export function csvEscapeCell(value) {
  let str = sanitizePlainText(value, { max: 1000, multiline: false });
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Recursively strips forbidden sensitive keys from JSON export objects.
 */
export function stripForbiddenExportKeys(value) {
  if (Array.isArray(value)) return value.map(stripForbiddenExportKeys);
  if (value === null || typeof value !== 'object') return value;
  const out = {};
  for (const [key, item] of Object.entries(value)) {
    if (FORBIDDEN_EXPORT_KEYS.has(key)) continue;
    out[key] = stripForbiddenExportKeys(item);
  }
  return out;
}
