/**
 * @file units.js
 * @description Exact area unit conversion and formatting utilities for comparing
 * industrial estate and plot areas consistently across authorities that publish
 * notices in different units (sqm, sqft, acre, hectare).
 */

export const AREA_UNITS = Object.freeze(['sqm', 'sqft', 'acre', 'hectare']);

/**
 * Conversion factors expressed in square metres (m^2) per 1 unit.
 * - 1 sq ft = 0.09290304 m^2 (exact international foot = 0.3048 m)
 * - 1 acre  = 4046.8564224 m^2 (exact international acre = 43,560 sq ft)
 * - 1 ha    = 10,000 m^2 (exact SI hectare)
 */
export const AREA_UNIT_META = Object.freeze({
  sqm: Object.freeze({
    id: 'sqm',
    label: 'Square metres',
    shortLabel: 'sq m',
    toSqmFactor: 1,
    defaultDecimals: 0,
  }),
  sqft: Object.freeze({
    id: 'sqft',
    label: 'Square feet',
    shortLabel: 'sq ft',
    toSqmFactor: 0.09290304,
    defaultDecimals: 0,
  }),
  acre: Object.freeze({
    id: 'acre',
    label: 'Acres',
    shortLabel: 'acre',
    toSqmFactor: 4046.8564224,
    defaultDecimals: 2,
  }),
  hectare: Object.freeze({
    id: 'hectare',
    label: 'Hectares',
    shortLabel: 'ha',
    toSqmFactor: 10000,
    defaultDecimals: 2,
  }),
});

export const UNIT_ALIASES = Object.freeze({
  sqm: 'sqm',
  'sq m': 'sqm',
  'sq.m': 'sqm',
  'sq. m': 'sqm',
  'm2': 'sqm',
  'm²': 'sqm',
  sqft: 'sqft',
  'sq ft': 'sqft',
  'sq.ft': 'sqft',
  'sq. ft': 'sqft',
  'ft2': 'sqft',
  'ft²': 'sqft',
  acre: 'acre',
  acres: 'acre',
  ac: 'acre',
  hectare: 'hectare',
  hectares: 'hectare',
  ha: 'hectare',
});

/**
 * Normalize a unit label or alias to a canonical unit key.
 * Returns null if unrecognized.
 */
export function normalizeAreaUnit(unit) {
  if (typeof unit !== 'string') return null;
  const cleaned = unit.trim().toLowerCase();
  return UNIT_ALIASES[cleaned] || null;
}

/**
 * Convert an area value from one supported unit to another.
 * Returns null for non-finite, negative, null, or invalid-unit inputs.
 */
export function convertArea(value, fromUnit, toUnit) {
  if (value === null || value === undefined || value === '') return null;
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) return null;

  const from = normalizeAreaUnit(fromUnit);
  const to = normalizeAreaUnit(toUnit);
  if (!from || !to) return null;

  if (from === to) return numeric;
  const inSqm = numeric * AREA_UNIT_META[from].toSqmFactor;
  return inSqm / AREA_UNIT_META[to].toSqmFactor;
}

/**
 * Format an area value with unit suffix and locale-friendly separators.
 * Returns "Not published" when value is null/invalid.
 */
export function formatArea(value, unit, options = {}) {
  const canonical = normalizeAreaUnit(unit);
  if (value === null || value === undefined || value === '' || !canonical) {
    return options.fallback ?? 'Not published';
  }
  const numeric = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric < 0) {
    return options.fallback ?? 'Not published';
  }

  const meta = AREA_UNIT_META[canonical];
  const decimals = Number.isInteger(options.decimals)
    ? options.decimals
    : meta.defaultDecimals;

  const formattedNumber = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals > 0 && numeric > 0 && numeric < 10 ? Math.min(decimals, 2) : 0,
    maximumFractionDigits: decimals,
  }).format(numeric);

  return `${formattedNumber} ${meta.shortLabel}`;
}

/**
 * Format an area range ({ min, max, unit }) in a target display unit while
 * optionally preserving the original published unit string for traceability.
 */
export function formatAreaRange(range, targetUnit = 'sqm') {
  if (!range || !normalizeAreaUnit(range.unit)) {
    return {
      convertedText: 'Not published',
      originalText: 'Not published',
      convertedMin: null,
      convertedMax: null,
      isConverted: false,
      targetUnit: normalizeAreaUnit(targetUnit) || 'sqm',
    };
  }

  const originalUnit = normalizeAreaUnit(range.unit);
  const target = normalizeAreaUnit(targetUnit) || 'sqm';
  const convertedMin = convertArea(range.min, originalUnit, target);
  const convertedMax = convertArea(range.max, originalUnit, target);

  const fmtPair = (lo, hi, u) => {
    if (lo === null && hi === null) return 'Not published';
    if (lo !== null && hi === null) return `From ${formatArea(lo, u)}`;
    if (lo === null && hi !== null) return `Up to ${formatArea(hi, u)}`;
    if (Math.abs(lo - hi) < 1e-9) return formatArea(lo, u);
    const meta = AREA_UNIT_META[u];
    const decimals = meta.defaultDecimals;
    const fmt = new Intl.NumberFormat('en-IN', { maximumFractionDigits: decimals });
    return `${fmt.format(lo)} – ${fmt.format(hi)} ${meta.shortLabel}`;
  };

  return {
    convertedText: fmtPair(convertedMin, convertedMax, target),
    originalText: fmtPair(range.min, range.max, originalUnit),
    convertedMin,
    convertedMax,
    isConverted: originalUnit !== target,
    targetUnit: target,
  };
}
