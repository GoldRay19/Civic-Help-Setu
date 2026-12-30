/**
 * Privacy minimization, safe location precision, and URL safety helpers (#7812).
 *
 * Reuses repository helpers (`dataMinimization.js` and `safeContent.js`) and
 * guarantees high-precision personal/household coordinates are never stored
 * or exported in resident repair drafts.
 */

import {
  minimizeForExternal,
  stripUrlForSharing,
} from '../../utils/dataMinimization.js';
import {
  safeHttpUrl,
  sanitizePlainText,
} from '../../utils/safeContent.js';

const EXTRA_WATER_PATTERNS = [
  [/\b[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]{2,}(?=\b|$)/g, '[REDACTED_CONTACT]'],
  [/\b(?:JJM|PHED|RWSS|DWSM|ACK|GRV|DOCKET|TKT|COMPLAINT|REF|EMP)-[A-Z0-9-]{3,}\b/gi, '[REDACTED_REF]'],
  [/\b(?:UDID|PMJAY|ABHA|RATION)\s*[:#=-]?\s*[A-Z0-9-]{6,}\b/gi, '[REDACTED_ID]'],
  [/\b\d{10,18}\b/g, '[REDACTED_NUMBER]'],
  [/\b(?:otp|pin|passcode)\s*[:=-]?\s*\d{3,8}\b/gi, '[REDACTED_CODE]'],
];

/**
 * Strips markup, control chars, personal data, secrets, and precise coordinate
 * pairs from user-entered text before local storage, preview, or export.
 */
export function redactReportText(value = '', { max = 1200, multiline = true } = {}) {
  const cleaned = sanitizePlainText(String(value ?? ''), { max, multiline });
  let masked = minimizeForExternal(cleaned);
  for (const [pattern, replacement] of EXTRA_WATER_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

/**
 * Reports whether privacy redaction changed user input.
 */
export function detectSensitiveRedactions(value = '', options = {}) {
  const raw = sanitizePlainText(String(value ?? ''), {
    max: options.max ?? 1200,
    multiline: options.multiline ?? true,
  });
  const redacted = redactReportText(raw, options);
  return {
    changed: redacted !== raw,
    redacted,
  };
}

/**
 * Masks an official complaint/docket ID so only the last 4 characters appear.
 */
export function maskDocketId(rawId = '') {
  const clean = sanitizePlainText(String(rawId ?? ''), { max: 80, multiline: false });
  if (!clean) return '';
  if (clean.length <= 4) return '••••';
  return `••••${clean.slice(-4)}`;
}

/**
 * Validates an http(s) URL and strips query strings and fragments.
 */
export function safeOfficialUrl(url = '') {
  const valid = safeHttpUrl(url);
  if (!valid) return '';
  return stripUrlForSharing(valid) || valid;
}

/**
 * Enforces safe location precision for public water asset records and drafts.
 * - `block_only`: drops numeric coordinates completely.
 * - `gp_approx_2dp` (default): rounds to 2 decimals (~1.1 km grid cell).
 * - `cluster_3dp`: rounds to 3 decimals (~110 m public-landmark cluster).
 * Raw 4+ decimal coordinates are never returned.
 */
export function coarsenCoordinates({ lat, lng, precision = 'gp_approx_2dp' } = {}) {
  if (precision === 'block_only') {
    return {
      precision: 'block_only',
      approxLat: null,
      approxLng: null,
      isCoarsened: true,
      label: 'Gram Panchayat / Block level only (coordinates omitted)',
      radiusNote: 'No coordinates stored or exported.',
    };
  }

  const latNum = typeof lat === 'number' ? lat : lat === '' || lat == null ? NaN : Number(lat);
  const lngNum = typeof lng === 'number' ? lng : lng === '' || lng == null ? NaN : Number(lng);

  if (
    !Number.isFinite(latNum) ||
    !Number.isFinite(lngNum) ||
    latNum < -90 ||
    latNum > 90 ||
    lngNum < -180 ||
    lngNum > 180
  ) {
    return {
      precision,
      approxLat: null,
      approxLng: null,
      isCoarsened: true,
      label: 'No coordinates provided (landmark / Gram Panchayat text only)',
      radiusNote: 'Coordinates optional; omitted or invalid.',
    };
  }

  const decimals = precision === 'cluster_3dp' ? 3 : 2;
  const factor = 10 ** decimals;
  const approxLat = Math.round(latNum * factor) / factor;
  const approxLng = Math.round(lngNum * factor) / factor;
  const normalizedMode = decimals === 3 ? 'cluster_3dp' : 'gp_approx_2dp';

  return {
    precision: normalizedMode,
    approxLat,
    approxLng,
    isCoarsened: true,
    label:
      decimals === 3
        ? `~110 m cluster (${approxLat.toFixed(3)}, ${approxLng.toFixed(3)})`
        : `~1.1 km GP grid (${approxLat.toFixed(2)}, ${approxLng.toFixed(2)})`,
    radiusNote:
      decimals === 3
        ? 'Coarsened to 3 decimals (~110 m) for public landmark reference only.'
        : 'Coarsened to 2 decimals (~1.1 km) to avoid exposing household locations.',
  };
}
