export const SCHEMA_VERSION = '1.0.0';
export const DEFAULT_STALE_AFTER_DAYS = 90;
export const AREA_TOLERANCE_RATIO = 0.02;

export const DATA_LAYERS = Object.freeze({
  OFFICIAL: 'official_record',
  DERIVED_FLAG: 'derived_flag',
  CITIZEN_OBSERVATION: 'citizen_observation',
});

export const PERMIT_STATUSES = Object.freeze([
  'active',
  'renewed',
  'amended',
  'suspended',
  'cancelled',
  'expired',
  'pending_verification',
]);

export const NOTICE_TYPES = Object.freeze([
  'original_grant',
  'amendment',
  'boundary_change',
  'renewal',
  'suspension',
  'monsoon_closure',
  'revocation',
  'cancellation',
  'expiry_notice',
  'corrigendum',
]);

export const SOURCE_STATUSES = Object.freeze([
  'verified',
  'stale',
  'unavailable',
  'missing',
]);

export const MINERAL_TYPES = Object.freeze([
  'river_bed_sand',
  'ordinary_sand',
  'bajri_gravel',
  'desilted_silt',
]);

export const MINERAL_LABELS = Object.freeze({
  river_bed_sand: 'River Bed Sand',
  ordinary_sand: 'Ordinary Sand',
  bajri_gravel: 'Bajri / Gravel',
  desilted_silt: 'Desilted Silt (Minor Mineral)',
});

export const STATUS_LABELS = Object.freeze({
  active: 'Active',
  renewed: 'Renewed',
  amended: 'Amended',
  suspended: 'Suspended',
  cancelled: 'Cancelled',
  expired: 'Expired',
  pending_verification: 'Pending Verification',
});

export const NOTICE_TYPE_LABELS = Object.freeze({
  original_grant: 'Original Grant',
  amendment: 'Amendment',
  boundary_change: 'Boundary Change',
  renewal: 'Renewal',
  suspension: 'Suspension',
  monsoon_closure: 'Monsoon Closure Notice',
  revocation: 'Revocation',
  cancellation: 'Cancellation',
  expiry_notice: 'Expiry Notice',
  corrigendum: 'Corrigendum',
});

// Only universally standardized units have fixed conversion factors.
// State-dependent traditional units (bigha, guntha, kanal, etc.) intentionally stay null
// so the explorer never invents regional land conversion rules.
export const AREA_UNIT_CONVERSIONS = Object.freeze({
  ha: { canonical: 'hectare', factorToHa: 1, stateDependent: false },
  hectare: { canonical: 'hectare', factorToHa: 1, stateDependent: false },
  hectares: { canonical: 'hectare', factorToHa: 1, stateDependent: false },
  acre: { canonical: 'acre', factorToHa: 0.40468564224, stateDependent: false },
  acres: { canonical: 'acre', factorToHa: 0.40468564224, stateDependent: false },
  sqm: { canonical: 'sq_m', factorToHa: 0.0001, stateDependent: false },
  'sq m': { canonical: 'sq_m', factorToHa: 0.0001, stateDependent: false },
  'sq.m': { canonical: 'sq_m', factorToHa: 0.0001, stateDependent: false },
  'sq. m': { canonical: 'sq_m', factorToHa: 0.0001, stateDependent: false },
  m2: { canonical: 'sq_m', factorToHa: 0.0001, stateDependent: false },
  'm²': { canonical: 'sq_m', factorToHa: 0.0001, stateDependent: false },
  'square meter': { canonical: 'sq_m', factorToHa: 0.0001, stateDependent: false },
  'square meters': { canonical: 'sq_m', factorToHa: 0.0001, stateDependent: false },
  'square metre': { canonical: 'sq_m', factorToHa: 0.0001, stateDependent: false },
  'square metres': { canonical: 'sq_m', factorToHa: 0.0001, stateDependent: false },
  sqkm: { canonical: 'sq_km', factorToHa: 100, stateDependent: false },
  'sq km': { canonical: 'sq_km', factorToHa: 100, stateDependent: false },
  'sq.km': { canonical: 'sq_km', factorToHa: 100, stateDependent: false },
  km2: { canonical: 'sq_km', factorToHa: 100, stateDependent: false },
  bigha: { canonical: 'bigha', factorToHa: null, stateDependent: true },
  bighas: { canonical: 'bigha', factorToHa: null, stateDependent: true },
  guntha: { canonical: 'guntha', factorToHa: null, stateDependent: true },
  gunthas: { canonical: 'guntha', factorToHa: null, stateDependent: true },
  kanal: { canonical: 'kanal', factorToHa: null, stateDependent: true },
  kanals: { canonical: 'kanal', factorToHa: null, stateDependent: true },
  marla: { canonical: 'marla', factorToHa: null, stateDependent: true },
});

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const OFFICIAL_GOV_HOST_RE = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(gov|nic)\.in$/i;
const AREA_TEXT_RE =
  /^\s*([\d,]+(?:\.\d+)?)\s*(sq\.?\s*m(?:eters?|etres?)?|sq\.?\s*km|m²|m2|km2|hectares?|ha|acres?|bighas?|gunthas?|kanals?|marla)\b/i;

