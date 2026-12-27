import { describe, expect, it } from 'vitest';
import {
  isSafeAuthorityUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  scanSensitiveInput,
  scanUnsafeClaims,
} from './privacy.js';

describe('apprenticeshipNavigator privacy & guardrails', () => {
  it('validates allowlisted HTTPS official portals and blocks insecure or unlisted URLs', () => {
    expect(isSafeAuthorityUrl('https://www.apprenticeshipindia.gov.in/').valid).toBe(true);
    expect(isSafeAuthorityUrl('https://nats.education.gov.in/').valid).toBe(true);
    expect(isSafeAuthorityUrl('https://samadhan.labour.gov.in/').valid).toBe(true);
    expect(isSafeAuthorityUrl('http://www.apprenticeshipindia.gov.in/').status).toBe(
      'insecure_http',
    );
    expect(isSafeAuthorityUrl('https://user:pass@apprenticeshipindia.gov.in/').status).toBe(
      'invalid_url',
    );
    expect(isSafeAuthorityUrl('https://fake-apprenticeship-job.example.com/').status).toBe(
      'unlisted_host',
    );
    expect(isSafeAuthorityUrl('javascript:alert(1)').status).toBe('invalid_url');
    expect(isSafeAuthorityUrl('').status).toBe('unavailable');
  });

  it('detects and redacts PII, bank accounts, IFSC, Aadhaar, PAN, UPI, and credentials', () => {
    const sample =
      'Reach me at 9876543210 or trainee@example.com, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, Acct No: 123456789012, UPI user@okicici, otp=445566';
    const scan = scanSensitiveInput(sample);
    expect(scan.hasSensitive).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining([
        'email',
        'phone',
        'aadhaar',
        'pan',
        'ifsc',
        'bank_account',
        'upi',
        'credential',
      ]),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('trainee@example.com');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('ABCDE1234F');
    expect(redacted).not.toContain('SBIN0001234');
    expect(redacted).not.toContain('123456789012');
    expect(redacted).not.toContain('user@okicici');
    expect(redacted).not.toContain('445566');
  });

  it('rejects blanket claims that every workplace trainee is legally an apprentice or binding adjudication claims', () => {
    const blanket = scanUnsafeClaims(
      'Every workplace trainee is legally an apprentice under the Act even without registration.',
    );
    expect(blanket.hasUnsafeClaim).toBe(true);

    const unregisteredAuto = scanUnsafeClaims(
      'This verbal trainee automatically grants statutory apprentice status.',
    );
    expect(unregisteredAuto.hasUnsafeClaim).toBe(true);

    const adjudication = scanUnsafeClaims(
      'Civic Help Setu legally adjudicates back pay and proves criminal fraud.',
    );
    expect(adjudication.hasUnsafeClaim).toBe(true);

    const factual = scanUnsafeClaims(
      'My NAPS contract ID is approved on Apprenticeship India, but the October 2026 stipend has not been credited by the 10th.',
    );
    expect(factual.hasUnsafeClaim).toBe(false);
  });

  it('neutralizes CSV cells against CWE-1236 formula injection while redacting PII', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe('"\'+SUM(A1:A2)"');
    expect(sanitizeCsvCell('@HYPERLINK("http://x")')).toBe('"\'@HYPERLINK(""http://x"")"');
    expect(sanitizeCsvCell('Call 9876543210')).toBe('"Call [REDACTED-PHONE]"');
  });
});
