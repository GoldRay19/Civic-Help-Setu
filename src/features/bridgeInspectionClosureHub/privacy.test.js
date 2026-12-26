import { describe, expect, it } from 'vitest';
import {
  isShortPublicEmergencyNumber,
  redactPersonalInfo,
  redactStructuralVulnerabilities,
  sanitizePublicText,
  validateOfficialUrl,
} from './privacy.js';

describe('bridgeInspectionClosureHub privacy & safety guards', () => {
  it('redacts personal identifiers (Aadhaar, PAN, email, phone, vehicle plates)', () => {
    const raw =
      'Caller 9876543210 email driver@example.org Aadhaar 1234 5678 9012 PAN ABCDE1234F plate MH-12-AB-1234';
    const cleaned = redactPersonalInfo(raw);

    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('driver@example.org');
    expect(cleaned).not.toContain('1234 5678 9012');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('MH-12-AB-1234');
    expect(cleaned).toContain('[ID redacted]');
    expect(cleaned).toContain('[PAN redacted]');
    expect(cleaned).toContain('[email redacted]');
    expect(cleaned).toContain('[phone redacted]');
    expect(cleaned).toContain('[vehicle number redacted]');
  });

  it('redacts sensitive structural vulnerability details while preserving ordinary traffic wording', () => {
    const vulnText =
      'Crack width 18mm near expansion joint. Tendon fracture detected. Code NDT-DEF-99. Collapse load is 42 tonnes. Pier 3 shows severe shear scour.';
    const result = redactStructuralVulnerabilities(vulnText);

    expect(result.wasRedacted).toBe(true);
    expect(result.redactedRules).toContain('crack_measurement');
    expect(result.redactedRules).toContain('tendon_cable_failure');
    expect(result.redactedRules).toContain('ndt_defect_code');
    expect(result.redactedRules).toContain('failure_threshold');
    expect(result.redactedRules).toContain('exact_pier_defect');
    expect(result.text).not.toContain('18mm');
    expect(result.text).not.toContain('NDT-DEF-99');
    expect(result.text).not.toContain('42 tonnes');

    const safeText = 'West carriageway closed for routine resurfacing. Use approved ring road detour.';
    const safeResult = redactStructuralVulnerabilities(safeText);
    expect(safeResult.wasRedacted).toBe(false);
    expect(safeResult.text).toBe(safeText);
  });

  it('redacts security bypass wording and reports combined sanitization flags', () => {
    const combined = sanitizePublicText(
      'Barrier bypass gap near north gate; witness 9123456789 reported it.\u0007',
    );
    expect(combined.piiRedacted).toBe(true);
    expect(combined.structuralRedacted).toBe(true);
    expect(combined.text).not.toContain('9123456789');
    expect(combined.text).not.toContain('bypass gap');
    expect(combined.text).not.toContain('\u0007');
  });

  it('accepts only valid HTTPS official URLs and blocks unsafe schemes', () => {
    expect(validateOfficialUrl('https://nhai.gov.in/').valid).toBe(true);
    expect(validateOfficialUrl('http://nhai.gov.in/').reason).toBe('non_https');
    expect(validateOfficialUrl('javascript:alert(1)').reason).toBe('non_https');
    expect(validateOfficialUrl('data:text/html,hi').reason).toBe('non_https');
    expect(validateOfficialUrl('').reason).toBe('missing');
    expect(validateOfficialUrl('https://localhost/test').reason).toBe('invalid_host');
  });

  it('allows only short public emergency numbers and rejects mobile numbers', () => {
    expect(isShortPublicEmergencyNumber('112')).toBe(true);
    expect(isShortPublicEmergencyNumber('1033')).toBe(true);
    expect(isShortPublicEmergencyNumber('9876543210')).toBe(false);
    expect(isShortPublicEmergencyNumber('12')).toBe(false);
  });
});
