import { describe, it, expect } from 'vitest';
import { OFFICIAL_SOURCES, SYNTHETIC_TRANSPARENCY_SAMPLES, GLOSSARY_TERMS } from './catalog.js';
import {
  detectSensitiveInput,
  formatMaskedLocalRef,
  safeOfficialLink,
  sanitizeCsvCell,
  scanObjectForPii,
  scrubSensitiveText,
  stripDisallowedUploadKeys,
} from './privacy.js';
import { isOfficialGovUrl } from './schemas.js';

describe('districtLegalAidTransparencyPortal — privacy & URL security', () => {
  it('contains zero real personal information across catalog sources, samples, and glossary', () => {
    expect(scanObjectForPii(OFFICIAL_SOURCES, 'OFFICIAL_SOURCES')).toEqual([]);
    expect(scanObjectForPii(SYNTHETIC_TRANSPARENCY_SAMPLES, 'SYNTHETIC_SAMPLES')).toEqual([]);
    expect(scanObjectForPii(GLOSSARY_TERMS, 'GLOSSARY_TERMS')).toEqual([]);
  });

  it('redacts Aadhaar/VID, PAN, phone, email, CNR, FIR, prisoner IDs, bank/IFSC/UPI, OTP, and labeled names', () => {
    const raw = [
      'Aadhaar 1234 5678 9012',
      'VID 1234 5678 9012 3456',
      'PAN ABCDE1234F',
      'Phone +91 98000 00001',
      'Email person@example.invalid',
      'CNR MHPU010012342026',
      'FIR No. 45/2026',
      'UTP-99441',
      'LSAMS-2026-884412',
      'IFSC SBIN0001234',
      'UPI testuser@oksbi',
      'A/C No: 123456789012',
      'OTP: 445566',
      'Applicant: Sample Citizen',
      '<script>alert(1)</script>',
    ].join('; ');

    const scrubbed = scrubSensitiveText(raw);
    expect(scrubbed).not.toContain('1234 5678 9012');
    expect(scrubbed).not.toContain('ABCDE1234F');
    expect(scrubbed).not.toContain('98000 00001');
    expect(scrubbed).not.toContain('person@example.invalid');
    expect(scrubbed).not.toContain('MHPU010012342026');
    expect(scrubbed).not.toContain('45/2026');
    expect(scrubbed).not.toContain('UTP-99441');
    expect(scrubbed).not.toContain('884412');
    expect(scrubbed).not.toContain('SBIN0001234');
    expect(scrubbed).not.toContain('testuser@oksbi');
    expect(scrubbed).not.toContain('445566');
    expect(scrubbed).not.toContain('Sample Citizen');
    expect(scrubbed).not.toContain('<script>');
  });

  it('detects sensitive input patterns for live UI warnings', () => {
    expect(detectSensitiveInput('LOCAL-01').hasSensitive).toBe(false);
    expect(detectSensitiveInput('9800000001').hasSensitive).toBe(true);
    expect(detectSensitiveInput('FIR 12/2026').hasSensitive).toBe(true);
    expect(detectSensitiveInput('test@example.invalid').hasSensitive).toBe(true);
    expect(detectSensitiveInput('LSAMS-2026-9911').hasSensitive).toBe(true);
  });

  it('masks raw sensitive references and long digit runs', () => {
    expect(formatMaskedLocalRef('LOCAL-01')).toBe('LOCAL-01');
    expect(formatMaskedLocalRef('REF-202604')).toBe('REF-***04');
    expect(formatMaskedLocalRef('9800000001')).toMatch(/^MASKED-\*\*\*/);
    expect(formatMaskedLocalRef('LSAMS-2026-9912')).toMatch(/^MASKED-\*\*\*/);
  });

  it('blocks spoofed domains, http, embedded credentials, and query strings', () => {
    expect(isOfficialGovUrl('https://nalsa.gov.in/legal-aid/')).toBe(true);
    expect(isOfficialGovUrl('https://kslsa.kar.nic.in/')).toBe(true);
    expect(isOfficialGovUrl('http://nalsa.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://nalsa.gov.in.evil.example/')).toBe(false);
    expect(isOfficialGovUrl('https://nalsa.gov.in@evil.example/')).toBe(false);
    expect(isOfficialGovUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialGovUrl('https://example.org/')).toBe(false);

    expect(safeOfficialLink('https://nalsa.gov.in/lsams/?token=secret#frag')).toBe(
      'https://nalsa.gov.in/lsams/',
    );
    expect(safeOfficialLink('https://nalsa.gov.in.evil.example/')).toBe('');
  });

  it('strips disallowed upload keys recursively', () => {
    const cleaned = stripDisallowedUploadKeys({
      summary: 'safe',
      photo: 'data:image/png;base64,abc',
      nested: {
        aadhaarFile: 'secret.pdf',
        note: 'keep',
      },
    });
    expect(cleaned).toEqual({
      summary: 'safe',
      nested: { note: 'keep' },
    });
  });

  it('neutralizes CSV formula prefixes', () => {
    expect(sanitizeCsvCell('=1+1')).toBe(`"'=1+1"`);
    expect(sanitizeCsvCell('+SUM(A1:A2)')).toBe(`"'+SUM(A1:A2)"`);
    expect(sanitizeCsvCell('@cmd')).toBe(`"'@cmd"`);
  });
});
