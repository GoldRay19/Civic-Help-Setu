import { describe, expect, it } from 'vitest';
import {
  isAllowedOfficialUrl,
  neutralizeCsvCell,
  redactSensitiveText,
  sanitizePlainText,
  validateMaskedWorkRef,
  validateOfficialUrlField,
} from './privacy.js';
import {
  isIsoDate,
  validateCommunityReportInput,
  validateCorrectionDraftInput,
  validateDocumentPacket,
  validateSourceRecord,
} from './schema.js';

describe('privacy safeguards (#7494)', () => {
  it('allows only HTTPS URLs on allowlisted official .gov.in / .nic.in hosts', () => {
    expect(isAllowedOfficialUrl('https://egramswaraj.gov.in/')).toBe(true);
    expect(isAllowedOfficialUrl('https://mnregaweb4.nic.in/netnrega/SocialAudit/SA_Reports.aspx?lcheck=eng')).toBe(true);
    expect(isAllowedOfficialUrl('https://sub.auditonline.gov.in/report')).toBe(true);

    expect(isAllowedOfficialUrl('http://egramswaraj.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://user:pass@egramswaraj.gov.in/')).toBe(false);
    expect(isAllowedOfficialUrl('https://localhost/admin')).toBe(false);
    expect(isAllowedOfficialUrl('https://127.0.0.1/')).toBe(false);
    expect(isAllowedOfficialUrl('https://bit.ly/3abc123')).toBe(false);
    expect(isAllowedOfficialUrl('https://evil.example.com/egramswaraj.gov.in')).toBe(false);
    expect(isAllowedOfficialUrl('javascript:alert(1)')).toBe(false);

    expect(validateOfficialUrlField(null).valid).toBe(true);
    expect(validateOfficialUrlField('https://example.org').valid).toBe(false);
  });

  it('redacts Aadhaar, PAN, phone, email, UPI, IFSC, bank account, job card, GPS, secrets, and labeled names', () => {
    const sample = [
      'Aadhaar 1234 5678 9012',
      'PAN ABCDE1234F',
      'phone +91 98765 43210',
      'email citizen@example.com',
      'upi raj@oksbi',
      'IFSC SBIN0001234',
      'A/C no 123456789012',
      'job card TN-01-002-003-004/12',
      'coords 12.97159, 77.59456',
      'otp=445566',
      'Beneficiary: Test Person Name',
    ].join('; ');

    const res = redactSensitiveText(sample, 800);
    expect(res.hadRedactions).toBe(true);
    expect(res.sanitized).toContain('[REDACTED-AADHAAR]');
    expect(res.sanitized).toContain('[REDACTED-PAN]');
    expect(res.sanitized).toContain('[REDACTED-PHONE]');
    expect(res.sanitized).toContain('[REDACTED-EMAIL]');
    expect(res.sanitized).toContain('[REDACTED-UPI]');
    expect(res.sanitized).toContain('[REDACTED-IFSC]');
    expect(res.sanitized).toContain('[REDACTED-BANK-ACCOUNT]');
    expect(res.sanitized).toContain('[REDACTED-JOB-CARD]');
    expect(res.sanitized).toContain('[REDACTED-COORDS]');
    expect(res.sanitized).toContain('[REDACTED-SECRET]');
    expect(res.sanitized).toContain('[REDACTED-NAME]');
    expect(res.sanitized).not.toContain('98765');
    expect(res.sanitized).not.toContain('Test Person Name');
  });

  it('validates masked work references and rejects raw sensitive IDs', () => {
    expect(validateMaskedWorkRef('').valid).toBe(true);
    expect(validateMaskedWorkRef('TN-RD-2026-***14')).toEqual({
      valid: true,
      value: 'TN-RD-2026-***14',
      error: '',
    });
    expect(validateMaskedWorkRef('123456789012').valid).toBe(false);
    expect(validateMaskedWorkRef('TN-01-002-003-004/12').valid).toBe(false);
    expect(validateMaskedWorkRef('bad ref <script>').valid).toBe(false);
  });

  it('neutralizes CSV formula injection (CWE-1236) and strips control characters', () => {
    expect(neutralizeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(neutralizeCsvCell('+1+2')).toBe(`"'+1+2"`);
    expect(neutralizeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(neutralizeCsvCell('safe text')).toBe('"safe text"');
    expect(sanitizePlainText('hello\u0000\u0007world')).toBe('helloworld');
  });
});

describe('schema validation (#7494)', () => {
  it('validates strict ISO dates', () => {
    expect(isIsoDate('2026-12-29')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('29-12-2026')).toBe(false);
    expect(isIsoDate('')).toBe(false);
  });

  it('rejects malformed source, packet, community report, and correction inputs', () => {
    expect(validateSourceRecord({}).valid).toBe(false);
    expect(validateDocumentPacket({ id: 'x', provenance: 'official_directory' }).valid).toBe(false);
    expect(validateCommunityReportInput({ stateCode: 'TN', categoryId: 'bad', summary: 'short' }).valid).toBe(false);
    expect(validateCorrectionDraftInput({ issueType: 'broken_url', description: 'too short' }).valid).toBe(false);
  });
});
