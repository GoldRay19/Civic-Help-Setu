import { describe, expect, it } from 'vitest';
import { PROJECTS } from './dataset.js';
import {
  assertNoComplianceAssertion,
  convertAreaFromHectares,
  convertCapacityFromMw,
  evaluateFreshness,
  getJurisdictionProfile,
  isStrictIsoDate,
  normalizeAreaToHectares,
  normalizeCapacityToMw,
  validateLeaseDisclosure,
  validateProjectRecord,
  validateSourceRecord,
} from './models.js';

describe('models — dates, freshness boundaries, and jurisdiction rules (#6209)', () => {
  it('validates strict ISO dates including leap years', () => {
    expect(isStrictIsoDate('2024-02-29')).toBe(true);
    expect(isStrictIsoDate('2026-02-29')).toBe(false);
    expect(isStrictIsoDate('2026-13-01')).toBe(false);
    expect(isStrictIsoDate('2026-04-31')).toBe(false);
    expect(isStrictIsoDate('27-12-2026')).toBe(false);
    expect(isStrictIsoDate('')).toBe(false);
  });

  it('handles exact freshness threshold boundaries (90d, 91d, 180d, 181d, future, invalid)', () => {
    expect(evaluateFreshness('2026-09-28', '2026-12-27').state).toBe('fresh'); // 90 days
    expect(evaluateFreshness('2026-09-27', '2026-12-27').state).toBe('aging'); // 91 days
    expect(evaluateFreshness('2026-06-30', '2026-12-27').state).toBe('aging'); // 180 days
    expect(evaluateFreshness('2026-06-29', '2026-12-27').state).toBe('stale'); // 181 days
    expect(evaluateFreshness('2027-01-01', '2026-12-27').state).toBe('future_date');
    expect(evaluateFreshness('bad-date', '2026-12-27').state).toBe('invalid_date');
  });

  it('returns jurisdiction-specific metadata and safe national fallback', () => {
    const rj = getJurisdictionProfile('IN-RJ');
    expect(rj.isFallback).toBe(false);
    expect(rj.landUnitWarning).toMatch(/bigha/i);

    const tn = getJurisdictionProfile('IN-TN');
    expect(tn.isFallback).toBe(false);
    expect(tn.landUnitWarning).toMatch(/cent|ground/i);

    const unknown = getJurisdictionProfile('IN-XX');
    expect(unknown.isFallback).toBe(true);
    expect(unknown.code).toBe('IN-NATIONAL');
    expect(unknown.requestedCode).toBe('IN-XX');
  });
});

describe('models — unit normalization and disclosure guards (#6209)', () => {
  it('converts standard area and capacity units and refuses ambiguous local units', () => {
    expect(normalizeAreaToHectares(100, 'hectares').value).toBe(100);
    expect(normalizeAreaToHectares(247.105381467, 'acres').value).toBe(100);
    expect(normalizeAreaToHectares(2.5, 'sq_km').value).toBe(250);

    const bigha = normalizeAreaToHectares(40, 'bigha');
    expect(bigha.convertible).toBe(false);
    expect(bigha.value).toBeNull();
    expect(bigha.reason).toMatch(/regionally|unsupported/i);

    expect(convertAreaFromHectares(100, 'acres')).toBeCloseTo(247.11, 2);
    expect(convertAreaFromHectares(100, 'km2')).toBe(1);

    expect(normalizeCapacityToMw(5000, 'kW').value).toBe(5);
    expect(normalizeCapacityToMw(0.5, 'GW').value).toBe(500);
    expect(convertCapacityFromMw(12, 'kW')).toBe(12000);
  });

  it('rejects unsafe URLs and inconsistent dates in source records', () => {
    const unsafe = validateSourceRecord({
      jurisdiction: 'IN-RJ',
      sourceUrl: 'javascript:alert(1)',
      publicationDate: '2026-06-01',
      effectiveDate: '2026-05-01',
      lastVerifiedDate: '2026-04-01',
      version: 'v1.0',
      verificationStatus: 'illustrative_reference',
      status: 'current',
    });
    expect(unsafe.valid).toBe(false);
    expect(unsafe.errors.some((e) => e.includes('sourceUrl'))).toBe(true);
    expect(unsafe.errors.some((e) => e.includes('lastVerifiedDate'))).toBe(true);
    expect(unsafe.warnings.some((w) => w.includes('retrospective'))).toBe(true);
  });

  it('enforces lease disclosure boundaries (no fabricated numbers when undisclosed)', () => {
    const bad = validateLeaseDisclosure({
      disclosureStatus: 'not_disclosed',
      termYears: 25,
      annualPaymentInr: 0,
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors).toHaveLength(2);

    const good = validateLeaseDisclosure({
      disclosureStatus: 'not_disclosed',
      termYears: null,
      annualPaymentInr: null,
    });
    expect(good.valid).toBe(true);

    const badDates = validateLeaseDisclosure({
      disclosureStatus: 'disclosed',
      termYears: 25,
      annualPaymentInr: 10000,
      leaseStartDate: '2030-01-01',
      leaseEndDate: '2029-12-31',
    });
    expect(badDates.valid).toBe(false);
  });

  it('blocks independent compliance assertions across keys and text', () => {
    expect(() => assertNoComplianceAssertion({ isCompliant: true })).toThrow(/compliance/i);
    expect(() =>
      assertNoComplianceAssertion({ status: 'Project is verified compliant with EC.' })
    ).toThrow(/compliance/i);
    expect(assertNoComplianceAssertion({ status: 'Not independently verified' })).toBe(true);
  });

  it('validates every project in the default catalog cleanly', () => {
    for (const project of PROJECTS) {
      const result = validateProjectRecord(project, '2026-12-27');
      expect(result.valid, `${project.id}: ${result.errors.join('; ')}`).toBe(true);
    }
  });
});
