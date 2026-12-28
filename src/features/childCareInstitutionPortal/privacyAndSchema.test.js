import { describe, expect, it } from 'vitest';
import {
  OFFICIAL_SOURCES,
  SAFE_REPORTING_CHANNELS,
  SAMPLE_INSTITUTIONS,
  STATE_PROFILES,
} from './catalog.js';
import {
  findForbiddenKeys,
  neutralizeCsvCell,
  redactChildSensitiveText,
  stripForbiddenKeys,
  validateMaskedReference,
} from './privacy.js';
import {
  DATA_LAYERS,
  isIsoDateString,
  isOfficialIndianGovUrl,
} from './schema.js';

describe('childCareInstitutionPortal privacy & schema (#6462)', () => {
  it('validates HTTPS .gov.in/.nic.in URLs and ISO dates strictly', () => {
    expect(isOfficialIndianGovUrl('https://missionvatsalya.wcd.gov.in/')).toBe(true);
    expect(isOfficialIndianGovUrl('https://www.indiacode.nic.in/view/legislation/annex/141/')).toBe(true);
    expect(isOfficialIndianGovUrl('http://wcd.gov.in/')).toBe(false);
    expect(isOfficialIndianGovUrl('https://example.com/gov.in')).toBe(false);
    expect(isOfficialIndianGovUrl('not-a-url')).toBe(false);

    expect(isIsoDateString('2026-12-28')).toBe(true);
    expect(isIsoDateString('2026-02-30')).toBe(false);
    expect(isIsoDateString('28-12-2026')).toBe(false);
    expect(isIsoDateString('')).toBe(false);
  });

  it('keeps catalog free of forbidden PII or unsupported rating keys and uses official HTTPS sources', () => {
    expect(findForbiddenKeys(SAMPLE_INSTITUTIONS)).toEqual([]);
    expect(findForbiddenKeys(OFFICIAL_SOURCES)).toEqual([]);
    expect(findForbiddenKeys(STATE_PROFILES)).toEqual([]);
    expect(findForbiddenKeys(SAFE_REPORTING_CHANNELS)).toEqual([]);

    for (const src of OFFICIAL_SOURCES) {
      expect(isOfficialIndianGovUrl(src.url)).toBe(true);
      expect(isIsoDateString(src.publishedAt)).toBe(true);
      expect(isIsoDateString(src.verifiedAt)).toBe(true);
      expect(src.jurisdiction.length).toBeGreaterThan(2);
    }

    for (const inst of SAMPLE_INSTITUTIONS) {
      expect(inst.dataLayer).toBe(DATA_LAYERS.ILLUSTRATIVE_SAMPLE);
      expect(isOfficialIndianGovUrl(inst.provenance.sourceUrl)).toBe(true);
      expect(isIsoDateString(inst.provenance.verifiedAt)).toBe(true);
      expect(inst.institutionCode.startsWith('SAMPLE-')).toBe(true);
    }
  });

  it('redacts child-identifying text, phone numbers, Aadhaar, PAN, emails, and honorific names', () => {
    const sample =
      'Child: Aarav Kumar, Aadhaar 1234 5678 9012, phone 9876543210, email user@example.org, PAN ABCDE1234F, Master Rohan Verma';
    const result = redactChildSensitiveText(sample);

    expect(result.hadRedactions).toBe(true);
    expect(result.sanitized).not.toContain('Aarav Kumar');
    expect(result.sanitized).not.toContain('1234 5678 9012');
    expect(result.sanitized).not.toContain('9876543210');
    expect(result.sanitized).not.toContain('user@example.org');
    expect(result.sanitized).not.toContain('ABCDE1234F');
    expect(result.sanitized).not.toContain('Rohan Verma');
    expect(result.redactions).toEqual(
      expect.arrayContaining(['aadhaar', 'pan', 'email', 'phone', 'labeled_identity', 'honorific_name'])
    );
  });

  it('validates masked references and rejects PII or unmasked long numbers', () => {
    expect(validateMaskedReference('ref-mh-2026-xx12')).toEqual({
      valid: true,
      value: 'REF-MH-2026-XX12',
      error: '',
    });
    expect(validateMaskedReference('').valid).toBe(false);
    expect(validateMaskedReference('ab').valid).toBe(false);
    expect(validateMaskedReference('child name here').valid).toBe(false);
    expect(validateMaskedReference('9876543210').valid).toBe(false);
    expect(validateMaskedReference('REF-1234567').valid).toBe(false);
    expect(validateMaskedReference('test@example.com').valid).toBe(false);
  });

  it('strips forbidden keys recursively and neutralizes CSV formula injection', () => {
    const cleaned = stripForbiddenKeys({
      displayName: 'Sample Home',
      childName: 'Should disappear',
      rating: 4.5,
      nested: { safetyScore: 99, district: 'Pune' },
    });
    expect(cleaned).toEqual({
      displayName: 'Sample Home',
      nested: { district: 'Pune' },
    });
    expect(neutralizeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(neutralizeCsvCell('+1+2')).toBe('"\'+1+2"');
    expect(neutralizeCsvCell('Normal text')).toBe('"Normal text"');
  });
});
