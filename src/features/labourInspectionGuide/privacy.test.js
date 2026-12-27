import { describe, expect, it } from 'vitest';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

describe('labourInspectionGuide privacy & safety guards', () => {
  it('allows only HTTPS URLs on verified authority domains', () => {
    expect(isSafeAuthorityUrl('https://samadhan.labour.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://www.dgms.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://epfigms.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://pencil.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://clc.gov.in/state-labour-departments/')).toBe(true);
    expect(isSafeAuthorityUrl('http://samadhan.labour.gov.in/')).toBe(false);
    expect(isSafeAuthorityUrl('https://evil-labour.example.com/')).toBe(false);
    expect(isSafeAuthorityUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeAuthorityUrl('')).toBe(false);
  });

  it('detects and redacts Aadhaar, PAN, IFSC, phone, email, UPI, bank account, and OTP secrets', () => {
    const sample =
      'Call 9876543210, mail worker@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, UPI test@oksbi, account no 123456789012, OTP 456789';
    const scan = scanSensitiveInput(sample);
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.matches.length).toBeGreaterThanOrEqual(7);

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('worker@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('test@oksbi');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).not.toContain('456789');
  });

  it('rejects promises of guaranteed anonymity or guaranteed enforcement outcomes', () => {
    expect(scanUnsafeClaims('This complaint gives guaranteed anonymity forever.').hasUnsafeClaim).toBe(
      true,
    );
    expect(scanUnsafeClaims('The employer can never find out who filed.').hasUnsafeClaim).toBe(
      true,
    );
    expect(scanUnsafeClaims('The portal guarantees inspection within 48 hours.').hasUnsafeClaim).toBe(
      true,
    );
    expect(
      scanUnsafeClaims(
        'OSHWC Sec. 39(3) restricts source disclosure by inspectors, though small-team inference remains possible.',
      ).hasUnsafeClaim,
    ).toBe(false);
  });

  it('neutralizes CSV spreadsheet formula prefixes (CWE-1236) and redacts PII', () => {
    expect(sanitizeCsvCell('=CMD|"/c calc"!A0')).toBe(`"'=CMD|""/c calc""!A0"`);
    expect(sanitizeCsvCell('+1+1')).toBe(`"'+1+1"`);
    expect(sanitizeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(sanitizeCsvCell('Phone 9876543210')).toBe('"Phone [REDACTED-PHONE]"');
  });
});
