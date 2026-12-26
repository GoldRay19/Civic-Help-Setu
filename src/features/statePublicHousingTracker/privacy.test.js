import { describe, expect, it } from 'vitest';
import {
  maskReferenceId,
  redactSensitiveText,
  safeExternalHref,
  sanitizeCsvCell,
  scanSensitiveInput,
  validateOfficialUrl,
} from './privacy.js';

describe('statePublicHousingTracker privacy & URL validation (#5458)', () => {
  it('detects passwords, OTPs, national IDs, bank numbers, emails, and phones', () => {
    const sample =
      'otp: 492811, password=secretPass! Aadhaar 1234 5678 9012 PAN ABCDE1234F phone 9876543210 email citizen@example.com account no: 123456789012';
    const scan = scanSensitiveInput(sample);
    expect(scan.blocked).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['credential', 'aadhaar', 'pan', 'phone', 'email', 'bank_account']),
    );
  });

  it('redacts sensitive data deterministically without losing surrounding context', () => {
    const sample = 'Ref checked; otp=112233 Aadhaar 1234 5678 9012 phone +91 9876543210 IFSC SBIN0001234';
    const res = redactSensitiveText(sample);
    expect(res.redactionCount).toBeGreaterThanOrEqual(4);
    expect(res.text).not.toContain('112233');
    expect(res.text).not.toContain('1234 5678');
    expect(res.text).not.toContain('9876543210');
    expect(res.text).toContain('[REDACTED-CREDENTIAL]');
    expect(res.text).toContain('XXXX-XXXX-9012');
    expect(res.text).toContain('SBIN0XXXXXX');
  });

  it('masks acknowledgement and waiting-list reference IDs by default', () => {
    expect(maskReferenceId('MHD-2026-4412')).toBe('MHD-***6-***2');
    expect(maskReferenceId('CPG/882193')).toBe('CPG/****93');
    expect(maskReferenceId('')).toBe('REF-UNSPECIFIED');
    expect(maskReferenceId('1234 5678 9012')).toContain('XXXX-XXXX-9012');
  });

  it('validates official HTTPS URLs and rejects insecure or malformed links', () => {
    expect(validateOfficialUrl('https://housing.mhada.gov.in/')).toMatchObject({
      valid: true,
      isHttps: true,
      isOfficialDomain: true,
    });
    expect(validateOfficialUrl('https://pgportal.gov.in/')).toMatchObject({
      valid: true,
      isOfficialDomain: true,
    });
    expect(validateOfficialUrl('http://housing.mhada.gov.in/')).toMatchObject({
      valid: false,
      isHttps: false,
    });
    expect(validateOfficialUrl('javascript:alert(1)')).toMatchObject({
      valid: false,
      isHttps: false,
    });
    expect(validateOfficialUrl('https://unofficial-agent.example.com/').isOfficialDomain).toBe(false);
    expect(safeExternalHref('http://insecure.gov.in/')).toBe('');
    expect(safeExternalHref('https://pmaymis.gov.in/')).toBe('https://pmaymis.gov.in/');
  });

  it('neutralizes spreadsheet formula injection in CSV exports', () => {
    expect(sanitizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(sanitizeCsvCell('+1+1')).toBe('"\'+1+1"');
    expect(sanitizeCsvCell('Normal text')).toBe('"Normal text"');
  });
});