export function parseIsoDate(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  const match = ISO_DATE_RE.exec(trimmed);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return trimmed;
}

export function daysBetween(startIso, endIso) {
  const start = parseIsoDate(startIso);
  const end = parseIsoDate(endIso);
  if (!start || !end) return null;
  const startMs = Date.parse(`${start}T00:00:00Z`);
  const endMs = Date.parse(`${end}T00:00:00Z`);
  return Math.round((endMs - startMs) / 86_400_000);
}

export function parsePublishedArea(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    return {
      raw: typeof rawText === 'string' ? rawText : '',
      value: null,
      rawUnit: null,
      canonicalUnit: null,
      hectares: null,
      stateDependent: false,
      ambiguous: true,
      error: 'Missing area text',
    };
  }
  const match = AREA_TEXT_RE.exec(rawText);
  if (!match) {
    return {
      raw: rawText,
      value: null,
      rawUnit: null,
      canonicalUnit: null,
      hectares: null,
      stateDependent: false,
      ambiguous: true,
      error: 'Area unit could not be parsed unambiguously',
    };
  }
  const numericValue = Number(match[1].replace(/,/g, ''));
  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    return {
      raw: rawText,
      value: null,
      rawUnit: match[2],
      canonicalUnit: null,
      hectares: null,
      stateDependent: false,
      ambiguous: true,
      error: 'Area value must be a positive number',
    };
  }
  const unitKey = match[2].toLowerCase().replace(/\s+/g, ' ').trim();
  const normalizedKey = unitKey.replace(/\.$/, '');
  const unitInfo =
    AREA_UNIT_CONVERSIONS[unitKey] ||
    AREA_UNIT_CONVERSIONS[normalizedKey] ||
    AREA_UNIT_CONVERSIONS[unitKey.replace(/\s+/g, '')];

  if (!unitInfo) {
    return {
      raw: rawText,
      value: numericValue,
      rawUnit: match[2],
      canonicalUnit: null,
      hectares: null,
      stateDependent: true,
      ambiguous: true,
      error: `Unrecognized area unit: ${match[2]}`,
    };
  }

  return {
    raw: rawText,
    value: numericValue,
    rawUnit: match[2],
    canonicalUnit: unitInfo.canonical,
    hectares:
      unitInfo.factorToHa === null
        ? null
        : Number((numericValue * unitInfo.factorToHa).toFixed(6)),
    stateDependent: unitInfo.stateDependent,
    ambiguous: unitInfo.stateDependent,
    error: null,
  };
}

export function validateOfficialUrl(url) {
  if (typeof url !== 'string' || !url.trim()) {
    return { valid: false, reason: 'URL is missing' };
  }
  const trimmed = url.trim();
  if (/^(javascript|data|vbscript):/i.test(trimmed)) {
    return { valid: false, reason: 'Unsafe URL scheme rejected' };
  }
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Malformed URL' };
  }
  if (parsed.protocol !== 'https:') {
    return { valid: false, reason: 'Official government source URL must use HTTPS' };
  }
  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'URLs with embedded credentials are not allowed' };
  }
  if (!OFFICIAL_GOV_HOST_RE.test(parsed.hostname)) {
    return {
      valid: false,
      reason: 'Source URL must point to an official .gov.in or .nic.in domain',
    };
  }
  return { valid: true, normalizedUrl: parsed.toString(), hostname: parsed.hostname };
}

export function validateJurisdictionMetadata(permit) {
  const issues = [];
  if (!permit || typeof permit !== 'object') {
    return { valid: false, issues: ['Permit record is missing'] };
  }
  if (typeof permit.jurisdiction !== 'string' || !permit.jurisdiction.trim()) {
    issues.push('Jurisdiction name is required');
  }
  if (
    typeof permit.stateCode !== 'string' ||
    !/^[A-Z]{2}$/.test(permit.stateCode.trim())
  ) {
    issues.push('Two-letter stateCode is required');
  }
  if (typeof permit.district !== 'string' || !permit.district.trim()) {
    issues.push('District is required');
  }
  if (
    typeof permit.issuingAuthority !== 'string' ||
    !permit.issuingAuthority.trim()
  ) {
    issues.push('Issuing authority is required');
  }
  if (
    (permit.mineralType === 'river_bed_sand' || permit.mineralType === 'ordinary_sand') &&
    (!permit.monsoonClosureRuleText || !String(permit.monsoonClosureRuleText).trim())
  ) {
    issues.push(
      'Jurisdiction-specific monsoon closure reference should be stated as published or marked "Not specified in published extract"'
    );
  }
  return { valid: issues.length === 0, issues };
}

