import { describe, expect, it } from 'vitest';
import {
  detectSensitiveInfo,
  isOfficialGovUrl,
  maskReferenceCode,
  neutralizeCsvCell,
  redactSensitiveInfo,
  sanitizeForLog,
} from './privacy.js';

describe('isOfficialGovUrl', () => {
  it('accepts valid HTTPS .gov.in and .nic.in portals', () => {
    expect(isOfficialGovUrl('https://sra.gov.in/').valid).toBe(true);
    expect(isOfficialGovUrl('https://www.indiacode.nic.in/').valid).toBe(true);
    expect(isOfficialGovUrl('https://mahhsghpc.gov.in/cause-list').valid).toBe(true);
  });

  it('rejects HTTP, credentials, lookalike domains, bare suffixes, and non-gov hosts', () => {
    expect(isOfficialGovUrl('http://sra.gov.in/').valid).toBe(false);
    expect(isOfficialGovUrl('https://user:pass@sra.gov.in/').valid).toBe(false);
    expect(isOfficialGovUrl('https://gov.in/').valid).toBe(false);
    expect(isOfficialGovUrl('https://evil-gov.in/').valid).toBe(false);
    expect(isOfficialGovUrl('https://sra.gov.in.evil.example/').valid).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)').valid).toBe(false);
    expect(isOfficialGovUrl('https://sra.gov.in/\nX-Bad: 1').valid).toBe(false);
  });
});

describe('PII detection and redaction', () => {
  it('detects and redacts Aadhaar, PAN, IFSC, bank, UPI, email, phone, OTP, names, and GPS coordinates', () => {
    const sample =
      'Shri Test Citizen S/o Sample Person, Aadhaar 2345 6789 0123, PAN ABCPE1234F, IFSC SBIN0001234, Bank A/c 12345678901234, test@oksbi, user@example.org, 9876543210, OTP: 482910, 19.0760, 72.8777';
    const categories = detectSensitiveInfo(sample);
    expect(categories).toEqual(
      expect.arrayContaining([
        'personal_name',
        'aadhaar_or_12digit_id',
        'pan',
        'ifsc',
        'bank_account',
        'upi_id',
        'email',
        'phone',
        'credential_or_otp',
        'home_geolocation',
      ]),
    );

    const redacted = redactSensitiveInfo(sample);
    expect(redacted).not.toContain('2345 6789 0123');
    expect(redacted).not.toContain('ABCPE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('12345678901234');
    expect(redacted).not.toContain('test@oksbi');
    expect(redacted).not.toContain('user@example.org');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('19.0760');
    expect(redacted).not.toContain('Shri Test Citizen');
    // Idempotent on second pass
    expect(redactSensitiveInfo(redacted)).toBe(redacted);
  });

  it('masks user-entered reference codes safely', () => {
    expect(maskReferenceCode('SRA-2026-W12-042')).toBe('SRA-****-042');
    expect(maskReferenceCode('ABCD')).toBe('***D');
    expect(maskReferenceCode('AB')).toBe('**');
    expect(maskReferenceCode('2345 6789 0123')).toBe('[AADHAAR-REDACTED]');
    expect(maskReferenceCode('')).toBe('');
  });

  it('neutralizes CSV formula injection prefixes and quotes commas', () => {
    expect(neutralizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(neutralizeCsvCell('+1+2')).toBe("'+1+2");
    expect(neutralizeCsvCell('-10')).toBe("'-10");
    expect(neutralizeCsvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(neutralizeCsvCell('plain, text')).toBe('"plain, text"');
  });

  it('sanitizes nested objects for logging without leaking sensitive keys', () => {
    const clean = sanitizeForLog({
      stage: 'objection',
      phone: '9876543210',
      nested: { otp: '123456', note: 'Email user@example.org for follow-up' },
    });
    expect(clean.stage).toBe('objection');
    expect(clean.phone).toBe('[REDACTED]');
    expect(clean.nested.otp).toBe('[REDACTED]');
    expect(clean.nested.note).toContain('[EMAIL-REDACTED]');
  });
});
