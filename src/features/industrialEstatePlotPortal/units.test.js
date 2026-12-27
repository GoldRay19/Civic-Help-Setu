import { describe, it, expect } from 'vitest';
import {
  convertArea,
  formatArea,
  formatAreaRange,
  normalizeAreaUnit,
} from './units.js';

describe('area units conversion and formatting', () => {
  it('normalizes unit aliases cleanly and rejects unknown units', () => {
    expect(normalizeAreaUnit('sq m')).toBe('sqm');
    expect(normalizeAreaUnit('m²')).toBe('sqm');
    expect(normalizeAreaUnit('SQ. FT')).toBe('sqft');
    expect(normalizeAreaUnit('acres')).toBe('acre');
    expect(normalizeAreaUnit('ha')).toBe('hectare');
    expect(normalizeAreaUnit('bigha')).toBeNull();
    expect(normalizeAreaUnit(null)).toBeNull();
  });

  it('converts accurately across sqm, sqft, acre, and hectare', () => {
    expect(convertArea(1, 'hectare', 'sqm')).toBeCloseTo(10000, 6);
    expect(convertArea(1, 'acre', 'sqft')).toBeCloseTo(43560, 4);
    expect(convertArea(1, 'acre', 'sqm')).toBeCloseTo(4046.8564224, 5);
    expect(convertArea(10000, 'sqm', 'hectare')).toBeCloseTo(1, 6);
    expect(convertArea(0, 'sqm', 'acre')).toBe(0);
    expect(convertArea(2500, 'sqm', 'sqm')).toBe(2500);
  });

  it('returns null for invalid, negative, or missing area values', () => {
    expect(convertArea(null, 'sqm', 'acre')).toBeNull();
    expect(convertArea(-10, 'sqm', 'acre')).toBeNull();
    expect(convertArea('not-a-number', 'sqm', 'sqft')).toBeNull();
    expect(convertArea(100, 'sqm', 'unknown')).toBeNull();
  });

  it('formats area values and falls back for missing data', () => {
    expect(formatArea(12000, 'sqm')).toBe('12,000 sq m');
    expect(formatArea(2.5, 'acre')).toBe('2.50 acre');
    expect(formatArea(null, 'sqm')).toBe('Not published');
    expect(formatArea(undefined, 'hectare', { fallback: 'Unavailable' })).toBe('Unavailable');
  });

  it('formats area ranges and preserves original published unit metadata', () => {
    const converted = formatAreaRange({ min: 10000, max: 65000, unit: 'sqft' }, 'sqm');
    expect(converted.isConverted).toBe(true);
    expect(converted.originalText).toBe('10,000 – 65,000 sq ft');
    expect(converted.convertedMin).toBeCloseTo(929.0304, 3);
    expect(converted.convertedMax).toBeCloseTo(6038.6976, 3);

    const sameUnit = formatAreaRange({ min: 1000, max: 1000, unit: 'sqm' }, 'sqm');
    expect(sameUnit.isConverted).toBe(false);
    expect(sameUnit.convertedText).toBe('1,000 sq m');

    const missing = formatAreaRange(null, 'sqm');
    expect(missing.convertedText).toBe('Not published');
  });
});
