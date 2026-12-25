import { describe, expect, it } from 'vitest';
import {
  isVerifiedOfficialUrl,
  maskParcelReference,
  maskSurveyReference,
  redactSensitiveText,
  sanitizePartyLabel,
  scanSensitiveInput,
} from './privacy.js';

describe('landSurveyBoundaryNotice privacy & masking (#5472)', () => {
  it('scans and redacts Aadhaar, PAN, phone, email, IFSC, UPI, and credentials', () => {
    const sample =
      'Contact owner@example.com or +91 9876543210, Aadhaar 1234 5678 9012, PAN ABCDE1234F, IFSC SBIN0001234, password=secret';
    const scan = scanSensitiveInput(sample);
    expect(scan.blocked).toBe(true);
    expect(scan.categories).toEqual(
      expect.arrayContaining(['email', 'phone', 'aadhaar', 'pan', 'ifsc', 'credential']),
    );

    const redacted = redactSensitiveText(sample);
    expect(redacted.redactionCount).toBeGreaterThanOrEqual(6);
    expect(redacted.text).not.toContain('owner@example.com');
    expect(redacted.text).not.toContain('9876543210');
    expect(redacted.text).not.toContain('1234 5678 9012');
    expect(redacted.text).not.toContain('ABCDE1234F');
    expect(redacted.text).not.toContain('SBIN0001234');
    expect(redacted.text).not.toContain('secret');
  });

  it('masks parcel references without exposing full parcel identifiers', () => {
    const maskedGat = maskParcelReference('Gat No. 318/2B');
    expect(maskedGat).toContain('Gat No.');
    expect(maskedGat).toContain('***');
    expect(maskedGat).not.toContain('318');

    const maskedKhasra = maskParcelReference('Khasra 142/19A');
    expect(maskedKhasra).toContain('Khasra');
    expect(maskedKhasra).toContain('***');
    expect(maskedKhasra).not.toContain('142');
    expect(maskedKhasra).not.toContain('19A');

    const maskedTS = maskParcelReference('T.S. No. 45/12B');
    expect(maskedTS).toContain('T.S. No.');
    expect(maskedTS).toContain('***');
    expect(maskedTS).not.toContain('45');

    expect(maskParcelReference('')).toBe('PARCEL-UNSPECIFIED');
  });

  it('masks survey references while keeping safe prefix context', () => {
    const masked = maskSurveyReference('TILR/MOJNI/2026/4418');
    expect(masked).toContain('TILR/');
    expect(masked).toContain('***18');
    expect(masked).not.toContain('MOJNI');
    expect(masked).not.toContain('4418');
  });

  it('enforces privacy-safe party labels when PII is entered', () => {
    const safe = sanitizePartyLabel('Co-sharer A', 'Co-sharer 1');
    expect(safe.piiDetected).toBe(false);
    expect(safe.label).toBe('Co-sharer A');

    const unsafe = sanitizePartyLabel('Ramesh 9876543210', 'Co-sharer 2');
    expect(unsafe.piiDetected).toBe(true);
    expect(unsafe.label).toBe('Co-sharer 2 (identifier redacted)');
    expect(unsafe.label).not.toContain('9876543210');
  });

  it('allows only HTTPS .gov.in or .nic.in portal URLs', () => {
    expect(isVerifiedOfficialUrl('https://bhulekh.mahabhumi.gov.in/')).toBe(true);
    expect(isVerifiedOfficialUrl('https://bhunaksha.nic.in/')).toBe(true);
    expect(isVerifiedOfficialUrl('http://bhulekh.mahabhumi.gov.in/')).toBe(false);
    expect(isVerifiedOfficialUrl('https://unofficial-land-portal.example.com/')).toBe(false);
  });
});
