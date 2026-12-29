import { describe, expect, it } from 'vitest';
import {
  escapeCsvCell,
  maskReference,
  redactSensitiveText,
  validateMaskedReference,
  validateOfficialUrl,
} from './privacy.js';
import {
  addDaysToIsoDate,
  daysBetweenIsoDates,
  isValidIsoDate,
  validateApproximateCoordinates,
  validateCaseEntry,
} from './schema.js';

describe('validateOfficialUrl', () => {
  it('accepts allowlisted HTTPS official hosts', () => {
    expect(validateOfficialUrl('https://upbhulekh.gov.in/bhulekh/').valid).toBe(true);
    expect(validateOfficialUrl('https://emojni2.mahabhumi.gov.in/web/login').valid).toBe(true);
    expect(validateOfficialUrl('https://rcms.mp.gov.in').valid).toBe(true);
    expect(validateOfficialUrl('https://svamitva.nic.in').valid).toBe(true);
  });

  it('rejects HTTP, javascript:, credentials, localhost, IP literals, shorteners, and unknown hosts', () => {
    expect(validateOfficialUrl('http://upbhulekh.gov.in').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@upbhulekh.gov.in').valid).toBe(false);
    expect(validateOfficialUrl('https://localhost/bhulekh').valid).toBe(false);
    expect(validateOfficialUrl('https://127.0.0.1/test').valid).toBe(false);
    expect(validateOfficialUrl('https://bit.ly/3xyz').valid).toBe(false);
    expect(validateOfficialUrl('https://unofficial-land-site.example').valid).toBe(false);
    expect(validateOfficialUrl('').valid).toBe(false);
  });
});

describe('redactSensitiveText & reference masking', () => {
  it('redacts Aadhaar-like IDs, PAN, email, UPI, phone, precise GPS, secrets, bank/IFSC, and labeled names', () => {
    const sample =
      'Call 9876543210, aadhaar 2345 6789 0123, PAN ABCDE1234F, mail test@example.org, ' +
      'upi ram@okaxis, gps 26.8467, 80.9462, otp: 912345, a/c 1234567890, owner: Ramesh Kumar.';
    const result = redactSensitiveText(sample);
    expect(result.hadRedactions).toBe(true);
    expect(result.sanitized).toContain('[REDACTED-PHONE]');
    expect(result.sanitized).toContain('[REDACTED-AADHAAR]');
    expect(result.sanitized).toContain('[REDACTED-PAN]');
    expect(result.sanitized).toContain('[REDACTED-EMAIL]');
    expect(result.sanitized).toContain('[REDACTED-UPI]');
    expect(result.sanitized).toContain('[REDACTED-COORDS]');
    expect(result.sanitized).toContain('[REDACTED-SECRET]');
    expect(result.sanitized).toContain('[REDACTED-BANK]');
    expect(result.sanitized).toContain('[REDACTED-PARTY]');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('Ramesh Kumar');
  });

  it('masks references and rejects raw sensitive references', () => {
    expect(maskReference('142/2A')).toBe('***/2A');
    expect(maskReference('AB')).toBe('**');
    expect(validateMaskedReference('DEM-***24').valid).toBe(true);
    expect(validateMaskedReference('123456789').valid).toBe(false);
    expect(validateMaskedReference('9876543210').valid).toBe(false);
  });

  it('neutralizes spreadsheet formula injection (CWE-1236)', () => {
    expect(escapeCsvCell('=cmd|calc')).toBe('"\'=cmd|calc"');
    expect(escapeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(escapeCsvCell('@evil')).toBe('"\'@evil"');
    expect(escapeCsvCell('Plain "note"')).toBe('"Plain ""note"""');
  });
});

describe('schema validators', () => {
  it('validates strict calendar dates and computes offsets', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-31')).toBe(false);
    expect(isValidIsoDate('29-12-2026')).toBe(false);
    expect(daysBetweenIsoDates('2026-12-20', '2026-12-29')).toBe(9);
    expect(addDaysToIsoDate('2026-12-01', 30)).toBe('2026-12-31');
  });

  it('enforces coarse India-bounded approximate coordinates', () => {
    expect(validateApproximateCoordinates('', '').valid).toBe(true);
    expect(validateApproximateCoordinates('26.847', '80.946').valid).toBe(true);
    expect(validateApproximateCoordinates('26.8467', '80.9462').valid).toBe(false);
    expect(validateApproximateCoordinates('51.507', '-0.127').valid).toBe(false);
    expect(validateApproximateCoordinates('26.8', '').valid).toBe(false);
  });

  it('rejects self-certified title or official confirmation flags', () => {
    const result = validateCaseEntry(
      {
        parcelAlias: 'Test Parcel',
        stateCode: 'UP',
        scenarioId: 'request_demarcation',
        stage: 'records_check',
        eventDate: '2026-12-29',
        titleDetermined: true,
        notes: '',
      },
      { validStateCodes: ['UP', 'OTHER'] },
    );
    expect(result.valid).toBe(false);
    expect(result.errors.authority).toBeTruthy();
  });
});
