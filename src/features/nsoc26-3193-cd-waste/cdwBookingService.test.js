import { describe, expect, it } from 'vitest';
import {
  CDW_FACILITY_ROLES,
  CDW_MATERIALS,
  CDW_OFFICIAL_SOURCES,
  createCdwCorrection,
  deduplicateCdwFacilities,
  filterCdwFacilities,
  getCdwFacilityStatus,
  getCdwFeeDisplay,
  getCdwFeeStatus,
  getCdwFacilitySummary,
  getCdwRulesNotice,
  validateCdwBooking,
  validateCdwFacility,
  validateCdwFee,
  validateCdwReceipt,
} from './cdwBookingService';

const validFacility = (overrides = {}) => ({
  id: 'facility-1',
  name: 'Municipal C&D Collection Point',
  operator: 'Example Municipal Corporation',
  roleId: 'collection-point',
  city: 'Ghaziabad',
  state: 'Uttar Pradesh',
  address: 'Sector 10, public collection yard',
  sourceUrl: 'https://municipal.example.gov.in/cdw',
  materials: ['concrete', 'bricks-masonry'],
  status: 'unverified',
  checkedAt: '',
  ...overrides,
});

const validFee = (overrides = {}) => ({
  facilityId: 'facility-1',
  amount: 450,
  currency: 'INR',
  unit: 'per-trip',
  effectiveFrom: '2026-04-01',
  effectiveTo: '2027-03-31',
  sourceUrl: 'https://municipal.example.gov.in/tariff.pdf',
  ...overrides,
});

const validBooking = (overrides = {}) => ({
  date: '2027-01-10',
  facilityId: 'facility-1',
  materialId: 'concrete',
  quantity: 2,
  unit: 'trips',
  address: 'House 10, Sector 10, Ghaziabad',
  contactMethod: 'portal',
  notes: '',
  ...overrides,
});

const validReceipt = (overrides = {}) => ({
  bookingId: 'booking-1',
  handoverDate: '2027-01-10',
  reference: 'CDW-RCPT-2027-01',
  facilityName: 'Municipal C&D Collection Point',
  quantity: 2,
  unit: 'trips',
  ...overrides,
});

describe('current C&D legal framework and source registry', () => {
  it('identifies the Environment (C&D) Waste Management Rules, 2025 as current', () => {
    expect(getCdwRulesNotice()).toContain('2025');
    expect(getCdwRulesNotice()).toContain('1 April 2026');
  });

  it('uses CPCB C&D portal and official MoEFCC Gazette sources', () => {
    const urls = CDW_OFFICIAL_SOURCES.map((source) => source.url);
    expect(urls).toContain('https://cdwm.cpcb.gov.in/');
    expect(urls.some((url) => url.includes('moef.gov.in'))).toBe(true);
    expect(urls.some((url) => url.includes('pib.gov.in'))).toBe(true);
    expect(CDW_OFFICIAL_SOURCES.every((source) => source.checkedAt === '2026-12-28')).toBe(true);
  });

  it('distinguishes collection point, intermediate storage, recycler and authorised operator', () => {
    expect(CDW_FACILITY_ROLES.map((role) => role.id)).toEqual([
      'collection-point',
      'intermediate-storage',
      'processing-facility',
      'authorised-collector',
    ]);
    expect(CDW_FACILITY_ROLES[0].description).toContain('designated place');
  });

  it('separates hazardous, e-waste and battery streams from ordinary C&D material', () => {
    expect(CDW_MATERIALS.find((item) => item.id === 'asbestos-hazardous').label).toContain('separate handling');
    expect(CDW_MATERIALS.find((item) => item.id === 'e-waste-batteries').label).toContain('separate streams');
  });
});

