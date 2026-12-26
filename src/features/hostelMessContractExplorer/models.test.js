import { describe, expect, it } from 'vitest';
import {
  PROVENANCE,
  detectForbiddenKeys,
  isOfficialSourceUrl,
  matchJurisdiction,
  validateDatasetIntegrity,
} from './models.js';
import { HOSTEL_MESS_DATASET } from './dataset.js';

describe('hostelMessContractExplorer models & data integrity', () => {
  it('passes full referential, provenance, checksum, and zero-PII integrity checks', () => {
    const result = validateDatasetIntegrity(HOSTEL_MESS_DATASET);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);
  });

  it('never exposes student identities or unsupported certification verdict keys', () => {
    expect(detectForbiddenKeys(HOSTEL_MESS_DATASET)).toEqual([]);
  });

  it('keeps community reports distinct and non-official', () => {
    expect(HOSTEL_MESS_DATASET.communityReports.length).toBeGreaterThan(0);
    HOSTEL_MESS_DATASET.communityReports.forEach((report) => {
      expect(report.provenance).toBe(PROVENANCE.COMMUNITY);
      expect(report.isOfficialFinding).toBe(false);
    });
  });

  it('validates official government HTTPS domains strictly', () => {
    expect(isOfficialSourceUrl('https://swd.karnataka.gov.in/')).toBe(true);
    expect(isOfficialSourceUrl('https://jansunwai.up.nic.in/')).toBe(true);
    expect(isOfficialSourceUrl('http://swd.karnataka.gov.in/')).toBe(false);
    expect(isOfficialSourceUrl('https://unofficial.example.com/')).toBe(false);
  });

  it('detects broken cross-references and forbidden PII fields', () => {
    const corrupted = {
      ...HOSTEL_MESS_DATASET,
      contracts: [
        ...HOSTEL_MESS_DATASET.contracts,
        {
          id: 'ctr-bad',
          assetId: 'asset-does-not-exist',
          authorityId: 'auth-ka-swd',
          reportingPeriodId: '2026-Q4',
          documentIds: ['doc-missing'],
          provenance: PROVENANCE.OFFICIAL,
          studentName: 'Should Fail',
        },
      ],
    };
    const result = validateDatasetIntegrity(corrupted);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('asset-does-not-exist'))).toBe(true);
    expect(result.errors.some((e) => e.includes('doc-missing'))).toBe(true);
    expect(result.errors.some((e) => e.includes('studentName'))).toBe(true);
  });

  it('matches jurisdictions accurately across state, district, block, and programme', () => {
    const target = {
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      block: 'Yelahanka',
      programmeType: 'post_matric_sc',
    };
    const exact = matchJurisdiction(target, {
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      block: 'Yelahanka',
      programmeType: 'post_matric_sc',
    });
    expect(exact.matched).toBe(true);
    expect(exact.scope).toBe('block');
    expect(exact.score).toBe(100);

    const wrongDistrict = matchJurisdiction(target, {
      state: 'Karnataka',
      district: 'Mysuru',
    });
    expect(wrongDistrict.matched).toBe(false);
    expect(wrongDistrict.scope).toBe('district_mismatch');

    const wrongState = matchJurisdiction(target, {
      state: 'Maharashtra',
    });
    expect(wrongState.matched).toBe(false);
    expect(wrongState.scope).toBe('state_mismatch');

    const wrongProgramme = matchJurisdiction(target, {
      state: 'Karnataka',
      programmeType: 'polytechnic_iti',
    });
    expect(wrongProgramme.matched).toBe(false);
    expect(wrongProgramme.scope).toBe('programme_mismatch');
  });
});
