import { describe, expect, it } from 'vitest';
import {
  maskReference,
  redactSensitiveText,
  scanSensitiveInput,
  validateOfficialGovernmentUrl,
} from './privacy.js';

describe('privacy helpers (#5452)', () => {
  it('blocks credentials, OTPs, full IDs, and financial identifiers', () => {
    expect(scanSensitiveInput('password=mySecretValue').blocked).toBe(true);
    expect(scanSensitiveInput('OTP is 482910').blocked).toBe(true);
    expect(scanSensitiveInput('Aadhaar 1234 5678 9012').blocked).toBe(true);
    expect(scanSensitiveInput('PAN ABCDE1234F').blocked).toBe(true);
    expect(scanSensitiveInput('UPI raj@okaxis').blocked).toBe(true);
    expect(scanSensitiveInput('IFSC SBIN0001234').blocked).toBe(true);
    expect(scanSensitiveInput('Normal low-pressure update for ward north').blocked).toBe(false);
  });

  it('flags personal contact info and exact door numbers for redaction', () => {
    const scan = scanSensitiveInput('Call 9876543210 or mail test@example.com at Flat No. 42B');
    expect(scan.blocked).toBe(false);
    expect(scan.hasSensitiveData).toBe(true);
    expect(scan.categories).toEqual(expect.arrayContaining(['phone', 'email', 'door_number']));
  });

  it('deterministically redacts sensitive text before display or export', () => {
    const input = 'Contact 9876543210, mail user@example.org, Aadhaar 1234 5678 9012, Flat No. 12A, OTP 123456';
    const result = redactSensitiveText(input);
    expect(result.redactionCount).toBeGreaterThanOrEqual(5);
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('user@example.org');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('123456');
    expect(result.text).toContain('[REDACTED-PHONE]');
    expect(result.text).toContain('[REDACTED-EMAIL]');
    expect(result.text).toContain('[REDACTED-ID]');
    expect(result.text).toContain('[REDACTED-ADDRESS]');
    expect(result.text).toContain('[REDACTED-OTP-PIN]');
  });

  it('masks complaint/notice references by default', () => {
    expect(maskReference('DJB/SAMPLE/2026/1042')).toBe('DJB/***/***/***042');
    expect(maskReference('AB123456')).toMatch(/^\*+456$/);
    expect(maskReference('')).toBe('REF-UNSPECIFIED');
  });

  it('validates authentic HTTPS .gov.in and .nic.in URLs and rejects spoofing', () => {
    expect(validateOfficialGovernmentUrl('https://delhijalboard.delhi.gov.in/').valid).toBe(true);
    expect(validateOfficialGovernmentUrl('https://water.nic.in/notices').valid).toBe(true);
    expect(validateOfficialGovernmentUrl('http://delhijalboard.delhi.gov.in/').valid).toBe(false);
    expect(validateOfficialGovernmentUrl('https://water.gov.in.evil.example/notice').valid).toBe(false);
    expect(validateOfficialGovernmentUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialGovernmentUrl('https://user:pass@water.gov.in/').valid).toBe(false);
    expect(validateOfficialGovernmentUrl('').valid).toBe(false);
  });
});
