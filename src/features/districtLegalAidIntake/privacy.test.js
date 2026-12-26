import { describe, expect, it } from 'vitest';
import {
  checkNeutralPhrasing,
  isVerifiedOfficialUrl,
  maskCaseReference,
  redactSensitiveText,
  sanitizeResidentText,
  scanSensitiveInput,
} from './privacy.js';

describe('districtLegalAidIntake privacy & safety utilities (#5449)', () => {
  it('detects and redacts passwords, OTPs, Aadhaar, PAN, bank accounts, UPI, emails, and phones', () => {
    const sample =
      'password=mySecret99 otp 482910 Aadhaar 1234 5678 9012 PAN ABCDE1234F a/c 123456789012 user@okaxis test@example.com 9876543210';
    const scan = scanSensitiveInput(sample);
    expect(scan.blocked).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['credential', 'otp', 'aadhaar', 'pan', 'bank_account', 'upi', 'email', 'phone']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted.redactionCount).toBeGreaterThanOrEqual(8);
    expect(redacted.text).not.toContain('mySecret99');
    expect(redacted.text).not.toContain('482910');
    expect(redacted.text).not.toContain('1234 5678 9012');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('123456789012');
    expect(redacted.text).not.toContain('user@okaxis');
    expect(redacted.text).not.toContain('test@example.com');
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).toContain('[REDACTED-CREDENTIAL]');
    expect(redacted.text).toContain('[REDACTED-OTP]');
    expect(redacted.text).toContain('[REDACTED-PAN]');
    expect(redacted.text).toContain('[REDACTED-ACCOUNT]');
    expect(redacted.text).toContain('[REDACTED-UPI]');
  });

  it('masks intake references while keeping prefix and trailing characters', () => {
    expect(maskCaseReference('DLSA/PUN/2026/0482')).toBe('DLSA/***/***/***82');
    expect(maskCaseReference('ABCDE1234')).toBe('AB***34');
    expect(maskCaseReference('')).toBe('REF-UNSPECIFIED');
    expect(maskCaseReference('123')).toBe('****');
  });

  it('flags non-neutral allegations and absolute eligibility conclusions', () => {
    const check = checkNeutralPhrasing('The officer was corrupt officer and the claim was illegally rejected.');
    expect(check.flagged).toBe(true);
    expect(check.matches.length).toBeGreaterThanOrEqual(2);

    const clean = checkNeutralPhrasing('Written notice dated 12 Dec states one annexure is pending.');
    expect(clean.flagged).toBe(false);
  });

  it('sanitizes resident input combining redaction, truncation, and neutrality hints', () => {
    const res = sanitizeResidentText('Confirmed guilty! Call me on 9876543210', 100);
    expect(res.piiDetected).toBe(true);
    expect(res.text).not.toContain('9876543210');
    expect(res.neutrality.flagged).toBe(true);
  });

  it('validates official HTTPS URLs strictly and rejects spoofed or insecure URLs', () => {
    expect(isVerifiedOfficialUrl('https://nalsa.gov.in/legal-aid/')).toBe(true);
    expect(isVerifiedOfficialUrl('https://maharashtra.nalsa.gov.in/contact-us/')).toBe(true);
    expect(isVerifiedOfficialUrl('https://scourtapp.nic.in/lsams/')).toBe(true);
    expect(isVerifiedOfficialUrl('https://www.tele-law.in/')).toBe(true);
    expect(isVerifiedOfficialUrl('https://dslsa.org/directory/')).toBe(true);

    expect(isVerifiedOfficialUrl('http://nalsa.gov.in/')).toBe(false);
    expect(isVerifiedOfficialUrl('https://nalsa.gov.in.evil.example/')).toBe(false);
    expect(isVerifiedOfficialUrl('https://dslsa.org.fake.net/')).toBe(false);
    expect(isVerifiedOfficialUrl('https://nalsa.gov.in@evil.example/')).toBe(false);
    expect(isVerifiedOfficialUrl('javascript:alert(1)')).toBe(false);
    expect(isVerifiedOfficialUrl('')).toBe(false);
  });
});
