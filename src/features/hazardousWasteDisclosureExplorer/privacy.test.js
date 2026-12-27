import { describe, expect, it } from 'vitest';
import {
  isSafeRegulatoryUrl,
  redactSensitiveText,
  sanitizeCsvCell,
  sanitizePublicRecord,
  scanSensitiveInput,
} from './privacy.js';

describe('hazardous waste explorer privacy & security helpers', () => {
  it('accepts allowlisted HTTPS regulatory URLs and blocks unsafe schemes, credentials, and unlisted hosts', () => {
    expect(isSafeRegulatoryUrl('https://cpcb.nic.in/hazardous-waste/')).toMatchObject({
      valid: true,
      status: 'verified',
      host: 'cpcb.nic.in',
    });
    expect(isSafeRegulatoryUrl('https://www.mpcb.gov.in/en/node/10')).toMatchObject({
      valid: true,
      status: 'verified',
    });

    expect(isSafeRegulatoryUrl('http://cpcb.nic.in/')).toMatchObject({
      valid: false,
      status: 'insecure_http',
    });
    expect(isSafeRegulatoryUrl('javascript:alert(1)')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(isSafeRegulatoryUrl('https://user:pass@mpcb.gov.in/')).toMatchObject({
      valid: false,
      status: 'invalid_url',
    });
    expect(isSafeRegulatoryUrl('https://untrusted-site.example/doc.pdf')).toMatchObject({
      valid: false,
      status: 'unlisted_host',
    });
  });

  it('scans and masks PII, credentials, and restricted facility security details', () => {
    const sample =
      'Contact officer@factory.example or 9876543210; Aadhaar 1234 5678 9012; gate passcode = secret99';
    const scan = scanSensitiveInput(sample);
    expect(scan.blocked).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['email', 'phone', 'aadhaar', 'security_layout']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted.text).not.toContain('officer@factory.example');
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).not.toContain('1234 5678 9012');
    expect(redacted.redactionCount).toBeGreaterThanOrEqual(3);
  });

  it('strips forbidden personal and security keys from public record objects', () => {
    const { sanitized, strippedFields } = sanitizePublicRecord({
      id: 'HW-1',
      facilityName: 'Unit X',
      ownerPhone: '9876543210',
      securityLayout: 'CCTV blind spot map',
      summary: 'Check mail test@example.org',
    });

    expect(strippedFields).toEqual(expect.arrayContaining(['ownerPhone', 'securityLayout']));
    expect(sanitized.ownerPhone).toBeUndefined();
    expect(sanitized.securityLayout).toBeUndefined();
    expect(sanitized.summary).not.toContain('test@example.org');
  });

  it('neutralizes CSV spreadsheet formula injection prefixes (CWE-1236)', () => {
    expect(sanitizeCsvCell('=CMD()')).toBe('"\'=CMD()"');
    expect(sanitizeCsvCell('+123')).toBe('"\'+123"');
    expect(sanitizeCsvCell('-SUM(A1)')).toBe('"\'-SUM(A1)"');
    expect(sanitizeCsvCell('@HYPERLINK("x")')).toBe('"\'@HYPERLINK(""x"")"');
    expect(sanitizeCsvCell('  =1+1')).toBe('"\'  =1+1"');
    expect(sanitizeCsvCell('MPCB Form 2')).toBe('"MPCB Form 2"');
  });
});
