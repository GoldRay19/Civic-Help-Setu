import { describe, expect, it } from 'vitest';
import {
  isAllowedPublicPhone,
  isGovernmentDomain,
  redactDamSecurityDetails,
  redactPersonalInfo,
  sanitizePublicText,
  validateOfficialUrl,
} from './privacy.js';

describe('damSafetyInspectionHub privacy & safety guards (#6210)', () => {
  it('redacts personal identifiers from free text', () => {
    const raw =
      'Contact officer 9876543210 or user@example.org with Aadhaar 1234 5678 9012, PAN ABCDE1234F, vehicle MH 12 AB 3456.';
    const cleaned = redactPersonalInfo(raw);

    expect(cleaned).toContain('[phone redacted]');
    expect(cleaned).toContain('[email redacted]');
    expect(cleaned).toContain('[ID redacted]');
    expect(cleaned).toContain('[PAN redacted]');
    expect(cleaned).toContain('[vehicle number redacted]');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('ABCDE1234F');
  });

  it('redacts operational vulnerabilities and restricted infrastructure details', () => {
    const samples = [
      'SCADA password reset token exposed in note',
      'Seepage coordinate near gallery 3 requires attention',
      'Overtopping threshold is 1450 cumecs before stress',
      'Internal report NDSA-VUL-2026-04 marked urgent',
      'Perimeter cctv blind spot near north fence',
      'Valve chamber no. 2 unlocked at eastern abutment',
    ];

    for (const sample of samples) {
      const result = redactDamSecurityDetails(sample);
      expect(result.wasRedacted).toBe(true);
      expect(result.redactedRules.length).toBeGreaterThan(0);
    }
  });

  it('combines control-char stripping, PII redaction, vulnerability redaction, and length cap', () => {
    const res = sanitizePublicText(
      '  SCADA password abc123 and email test@example.com\u0007  ',
      120,
    );
    expect(res.piiRedacted).toBe(true);
    expect(res.securityRedacted).toBe(true);
    expect(res.text).not.toContain('test@example.com');
    expect(res.text).not.toContain('\u0007');
  });

  it('accepts only valid HTTPS official URLs and blocks unsafe schemes', () => {
    expect(validateOfficialUrl('https://cwc.gov.in/')).toEqual({
      valid: true,
      url: 'https://cwc.gov.in/',
      reason: null,
    });
    expect(validateOfficialUrl('http://cwc.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('http://cwc.gov.in/').reason).toBe('non_https');
    expect(validateOfficialUrl('javascript:alert(1)').valid).toBe(false);
    expect(validateOfficialUrl('data:text/html,hi').valid).toBe(false);
    expect(validateOfficialUrl('https://user:pass@cwc.gov.in/').valid).toBe(false);
    expect(validateOfficialUrl('https://localhost/').valid).toBe(false);
    expect(validateOfficialUrl('').reason).toBe('missing');
  });

  it('permits short public emergency/control-room numbers and toll-free helplines only', () => {
    expect(isAllowedPublicPhone('112')).toBe(true);
    expect(isAllowedPublicPhone('1070')).toBe(true);
    expect(isAllowedPublicPhone('1077')).toBe(true);
    expect(isAllowedPublicPhone('1800-123-4567')).toBe(true);
    expect(isAllowedPublicPhone('9876543210')).toBe(false);
    expect(isAllowedPublicPhone('+919876543210')).toBe(false);
  });

  it('identifies government domains accurately', () => {
    expect(isGovernmentDomain('https://cwc.gov.in/')).toBe(true);
    expect(isGovernmentDomain('https://sachet.ndma.gov.in/')).toBe(true);
    expect(isGovernmentDomain('https://example.org/')).toBe(false);
  });
});
