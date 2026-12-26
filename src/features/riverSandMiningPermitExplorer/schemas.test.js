import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  normalizePermitRecord,
  parseIsoDate,
  parsePublishedArea,
  validateJurisdictionMetadata,
  validateOfficialUrl,
  validatePermitRecord,
} from './schemas.js';
import { INITIAL_PERMITS } from './catalog.js';

describe('schemas: date parsing & boundaries', () => {
  it('accepts valid ISO calendar dates including leap years and rejects impossible dates', () => {
    expect(parseIsoDate('2024-02-29')).toBe('2024-02-29');
    expect(parseIsoDate('2026-12-26')).toBe('2026-12-26');
    expect(parseIsoDate('2026-02-29')).toBeNull();
    expect(parseIsoDate('2026-02-30')).toBeNull();
    expect(parseIsoDate('2026-13-01')).toBeNull();
    expect(parseIsoDate('26-12-2026')).toBeNull();
  });

  it('computes exact UTC day differences across DST and year boundaries', () => {
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
    expect(daysBetween('2025-12-31', '2026-01-01')).toBe(1);
    expect(daysBetween('2026-09-30', '2026-12-26')).toBe(87);
    expect(daysBetween('2026-05-10', '2026-05-01')).toBe(-9);
    expect(daysBetween('bad', '2026-05-01')).toBeNull();
  });
});

describe('schemas: published area parsing', () => {
  it('parses standard metric and acre units while preserving verbatim raw text', () => {
    const ha = parsePublishedArea('4.10 hectares');
    expect(ha.raw).toBe('4.10 hectares');
    expect(ha.canonicalUnit).toBe('hectare');
    expect(ha.hectares).toBe(4.1);
    expect(ha.stateDependent).toBe(false);

    const sqm = parsePublishedArea('41,000 sq m');
    expect(sqm.canonicalUnit).toBe('sq_m');
    expect(sqm.hectares).toBe(4.1);

    const acre = parsePublishedArea('10.20 acres');
    expect(acre.canonicalUnit).toBe('acre');
    expect(acre.hectares).toBeCloseTo(4.127794, 4);
  });

  it('flags state-dependent traditional units without inventing conversion factors', () => {
    const bigha = parsePublishedArea('11.5 bigha');
    expect(bigha.stateDependent).toBe(true);
    expect(bigha.hectares).toBeNull();
    expect(bigha.ambiguous).toBe(true);

    const guntha = parsePublishedArea('14 gunthas');
    expect(guntha.stateDependent).toBe(true);
    expect(guntha.hectares).toBeNull();
  });

  it('rejects missing or non-positive area values cleanly', () => {
    expect(parsePublishedArea('').ambiguous).toBe(true);
    expect(parsePublishedArea('0 hectares').ambiguous).toBe(true);
    expect(parsePublishedArea('approx riverside strip').ambiguous).toBe(true);
  });
});

describe('schemas: official URL and jurisdiction validation', () => {
  it('accepts HTTPS .gov.in and .nic.in URLs and rejects unsafe or non-official domains', () => {
    expect(validateOfficialUrl('https://mahakhanij.maharashtra.gov.in/sample').valid).toBe(true);
    expect(validateOfficialUrl('https://district.nic.in/notice.pdf').valid).toBe(true);
    expect(validateOfficialUrl('http://mahakhanij.maharashtra.gov.in/sample').valid).toBe(false);
    expect(validateOfficialUrl('https://example.com/notice.pdf').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@mahakhanij.maharashtra.gov.in/a').valid).toBe(false);
    expect(validateOfficialUrl('https://gov.in/foo').valid).toBe(false);
  });

  it('validates all bundled catalog permits and flags missing jurisdiction metadata', () => {
    INITIAL_PERMITS.forEach((permit) => {
      const result = validatePermitRecord(permit);
      expect(result.valid, `${permit.id}: ${result.errors.join(', ')}`).toBe(true);
    });

    const bad = validateJurisdictionMetadata({
      jurisdiction: '',
      stateCode: 'IND',
      district: '',
      issuingAuthority: '',
      mineralType: 'river_bed_sand',
    });
    expect(bad.valid).toBe(false);
    expect(bad.issues.length).toBeGreaterThanOrEqual(4);
  });

  it('rejects inverted permit date windows and normalizes legacy 0.9.0 records', () => {
    const inverted = validatePermitRecord({
      ...INITIAL_PERMITS[0],
      effectiveStart: '2026-10-01',
      effectiveEnd: '2026-09-01',
    });
    expect(inverted.valid).toBe(false);
    expect(inverted.errors.some((e) => e.includes('effectiveEnd'))).toBe(true);

    const migrated = normalizePermitRecord({
      ...INITIAL_PERMITS[0],
      schemaVersion: '0.9.0',
    });
    expect(migrated.schemaVersion).toBe('1.0.0');
    expect(migrated.migratedFromVersion).toBe('0.9.0');
    expect(migrated.layer).toBe('official_record');
  });
});
