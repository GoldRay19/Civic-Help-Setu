import { describe, expect, it } from 'vitest';
import {
  detectSensitiveKinds,
  evaluateSourceUrl,
  redactForLog,
  redactSensitiveText,
} from './privacy.js';

describe('pedestrianCrossingSignalFaultHub privacy guards (#6110)', () => {
  it('redacts passwords, OTPs, Aadhaar, PAN, bank details, UPI, email, phone, and vehicle plates', () => {
    const sample =
      'password=MySecret99 OTP 482910 Aadhaar 1234 5678 9012 PAN ABCDE1234F acct: 987654321012 SBIN0001234 user@okaxis test@example.com +91 9876543210 MH12AB1234';
    const result = redactSensitiveText(sample);

    expect(result.wasRedacted).toBe(true);
    expect(result.text).not.toContain('MySecret99');
    expect(result.text).not.toContain('482910');
    expect(result.text).not.toContain('1234 5678 9012');
    expect(result.text).not.toContain('ABCDE1234F');
    expect(result.text).not.toContain('987654321012');
    expect(result.text).not.toContain('SBIN0001234');
    expect(result.text).not.toContain('user@okaxis');
    expect(result.text).not.toContain('test@example.com');
    expect(result.text).not.toContain('9876543210');
    expect(result.text).not.toContain('MH12AB1234');
    expect(result.redactedTypes.length).toBeGreaterThanOrEqual(8);
  });

  it('keeps ordinary crossing descriptions intact', () => {
    const clean = 'North-south pedestrian push button at Hospital Gate is unresponsive since 09:00.';
    const result = redactSensitiveText(clean);
    expect(result.wasRedacted).toBe(false);
    expect(result.text).toBe(clean);
    expect(detectSensitiveKinds(clean)).toEqual([]);
  });

  it('validates official government URLs and blocks unsafe protocols', () => {
    expect(evaluateSourceUrl('https://morth.nic.in/')).toEqual({
      valid: true,
      isOfficialGovDomain: true,
      safeUrl: 'https://morth.nic.in/',
      reason: 'ok',
    });
    expect(evaluateSourceUrl('https://bbmp.gov.in/').isOfficialGovDomain).toBe(true);
    expect(evaluateSourceUrl('https://example.org/notice').isOfficialGovDomain).toBe(false);
    expect(evaluateSourceUrl('javascript:alert(1)')).toEqual({
      valid: false,
      isOfficialGovDomain: false,
      safeUrl: null,
      reason: 'unsafe_protocol',
    });
    expect(evaluateSourceUrl('')).toEqual({
      valid: false,
      isOfficialGovDomain: false,
      safeUrl: null,
      reason: 'missing_url',
    });
  });

  it('redacts forbidden keys and nested values in log payloads', () => {
    const payload = {
      crossing: 'Metro East',
      otp: '998877',
      password: 'hidden',
      nested: { note: 'Call 9876543210 for details', bankAccount: '12345678901' },
    };
    const safe = redactForLog(payload);
    expect(safe.otp).toBe('[sensitive field redacted]');
    expect(safe.password).toBe('[sensitive field redacted]');
    expect(safe.nested.bankAccount).toBe('[sensitive field redacted]');
    expect(safe.nested.note).not.toContain('9876543210');
    expect(safe.crossing).toBe('Metro East');
  });
});
