import { describe, expect, it } from 'vitest';
import {
  isOfficialPortalUrl,
  redactSensitiveChildText,
  safeHelplineHref,
  sanitizeCsvCell,
  scanSensitiveChildInput,
  scanUnsafeSponsorshipClaims,
} from './privacy.js';

describe('childSponsorshipNavigator privacy & security helpers', () => {
  it('allows verified official HTTPS portal hosts and rejects http, credentials, and lookalike hosts', () => {
    expect(isOfficialPortalUrl('https://missionvatsalya.wcd.gov.in/')).toMatchObject({
      valid: true,
      status: 'verified',
      host: 'missionvatsalya.wcd.gov.in',
    });
    expect(isOfficialPortalUrl('https://dsel.education.gov.in/rte')).toMatchObject({
      valid: true,
      status: 'verified',
    });
    expect(isOfficialPortalUrl('http://missionvatsalya.wcd.gov.in/')).toMatchObject({
      valid: false,
      status: 'insecure_http',
    });
    expect(isOfficialPortalUrl('https://wcd.gov.in.evil.example/')).toMatchObject({
      valid: false,
      status: 'unlisted_host',
    });
    expect(isOfficialPortalUrl('https://user:pass@wcd.gov.in/')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(isOfficialPortalUrl('javascript:alert(1)')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
  });

  it('validates safe helpline tel: hrefs cleanly', () => {
    expect(safeHelplineHref('1098')).toBe('tel:1098');
    expect(safeHelplineHref('15100')).toBe('tel:15100');
    expect(safeHelplineHref('javascript:alert(1)')).toBe('');
  });

  it('detects and redacts child identity fields, 12-digit Aadhaar/PEN IDs, contact PII, bank details, and credentials', () => {
    const sample =
      'Child Name: Aarav Kumar, DOB: 12-04-2015, Aadhaar 4455 6677 8899, UDISE PEN: 210987654321, Phone 9876543210, Email caregiver@example.org, IFSC SBIN0001234, Acct No 123456789012, OTP: 987654';
    const scan = scanSensitiveChildInput(sample);
    expect(scan.hasSensitive).toBe(true);
    expect(scan.findings.map((f) => f.category)).toEqual(
      expect.arrayContaining([
        'child_identity',
        'email',
        'phone',
        'twelve_digit_spaced',
        'twelve_digit_compact',
        'ifsc',
        'bank_account',
        'credential',
      ]),
    );

    const redacted = redactSensitiveChildText(sample);
    expect(redacted).not.toContain('Aarav Kumar');
    expect(redacted).not.toContain('4455 6677 8899');
    expect(redacted).not.toContain('210987654321');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('caregiver@example.org');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('987654');
  });

  it('keeps non-identifying alias notes free of false positives', () => {
    const safeText =
      'Child A (Class 6) seeking RTE Sec. 5 provisional admission and DCPU SIR visit inquiry.';
    expect(scanSensitiveChildInput(safeText).hasSensitive).toBe(false);
    expect(scanUnsafeSponsorshipClaims(safeText).hasUnsafeClaim).toBe(false);
  });

  it('flags unsafe guarantees and automatic-filing assertions', () => {
    expect(
      scanUnsafeSponsorshipClaims('Guaranteed Rs. 4000 per month sponsorship approval').hasUnsafeClaim,
    ).toBe(true);
    expect(
      scanUnsafeSponsorshipClaims('Civic Help Setu submits official DCPU application').hasUnsafeClaim,
    ).toBe(true);
  });

  it('neutralizes CSV spreadsheet formula injection (CWE-1236) including leading whitespace and BOM', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('  +1+1')).toBe('"\'  +1+1"');
    expect(sanitizeCsvCell('\uFEFF@SUM(A1:A2)')).toBe('"\'\uFEFF@SUM(A1:A2)"');
    expect(sanitizeCsvCell('-10')).toBe('"\'-10"');
    expect(sanitizeCsvCell('Normal text')).toBe('"Normal text"');
  });
});
