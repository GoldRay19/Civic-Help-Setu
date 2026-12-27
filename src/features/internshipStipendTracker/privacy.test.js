import { describe, expect, it } from 'vitest';
import {
  detectSensitiveData,
  escapeCsvCell,
  isAuthoritativePublicUrl,
  isSafeHttpsUrl,
  redactObjectForLog,
  redactSensitiveText,
} from './privacy';

describe('privacy utilities (#6095)', () => {
  it('accepts only safe HTTPS URLs from authoritative public/academic domains', () => {
    expect(isSafeHttpsUrl('https://www.ugc.gov.in/')).toBe(true);
    expect(isAuthoritativePublicUrl('https://www.ugc.gov.in/')).toBe(true);
    expect(isAuthoritativePublicUrl('https://jansunwai.up.nic.in/')).toBe(true);
    expect(isAuthoritativePublicUrl('https://samadhaan.ugc.ac.in/')).toBe(true);

    // Reject insecure, non-authoritative, embedded-credential, and script URLs
    expect(isSafeHttpsUrl('http://labour.gov.in/')).toBe(false);
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('https://user:pass@labour.gov.in/')).toBe(false);
    expect(isAuthoritativePublicUrl('https://example.com/internship')).toBe(false);
    expect(isAuthoritativePublicUrl('https://gov.in.example.com/')).toBe(false);
  });

  it('detects and redacts synthetic credentials, bank identifiers, and personal contact values', () => {
    const fakeOtp = ['OTP', '123456'].join(': ');
    const fakeEmail = ['student', 'example.invalid'].join('@');
    const fakePhone = ['99900', '00001'].join('');
    const fakeIfsc = ['SBIN', '0', '000123'].join('');
    const fakeId = ['0000', '0000', '0000'].join(' ');
    const sample = `Shared ${fakeOtp}, email ${fakeEmail}, mobile ${fakePhone}, IFSC ${fakeIfsc}, ID ${fakeId}`;

    const detected = detectSensitiveData(sample);
    expect(detected.hasSensitiveData).toBe(true);
    expect(detected.findings.length).toBeGreaterThanOrEqual(4);

    const redacted = redactSensitiveText(sample);
    expect(redacted).not.toContain('123456');
    expect(redacted).not.toContain(fakeEmail);
    expect(redacted).not.toContain(fakePhone);
    expect(redacted).not.toContain(fakeIfsc);
    expect(redacted).not.toContain(fakeId);
    expect(redacted).toContain('[REDACTED-SECRET]');
    expect(redacted).toContain('[REDACTED-EMAIL]');
  });

  it('redacts sensitive object keys recursively for logs and exports', () => {
    const obj = {
      organisationLabel: 'Demo Civic Lab',
      password: 'not-a-real-password',
      nested: { otp: '000000', note: `reach ${['demo', 'example.invalid'].join('@')}` },
    };
    const cleaned = redactObjectForLog(obj);
    expect(cleaned.organisationLabel).toBe('Demo Civic Lab');
    expect(cleaned.password).toBe('[REDACTED]');
    expect(cleaned.nested.otp).toBe('[REDACTED]');
    expect(cleaned.nested.note).toContain('[REDACTED-EMAIL]');
  });

  it('escapes spreadsheet formula injection and redacts values in CSV cells', () => {
    expect(escapeCsvCell('=SUM(A1:A2)')).toBe(`"'=SUM(A1:A2)"`);
    expect(escapeCsvCell('+1+2')).toBe(`"'+1+2"`);
    expect(escapeCsvCell('Normal "quoted" note')).toBe('"Normal ""quoted"" note"');
    const csvEmail = escapeCsvCell(`contact ${['demo', 'example.invalid'].join('@')}`);
    expect(csvEmail).toContain('[REDACTED-EMAIL]');
  });
});