export function validatePermitRecord(permit) {
  const errors = [];
  const warnings = [];
  if (!permit || typeof permit !== 'object') {
    return { valid: false, errors: ['Permit must be an object'], warnings };
  }
  if (!permit.id || typeof permit.id !== 'string') {
    errors.push('Missing permit id');
  }
  if (!permit.leaseName || typeof permit.leaseName !== 'string') {
    errors.push('Missing leaseName');
  }
  if (!MINERAL_TYPES.includes(permit.mineralType)) {
    errors.push(`Unsupported mineralType: ${String(permit.mineralType)}`);
  }
  if (!PERMIT_STATUSES.includes(permit.status)) {
    errors.push(`Unsupported status: ${String(permit.status)}`);
  }

  const jurisdictionCheck = validateJurisdictionMetadata(permit);
  if (!jurisdictionCheck.valid) {
    errors.push(...jurisdictionCheck.issues);
  }

  if (!permit.publishedPeriodText || !String(permit.publishedPeriodText).trim()) {
    errors.push('Verbatim publishedPeriodText is required');
  }
  if (!permit.publishedAreaText || !String(permit.publishedAreaText).trim()) {
    errors.push('Verbatim publishedAreaText is required');
  }

  const start = parseIsoDate(permit.effectiveStart);
  const end = parseIsoDate(permit.effectiveEnd);
  if (permit.effectiveStart && !start) {
    errors.push('Invalid effectiveStart date format (expected YYYY-MM-DD)');
  }
  if (permit.effectiveEnd && !end) {
    errors.push('Invalid effectiveEnd date format (expected YYYY-MM-DD)');
  }
  if (start && end && daysBetween(start, end) < 0) {
    errors.push('effectiveEnd cannot precede effectiveStart');
  }

  const pubDate = parseIsoDate(permit.publicationDate);
  const lastVerified = parseIsoDate(permit.lastVerifiedDate);
  if (!pubDate) {
    warnings.push('Publication date missing or not ISO YYYY-MM-DD');
  }
  if (!lastVerified) {
    warnings.push('Last-verified date missing or not ISO YYYY-MM-DD');
  }

  const sourceCheck = validateOfficialUrl(permit.sourceUrl);
  if (!sourceCheck.valid) {
    errors.push(`Invalid official sourceUrl: ${sourceCheck.reason}`);
  }

  if (Array.isArray(permit.documents)) {
    permit.documents.forEach((doc, index) => {
      if (doc.url) {
        const docUrlCheck = validateOfficialUrl(doc.url);
        if (!docUrlCheck.valid) {
          errors.push(`Document[${index}] invalid URL: ${docUrlCheck.reason}`);
        }
      } else if (doc.availability !== 'missing' && doc.availability !== 'unavailable') {
        warnings.push(`Document[${index}] has no URL and is not marked missing/unavailable`);
      }
    });
  }

  if (Array.isArray(permit.notices)) {
    permit.notices.forEach((notice, index) => {
      if (!NOTICE_TYPES.includes(notice.noticeType)) {
        errors.push(`Notice[${index}] unsupported noticeType: ${String(notice.noticeType)}`);
      }
      if (notice.sourceUrl) {
        const noticeUrlCheck = validateOfficialUrl(notice.sourceUrl);
        if (!noticeUrlCheck.valid) {
          errors.push(`Notice[${index}] invalid sourceUrl: ${noticeUrlCheck.reason}`);
        }
      }
      if (notice.effectiveDate && !parseIsoDate(notice.effectiveDate)) {
        errors.push(`Notice[${index}] invalid effectiveDate`);
      }
      if (notice.publicationDate && !parseIsoDate(notice.publicationDate)) {
        errors.push(`Notice[${index}] invalid publicationDate`);
      }
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

export function normalizePermitRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const schemaVersion = raw.schemaVersion || '0.9.0';
  return {
    ...raw,
    schemaVersion: SCHEMA_VERSION,
    migratedFromVersion: schemaVersion !== SCHEMA_VERSION ? schemaVersion : undefined,
    layer: DATA_LAYERS.OFFICIAL,
    documents: Array.isArray(raw.documents) ? raw.documents : [],
    notices: Array.isArray(raw.notices) ? raw.notices : [],
    boundary: raw.boundary
      ? {
          ...raw.boundary,
          surveyNumbers: Array.isArray(raw.boundary.surveyNumbers)
            ? raw.boundary.surveyNumbers
            : [],
          pillars: Array.isArray(raw.boundary.pillars) ? raw.boundary.pillars : [],
        }
      : {
          riverName: '',
          bank: '',
          reachDescription: '',
          cardinalBounds: {},
          surveyNumbers: [],
          pillars: [],
          bbox: null,
        },
  };
}
