import { describe, expect, it } from 'vitest';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

describe('maternityBenefitGuide privacy & safety guards', () => {
  it('allows only HTTPS URLs on allowlisted official authority domains', () => {
    expect(isSafeAuthorityUrl('https://www.indiacode.nic.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://egazette.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://www.esic.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://dopt.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://samadhan.labour.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://shebox.wcd.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://pmmvy.wcd.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://nalsa.gov.in/')).toBe(true);

    expect(isSafeAuthorityUrl('http://www.esic.gov.in/')).toBe(false);
    expect(isSafeAuthorityUrl('https://maternity-claim-helper.example.com/')).toBe(false);
    expect(isSafeAuthorityUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeAuthorityUrl('')).toBe(false);
  });

  it('detects and redacts Aadhaar, PAN, IFSC, phone, email, UPI, bank account, medical ID, and OTP secrets', () => {
    const sample =
      'Call 9876543210, mail worker@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI test@oksbi, account no 123456789012, UHID HOSP-9981, OTP 456789';
    const scan = scanSensitiveInput(sample);
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.matches.length).toBeGreaterThanOrEqual(8);

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('worker@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('test@oksbi');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).not.toContain('HOSP-9981');
    expect(redacted).not.toContain('456789');
  });

  it('rejects final legal eligibility claims, guaranteed payouts, and POSH misrouting', () => {
    expect(
      scanUnsafeClaims('This guide gives a final legal determination that I am eligible.').hasUnsafeClaim,
    ).toBe(true);
    expect(
      scanUnsafeClaims('I am legally eligible for sure and guaranteed maternity payout.').hasUnsafeClaim,
    ).toBe(true);
    expect(
      scanUnsafeClaims('Civic Help Setu approves my Form XI leave notice.').hasUnsafeClaim,
    ).toBe(true);
    expect(
      scanUnsafeClaims('Please file this maternity benefit claim with the POSH Internal Committee.').hasUnsafeClaim,
    ).toBe(true);

    expect(
      scanUnsafeClaims(
        'Requesting written confirmation of maternity leave applicability under Form XI, medical bonus, and nursing-break schedule.',
      ).hasUnsafeClaim,
    ).toBe(false);
  });

  it('neutralizes CSV spreadsheet formula prefixes (CWE-1236) and redacts PII', () => {
    expect(sanitizeCsvCell('=CMD|"/c calc"!A0')).toBe(`"'=CMD|""/c calc""!A0"`);
    expect(sanitizeCsvCell('+1+1')).toBe(`"'+1+1"`);
    expect(sanitizeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(sanitizeCsvCell('-2+3')).toBe(`"'-2+3"`);
    expect(sanitizeCsvCell('Phone 9876543210')).toBe('"Phone [REDACTED-PHONE]"');
  });
});