describe('facility candidate directory', () => {
  it('validates complete facility candidates and keeps them unverified by default', () => {
    const result = validateCdwFacility(validFacility());
    expect(result.ok).toBe(true);
    expect(result.facility.status).toBe('unverified');
    expect(result.facility.provenance).toContain('not independently verified');
  });

  it('rejects missing location, unknown role, material and insecure source', () => {
    const result = validateCdwFacility(validFacility({
      roleId: 'private-dumper',
      city: '',
      materials: ['unknown'],
      sourceUrl: 'http://example.com',
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('supported C&D facility role');
    expect(result.errors.join(' ')).toContain('valid city');
    expect(result.errors.join(' ')).toContain('HTTPS');
    expect(result.errors.join(' ')).toContain('material category');
  });

  it('rejects impossible source dates', () => {
    expect(validateCdwFacility(validFacility({ checkedAt: '2026-02-31' })).ok).toBe(false);
  });

  it('does not label a candidate verified without a verification date', () => {
    const result = validateCdwFacility(validFacility({ status: 'verified', checkedAt: '' }));
    expect(result.ok).toBe(true);
    expect(getCdwFacilityStatus(result.facility).status).toBe('unverified');
  });

  it('preserves explicit closed and disputed states', () => {
    expect(getCdwFacilityStatus(validFacility({ status: 'closed' })).status).toBe('closed');
    expect(getCdwFacilityStatus(validFacility({ status: 'disputed' })).status).toBe('disputed');
  });

  it('filters by city, state, role, material, status and query', () => {
    const records = [
      validFacility({ id: 'a', status: 'verified', checkedAt: '2026-12-01' }),
      validFacility({ id: 'b', city: 'Delhi', roleId: 'processing-facility', materials: ['metals'] }),
    ];
    expect(filterCdwFacilities(records, { city: 'Delhi' }).map((item) => item.id)).toEqual(['b']);
    expect(filterCdwFacilities(records, { state: 'Uttar Pradesh' }).map((item) => item.id)).toEqual(['a']);
    expect(filterCdwFacilities(records, { roleId: 'processing-facility' }).map((item) => item.id)).toEqual(['b']);
    expect(filterCdwFacilities(records, { materialId: 'metals' }).map((item) => item.id)).toEqual(['b']);
    expect(filterCdwFacilities(records, { status: 'verified' }).map((item) => item.id)).toEqual(['a']);
    expect(filterCdwFacilities(records, { query: 'Sector 10' }).map((item) => item.id)).toEqual(['a']);
  });

  it('deduplicates the same operator and facility address', () => {
    const a = validFacility({ id: 'a' });
    const b = validFacility({ id: 'b', name: 'Alias name' });
    expect(deduplicateCdwFacilities([a, b])).toHaveLength(1);
  });

  it('summarises verified, unverified and closed candidates', () => {
    const result = getCdwFacilitySummary([
      validFacility({ status: 'verified', checkedAt: '2026-12-01' }),
      validFacility(),
      validFacility({ status: 'closed' }),
    ]);
    expect(result).toEqual({ total: 3, verified: 1, closed: 1, unverified: 1 });
  });
});

describe('fee and quantity-limit records', () => {
  it('requires an official source and effective dates for fee records', () => {
    const result = validateCdwFee(validFee());
    expect(result.ok).toBe(true);
    expect(result.fee.status).toBe('user-entered-unverified');
    expect(result.fee.note).toContain('Confirm this charge');
  });

  it('rejects negative charges, unsupported currency and invalid unit', () => {
    const result = validateCdwFee(validFee({ amount: -1, currency: 'USD', unit: 'per-person' }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('non-negative fee');
    expect(result.errors.join(' ')).toContain('Only INR');
    expect(result.errors.join(' ')).toContain('fee unit');
  });

  it('rejects invalid and reversed effective periods', () => {
    expect(validateCdwFee(validFee({ effectiveFrom: '2026-02-31' })).ok).toBe(false);
    expect(validateCdwFee(validFee({ effectiveFrom: '2027-04-01', effectiveTo: '2027-03-31' })).ok).toBe(false);
  });

  it('does not treat user-entered fees as verified or current', () => {
    const fee = validateCdwFee(validFee()).fee;
    expect(getCdwFeeStatus(fee, '2027-01-01').status).toBe('unverified');
    expect(getCdwFeeDisplay(fee)).toContain('₹450');
  });

  it('detects future and expired schedules when an authority marks a schedule verified', () => {
    const fee = { ...validateCdwFee(validFee()).fee, status: 'verified' };
    expect(getCdwFeeStatus(fee, '2026-03-01').status).toBe('future');
    expect(getCdwFeeStatus(fee, '2027-04-01').status).toBe('expired');
    expect(getCdwFeeStatus(fee, '2027-01-01').status).toBe('current');
  });
});

describe('booking draft and receipt tracker', () => {
  it('creates a booking preparation draft without claiming an actual reservation', () => {
    const result = validateCdwBooking(validBooking());
    expect(result.ok).toBe(true);
    expect(result.booking.status).toBe('draft-not-submitted');
    expect(result.booking.notice).toContain('has not been sent');
  });

  it('rejects invalid dates, materials, quantities, units and contact channels', () => {
    const result = validateCdwBooking(validBooking({
      date: '2027-02-31',
      materialId: 'unknown',
      quantity: 0,
      unit: 'truckloads',
      contactMethod: 'whatsapp',
    }));
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('collection date');
    expect(result.errors.join(' ')).toContain('material category');
    expect(result.errors.join(' ')).toContain('positive estimated quantity');
    expect(result.errors.join(' ')).toContain('quantity unit');
    expect(result.errors.join(' ')).toContain('contact method');
  });

  it('validates handover receipt references and blocks identity details', () => {
    expect(validateCdwReceipt(validReceipt()).ok).toBe(true);
    expect(validateCdwReceipt(validReceipt({ reference: 'Aadhaar 123456789012' })).ok).toBe(false);
    expect(validateCdwReceipt(validReceipt({ handoverDate: '2027-02-31' })).ok).toBe(false);
  });
});

describe('correction workflow', () => {
  it('creates a local correction draft and clearly states that it is not submitted', () => {
    const result = createCdwCorrection({
      facilityName: 'Example Collection Point',
      issueType: 'wrong-location',
      sourceUrl: 'https://municipal.example.gov.in/cdw',
      details: 'The official facility page lists a different public address.',
    });
    expect(result.ok).toBe(true);
    expect(result.draft.status).toBe('draft-not-submitted');
    expect(result.draft.notice).toContain('has not been sent');
  });

  it('rejects unsupported correction reasons and non-HTTPS links', () => {
    const result = createCdwCorrection({
      facilityName: 'Example',
      issueType: 'accusation',
      sourceUrl: 'http://example.com',
      details: 'This description is long enough to be valid.',
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('correction reason');
    expect(result.errors.join(' ')).toContain('HTTPS');
  });
});
