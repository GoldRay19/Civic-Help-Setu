import { describe, expect, it } from 'vitest';
import {
  csvSafeCell,
  detectCredentialOrUploadPrompt,
  detectSensitiveData,
  redactSensitiveText,
  safeOfficialHttpsUrl,
  stripForbiddenKeys,
  validateMaskedCaseReference,
} from './privacy.js';
import {
  validateCaseRecord,
  validateCommunityReport,
  validateJurisdictionConfigOverride,
} from './schema.js';
import {
  INITIAL_CASES,
  INITIAL_COMMUNITY_REPORTS,
  OFFICIAL_SOURCES,
} from './catalog.js';

describe('privacy guards & official URL allowlist', () => {
  it('allows only allowlisted HTTPS official board/gov URLs', () => {
    expect(safeOfficialHttpsUrl('https://cbseit.in/cbse/web/dads/List.aspx')).toBe(
      'https://cbseit.in/cbse/web/dads/List.aspx',
    );
    expect(safeOfficialHttpsUrl('https://www.digilocker.gov.in/')).toBe(
      'https://www.digilocker.gov.in/',
    );
    expect(safeOfficialHttpsUrl('http://www.cbse.gov.in/')).toBeNull();
    expect(safeOfficialHttpsUrl('https://evil.example.com/cbse')).toBeNull();
    expect(safeOfficialHttpsUrl('javascript:alert(1)')).toBeNull();
    expect(safeOfficialHttpsUrl('https://user:pass@www.cbse.gov.in/')).toBeNull();
  });

  it('keeps every catalog official source URL allowlisted and HTTPS', () => {
    OFFICIAL_SOURCES.forEach((source) => {
      expect(safeOfficialHttpsUrl(source.url)).not.toBeNull();
    });
  });

  it('blocks credential, OTP, bank, and document-upload prompts', () => {
    const blocked = detectCredentialOrUploadPrompt(
      'Please share DigiLocker PIN and upload scan of marksheet',
    );
    expect(blocked.blocked).toBe(true);
    expect(blocked.matches.length).toBeGreaterThanOrEqual(2);

    const safe = detectCredentialOrUploadPrompt(
      'Confirm whether school forwarding is required at divisional board',
    );
    expect(safe.blocked).toBe(false);
  });

  it('detects and redacts Aadhaar, PAN, emails, phones, DOBs, and roll/serial IDs', () => {
    const sample =
      'Call 9876543210 or mail test@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, Roll No: 1234567, DOB 15/08/2004.';
    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitiveData).toBe(true);
    expect(detected.categories).toEqual(
      expect.arrayContaining([
        'aadhaar_like',
        'pan_like',
        'email',
        'phone',
        'roll_or_certificate_id',
        'date_of_birth',
      ]),
    );
    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('test@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('15/08/2004');
  });

  it('validates masked case references and rejects personal IDs', () => {
    expect(validateMaskedCaseReference('pec-cbse-2026-09')).toEqual({
      valid: true,
      normalized: 'PEC-CBSE-2026-09',
      error: '',
    });
    expect(validateMaskedCaseReference('123456789012').valid).toBe(false);
    expect(validateMaskedCaseReference('ABCDE1234F').valid).toBe(false);
    expect(validateMaskedCaseReference('BAD REF').valid).toBe(false);
  });

  it('neutralizes CSV spreadsheet formula injection (CWE-1236)', () => {
    expect(csvSafeCell('=CMD|"/C calc"!A0')).toBe('"\'=CMD|""/C calc""!A0"');
    expect(csvSafeCell('+1+1')).toBe('"\'+1+1"');
    expect(csvSafeCell('-SUM(A1)')).toBe('"\'-SUM(A1)"');
    expect(csvSafeCell('@evil')).toBe('"\'@evil"');
    expect(csvSafeCell('Safe text')).toBe('"Safe text"');
  });

  it('strips prototype-pollution keys recursively', () => {
    const dirty = JSON.parse('{"a":1,"__proto__":{"polluted":true},"nested":{"constructor":"x","ok":2}}');
    const clean = stripForbiddenKeys(dirty);
    expect(Object.prototype.hasOwnProperty.call(clean, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(clean.nested, 'constructor')).toBe(false);
    expect(clean.nested.ok).toBe(2);
  });
});

describe('schema invariants', () => {
  it('validates all initial sample cases and enforces officiallyConfirmed === false', () => {
    INITIAL_CASES.forEach((item) => {
      expect(validateCaseRecord(item)).toEqual({ valid: true, errors: [] });
    });
    const invalid = { ...INITIAL_CASES[0], officiallyConfirmed: true };
    expect(validateCaseRecord(invalid).valid).toBe(false);
  });

  it('validates all initial community reports and enforces strict non-official separation', () => {
    INITIAL_COMMUNITY_REPORTS.forEach((report) => {
      expect(validateCommunityReport(report)).toEqual({ valid: true, errors: [] });
    });
    expect(
      validateCommunityReport({ ...INITIAL_COMMUNITY_REPORTS[0], isOfficial: true }).valid,
    ).toBe(false);
    expect(
      validateCommunityReport({
        ...INITIAL_COMMUNITY_REPORTS[0],
        officiallyConfirmed: true,
      }).valid,
    ).toBe(false);
  });

  it('validates jurisdiction override bounds', () => {
    expect(
      validateJurisdictionConfigOverride({
        freshnessWindowDays: 60,
        expectedProcessingMinDays: 10,
        expectedProcessingMaxDays: 30,
        customVerifiedDate: '2026-12-20',
      }).valid,
    ).toBe(true);
    expect(
      validateJurisdictionConfigOverride({
        expectedProcessingMinDays: 40,
        expectedProcessingMaxDays: 20,
      }).valid,
    ).toBe(false);
    expect(
      validateJurisdictionConfigOverride({ freshnessWindowDays: 5 }).valid,
    ).toBe(false);
  });
});
