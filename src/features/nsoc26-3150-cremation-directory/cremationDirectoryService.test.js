import { describe, expect, it } from 'vitest';
import {
  createFacilityRecord,
  createFeeRecord,
  evaluatePublishedFee,
  getFacilityFeeNote,
  getFacilityRecordLabel,
  getFacilitySourceState,
  getMcdClosureNoticeState,
  getMcdFacilityAvailabilityState,
  MCD_ACCESSIBILITY_POLICY,
  MCD_DOCUMENT_NOTE,
  MCD_FEE_POLICY,
  MCD_FACILITY_SOURCE,
  MCD_OFFICIAL_CLOSURE_NOTICES,
  MCD_OFFICIAL_CONTACT,
  MCD_OFFICIAL_FACILITY_RECORDS,
  readCremationWorkspace,
  SERVICE_TYPES,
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

  it('preloads a source-linked official MCD directory with historical-data labels', () => {
    const workspace = readCremationWorkspace({ getItem: () => null });
    expect(workspace.facilities.length).toBe(41);
    expect(workspace.facilities.every((facility) => facility.origin === 'official-mcd-seed')).toBe(true);
    expect(workspace.facilities.every((facility) => facility.status === 'unknown')).toBe(true);
    expect(getFacilityRecordLabel(workspace.facilities[0])).toContain('historical list');
    expect(getFacilitySourceState(workspace.facilities[0].source).status).toBe('stale');
  });

  it('covers the SDMC list service categories including CNG and infant burial', () => {
    expect(SERVICE_TYPES.some((item) => item.value === 'cng-cremation')).toBe(true);
    expect(SERVICE_TYPES.some((item) => item.value === 'infant-burial')).toBe(true);
    expect(MCD_OFFICIAL_FACILITY_RECORDS.some((item) => item.services.includes('cng-cremation'))).toBe(true);
    expect(MCD_OFFICIAL_FACILITY_RECORDS.some((item) => item.services.includes('infant-burial'))).toBe(true);
    expect(MCD_OFFICIAL_FACILITY_RECORDS.some((item) => item.district === 'Najafgarh Zone')).toBe(true);
  });

  it('does not invent online fee amounts or effective dates for MCD facilities', () => {
    const facility = MCD_OFFICIAL_FACILITY_RECORDS[0];
    expect(facility.fees).toEqual([]);
    expect(getFacilityFeeNote(facility)).toContain('No current amount');
    expect(MCD_FEE_POLICY).toContain('not published');
    expect(MCD_FACILITY_SOURCE.feePolicyPublishedAt).toBe('2025-04-21');
  });

  it('shows MCD-wide contact without claiming a facility direct or after-hours number', () => {
    expect(MCD_OFFICIAL_CONTACT.phone).toBe('155305');
    expect(MCD_OFFICIAL_CONTACT.label).toContain('authority-wide');
    expect(MCD_OFFICIAL_FACILITY_RECORDS[0].afterHoursContact).toBe('');
  });

  it('states accessibility obligations without claiming site-level verification', () => {
    expect(MCD_ACCESSIBILITY_POLICY).toContain('not confirmation that every listed facility');
    expect(MCD_OFFICIAL_FACILITY_RECORDS[0].accessibility).toContain('Site-level availability');
  });

  it('distinguishes death-registration documents from facility-entry requirements', () => {
    expect(MCD_DOCUMENT_NOTE).toContain('not a universal facility-entry checklist');
    expect(MCD_OFFICIAL_FACILITY_RECORDS[0].documents).toContain('confirm facility requirements');
  });

  it('never treats absent closure notices or missing slot timestamps as proof of availability', () => {
    expect(MCD_OFFICIAL_CLOSURE_NOTICES.notices).toEqual([]);
    expect(getMcdClosureNoticeState().status).toBe('unknown');
    expect(getMcdFacilityAvailabilityState(MCD_OFFICIAL_FACILITY_RECORDS[0]).status).toBe('unknown');
    expect(getMcdFacilityAvailabilityState(MCD_OFFICIAL_FACILITY_RECORDS[0]).detail).toContain('Do not assume');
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
