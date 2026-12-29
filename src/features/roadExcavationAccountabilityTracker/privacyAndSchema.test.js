// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import {
  ILLUSTRATIVE_FIELD_REPORTS,
  ILLUSTRATIVE_PERMIT_RECORDS,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  redactSensitiveText,
  sanitizeCsvCell,
  validateMaskedRef,
  validateOfficialUrl,
} from './privacy.js';
import {
  isValidIsoDate,
  RECORD_ORIGIN_TYPES,
  validateFieldReportSchema,
  validatePermitRecordSchema,
} from './schema.js';
import {
  clearTrackerState,
  loadTrackerState,
  saveTrackerState,
  STORAGE_KEY,
} from './storage.js';

afterEach(() => {
  window.localStorage.clear();
  clearTrackerState();
});

describe('validateOfficialUrl', () => {
  it('accepts every URL present in OFFICIAL_SOURCES', () => {
    for (const source of OFFICIAL_SOURCES) {
      const result = validateOfficialUrl(source.url);
      expect(result.valid).toBe(true);
    }
  });

  it('blocks http, credentials, localhost, IP literals, shorteners, and unknown domains', () => {
    expect(validateOfficialUrl('http://morth.nic.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@morth.nic.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://localhost/admin').valid).toBe(false);
    expect(validateOfficialUrl('https://127.0.0.1/').valid).toBe(false);
    expect(validateOfficialUrl('https://bit.ly/3xyz').valid).toBe(false);
    expect(validateOfficialUrl('https://fake-gov-portal.example/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
  });
});

describe('redactSensitiveText & validateMaskedRef', () => {
  it('redacts emails, Aadhaar, PAN, IFSC, phones, precise GPS, and labeled names', () => {
    const sample =
      'Email test@example.com Aadhaar 2345 6789 0123 PAN ABCDE1234F IFSC HDFC0001234 ' +
      'phone 9876543210 gps 19.07601, 72.87771 contractor: Ramesh Kumar';
    const res = redactSensitiveText(sample);
    expect(res.redacted).toBe(true);
    expect(res.sanitized).toContain('[REDACTED-EMAIL]');
    expect(res.sanitized).toContain('[REDACTED-ID]');
    expect(res.sanitized).toContain('[REDACTED-PAN]');
    expect(res.sanitized).toContain('[REDACTED-IFSC]');
    expect(res.sanitized).toContain('[REDACTED-PHONE]');
    expect(res.sanitized).toContain('[REDACTED-GPS]');
    expect(res.sanitized).toContain('contractor: [REDACTED-NAME]');
  });

  it('rejects raw phone/Aadhaar, emails, and PAN inside masked references', () => {
    expect(validateMaskedRef('RD-WARD12-XX41').valid).toBe(true);
    expect(validateMaskedRef('9876543210').valid).toBe(false);
    expect(validateMaskedRef('user@example.com').valid).toBe(false);
    expect(validateMaskedRef('ABCDE1234F').valid).toBe(false);
  });

  it('neutralizes CSV formula injection prefixes', () => {
    expect(sanitizeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(sanitizeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(sanitizeCsvCell('-cmd')).toBe(`"'-cmd"`);
    expect(sanitizeCsvCell('Normal text')).toBe('"Normal text"');
  });
});

describe('schema validation', () => {
  it('rejects impossible calendar dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
  });

  it('validates all catalog illustrative permit records and field reports', () => {
    for (const rec of ILLUSTRATIVE_PERMIT_RECORDS) {
      expect(validatePermitRecordSchema(rec).valid).toBe(true);
    }
    for (const rep of ILLUSTRATIVE_FIELD_REPORTS) {
      expect(validateFieldReportSchema(rep).valid).toBe(true);
    }
  });

  it('blocks forbidden PII keys and prevents unverified/demo records from claiming verified', () => {
    const badPii = validatePermitRecordSchema({
      id: 'BAD-1',
      dataOrigin: RECORD_ORIGIN_TYPES.OFFICIAL_REFERENCE,
      verificationStatus: 'verified',
      authorityTier: 'municipal',
      contractorPhone: '9876543210',
    });
    expect(badPii.valid).toBe(false);

    const badSelfVerify = validatePermitRecordSchema({
      id: 'BAD-2',
      dataOrigin: RECORD_ORIGIN_TYPES.USER_SUBMITTED,
      verificationStatus: 'verified',
      authorityTier: 'municipal',
    });
    expect(badSelfVerify.valid).toBe(false);

    const badDateOrder = validatePermitRecordSchema({
      id: 'BAD-3',
      dataOrigin: RECORD_ORIGIN_TYPES.ILLUSTRATIVE_DEMO,
      verificationStatus: 'partial',
      authorityTier: 'municipal',
      excavationStartDate: '2026-12-10',
      excavationEndDate: '2026-12-05',
    });
    expect(badDateOrder.valid).toBe(false);
  });
});

describe('storage persistence & recovery', () => {
  it('saves, reloads, and locks user reports to unverified', () => {
    saveTrackerState({
      userReports: [
        {
          id: 'RPT-1',
          maskedRef: 'RD-W12-XX1',
          linkedPermitId: null,
          jurisdictionId: 'MH-BMC',
          stateCode: 'MH',
          utilityTypeId: 'water_supply',
          reportedStageId: 'stage_5_restoration',
          observedDate: '2026-12-28',
          barriersPresent: false,
          surfaceCondition: 'Uneven patch',
          summary: 'Call 9876543210 for repair',
          dataOrigin: RECORD_ORIGIN_TYPES.OFFICIAL_REFERENCE, // spoof attempt
          verificationStatus: 'verified', // spoof attempt
        },
      ],
      conflictStates: {},
      auditLog: [],
      checkedDocs: ['doc_custodian'],
    });

    const loaded = loadTrackerState();
    expect(loaded.recoveredFromCorruption).toBe(false);
    expect(loaded.state.userReports).toHaveLength(1);
    expect(loaded.state.userReports[0].dataOrigin).toBe(RECORD_ORIGIN_TYPES.USER_SUBMITTED);
    expect(loaded.state.userReports[0].verificationStatus).toBe('unverified');
    expect(loaded.state.userReports[0].summary).toContain('[REDACTED-PHONE]');
    expect(loaded.state.checkedDocs).toContain('doc_custodian');
  });

  it('recovers safely from corrupted JSON and tampered audit chains', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const recovered = loadTrackerState();
    expect(recovered.recoveredFromCorruption).toBe(true);
    expect(recovered.state.userReports).toEqual([]);

    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        userReports: [],
        conflictStates: {},
        auditLog: [{ seq: 1, previousHash: 'bad', entryHash: 'tampered' }],
        checkedDocs: [],
      }),
    );
    const tampered = loadTrackerState();
    expect(tampered.recoveredFromCorruption).toBe(true);
    expect(tampered.state.auditLog).toEqual([]);
  });
});
