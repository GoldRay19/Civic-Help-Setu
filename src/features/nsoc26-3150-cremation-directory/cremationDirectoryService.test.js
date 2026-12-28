import { describe, expect, it } from 'vitest';
import {
  createFacilityRecord,
  createFeeRecord,
  evaluatePublishedFee,
  getFacilitySourceState,
  validateFacilityRecord,
} from './cremationDirectoryService';

const source = {
  authority: 'Municipal Corporation',
  url: 'https://example.gov.in/memorial-services',
  checkedAt: '2026-12-20',
};

describe('public cremation and burial service directory', () => {
  it('requires official source details before a facility record can be saved', () => {
    expect(validateFacilityRecord({
      name: 'Public Cremation Facility',
      address: 'Municipal service area',
      district: 'Example District',
      services: ['cremation'],
      status: 'unknown',
      source,
    })).toEqual([]);
    expect(validateFacilityRecord({ name: 'Facility', services: [], status: 'invalid', source: null }).length).toBeGreaterThan(0);
  });

  it('stores community-entered records as pending review', () => {
    const result = createFacilityRecord({
      name: 'Public Burial Ground',
      address: 'Municipal locality',
      district: 'Example District',
      services: ['burial'],
      status: 'unknown',
      source,
    }, 'facility-1');
    expect(result.ok).toBe(true);
    expect(result.record.reviewState).toBe('pending-review');
    expect(result.record.origin).toBe('community-entered-official-source');
  });

  it('flags old source dates and future verification dates', () => {
    expect(getFacilitySourceState(null).status).toBe('unknown');
    expect(getFacilitySourceState({ ...source, checkedAt: '2020-01-01' }).status).toBe('stale');
    expect(getFacilitySourceState({ ...source, checkedAt: '2030-01-01' }).status).toBe('invalid');
  });

  it('requires fee currency, unit, effective date and source', () => {
    expect(createFeeRecord({ amount: 200, currency: 'INR', unit: 'per service', effectiveFrom: '2026-04-01', sourceUrl: source.url, sourceCheckedAt: source.checkedAt }).ok).toBe(true);
    expect(createFeeRecord({ amount: 200, currency: 'INR' }).ok).toBe(false);
  });

  it('distinguishes current, stale and out-of-range notified fee records', () => {
    const fee = {
      amount: 200,
      currency: 'INR',
      unit: 'per service',
      effectiveFrom: '2026-04-01',
      effectiveTo: '2027-03-31',
      sourceUrl: source.url,
      sourceCheckedAt: '2026-12-20',
    };
    expect(evaluatePublishedFee(fee, '2026-12-28').status).toBe('current');
    expect(evaluatePublishedFee(fee, '2028-01-01').status).toBe('out-of-range');
    expect(evaluatePublishedFee({ ...fee, sourceCheckedAt: '2020-01-01' }, '2026-12-28').status).toBe('stale');
  });
});
