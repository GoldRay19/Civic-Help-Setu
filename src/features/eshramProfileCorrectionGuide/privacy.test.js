import { describe, expect, it } from 'vitest';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

describe('privacy — URL allowlist, OTP/full-ID blocking, benefit-claim guard & CSV safety', () => {
  it('accepts allowlisted HTTPS official portals and rejects lookalike, HTTP, or credential URLs', () => {
    expect(isSafeAuthorityUrl('https://eshram.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://register.eshram.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://gms.eshram.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://myaadhaar.uidai.gov.in/bank-seeding-status')).toBe(true);
    expect(isSafeAuthorityUrl('https://www.npci.org.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://pgportal.gov.in/')).toBe(true);
    expect(isSafeAuthorityUrl('https://cybercrime.gov.in/')).toBe(true);

    expect(isSafeAuthorityUrl('http://eshram.gov.in/')).toBe(false);
    expect(isSafeAuthorityUrl('https://eshram-update-card.com/')).toBe(false);
    expect(isSafeAuthorityUrl('https://user:pass@eshram.gov.in/')).toBe(false);
    expect(isSafeAuthorityUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeAuthorityUrl('')).toBe(false);
  });

  it('detects and redacts 12-digit Aadhaar/UANs, 16-digit VIDs, OTPs, phones, emails, PAN, IFSC, and bank numbers while allowing masked tags', () => {
    const aadhaarOrUan = scanSensitiveInput('My number is 4321 8765 9999');
    expect(aadhaarOrUan.hasSensitiveData).toBe(true);

    const vid = scanSensitiveInput('VID 4321-8765-1111-2222');
    expect(vid.hasSensitiveData).toBe(true);

    const otp = scanSensitiveInput('OTP is 482910');
    expect(otp.hasSensitiveData).toBe(true);

    const bank = scanSensitiveInput('account no 123456789012');
    expect(bank.hasSensitiveData).toBe(true);

    const phone = scanSensitiveInput('Call +91 9876543210');
    expect(phone.hasSensitiveData).toBe(true);

    const maskedOk = scanSensitiveInput('GMS-2026-041 (UAN-last4-DEMO) checked on 2026-12-20');
    expect(maskedOk.hasSensitiveData).toBe(false);

    const redacted = redactSensitiveText(
      'UAN 432187659999, OTP: 482910, IFSC SBIN0001234, PAN ABCDE1234F, email test@example.com',
    );
    expect(redacted).not.toContain('432187659999');
    expect(redacted).not.toContain('482910');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('test@example.com');
  });

  it('rejects false benefit guarantees and claims of automated official record submission', () => {
    expect(scanUnsafeClaims('e-Shram registration guarantees monthly cash payouts').hasUnsafeClaim).toBe(
      true,
    );
    expect(scanUnsafeClaims('automatically deposits pension every month').hasUnsafeClaim).toBe(true);
    expect(
      scanUnsafeClaims('Civic Help Setu submits official e-Shram corrections').hasUnsafeClaim,
    ).toBe(true);

    expect(
      scanUnsafeClaims(
        'Prepared masked checklist to update NCO code on register.eshram.gov.in',
      ).hasUnsafeClaim,
    ).toBe(false);
  });

  it('neutralizes CSV spreadsheet formula injection (CWE-1236) and redacts sensitive numbers', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(sanitizeCsvCell('-1+1')).toBe('"\'-1+1"');
    expect(sanitizeCsvCell('@HYPERLINK("x")')).toBe('"\'@HYPERLINK(""x"")"');
    expect(sanitizeCsvCell('UAN 4321 8765 9999')).toBe('"UAN [REDACTED-12-DIGIT-ID]"');
  });
});
