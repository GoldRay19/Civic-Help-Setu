import { describe, expect, it } from 'vitest';
import {
  isSafeExternalHttpsUrl,
  redactSensitiveText,
  scanSensitiveInput,
  validateOfficialUrl,
} from './privacy.js';

describe('privacy guardrails (#5455)', () => {
  it('detects sensitive identity, contact, financial, and credential inputs', () => {
    expect(scanSensitiveInput('Observed notice board was unreadable after rain.').blocked).toBe(
      false,
    );
    expect(scanSensitiveInput('Aadhaar 1234 5678 9012').categories).toContain('aadhaar');
    expect(scanSensitiveInput('PAN ABCDE1234F').categories).toContain('pan');
    expect(scanSensitiveInput('Call 9876543210').categories).toContain('phone');
    expect(scanSensitiveInput('Mail test@example.org').categories).toContain('email');
    expect(scanSensitiveInput('otp=482910').categories).toContain('credential');
    expect(scanSensitiveInput('OTP is 739104').categories).toContain('otp_code');
    expect(scanSensitiveInput('IFSC SBIN0001234').categories).toContain('ifsc');
    expect(scanSensitiveInput('user@okhdfcbank').categories).toContain('upi');
    expect(scanSensitiveInput('Death certificate no. DC/2026/00912').categories).toContain(
      'certificate_number',
    );
  });

  it('deterministically redacts detected sensitive patterns', () => {
    const result = redactSensitiveText(
      'Contact user@example.org or 9876543210 with Aadhaar 1234 5678 9012 and otp=123456',
    );
    expect(result.redactionCount).toBeGreaterThanOrEqual(4);
    expect(result.text).not.toContain('user@example.org');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('123456');
    expect(result.text).toContain('XXXX-XXXX-9012');
    expect(result.text).toContain('[REDACTED-CREDENTIAL]');
  });

  it('validates official HTTPS URLs and rejects unsafe schemes', () => {
    const gov = validateOfficialUrl('https://portal.mcgm.gov.in/');
    expect(gov.valid).toBe(true);
    expect(gov.isOfficialDomain).toBe(true);

    const nic = validateOfficialUrl('https://mcdonline.nic.in/portal/grievance');
    expect(nic.valid).toBe(true);
    expect(nic.isOfficialDomain).toBe(true);

    const nonGov = validateOfficialUrl('https://example.org/notice');
    expect(nonGov.valid).toBe(true);
    expect(nonGov.isOfficialDomain).toBe(false);

    expect(validateOfficialUrl('http://portal.mcgm.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('data:text/html,<script>alert(1)</script>').valid).toBe(false);
    expect(validateOfficialUrl('not-a-url').valid).toBe(false);
    expect(validateOfficialUrl('').valid).toBe(false);

    expect(isSafeExternalHttpsUrl('https://bbmp.gov.in/')).toBe(true);
    expect(isSafeExternalHttpsUrl('javascript:void(0)')).toBe(false);
  });
});
