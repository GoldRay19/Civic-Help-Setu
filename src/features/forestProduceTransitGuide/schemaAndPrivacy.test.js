import { describe, expect, it } from 'vitest';
import { SAMPLE_SCENARIOS } from './catalog.js';
import {
  detectSensitivePatterns,
  escapeCsvCell,
  maskTransitReference,
  redactTransitNote,
  safeHttpsUrl,
  safeShareableHttpsUrl,
  sanitizePrepRecordForStorage,
} from './privacy.js';
import {
  isAllowedOfficialHost,
  isValidIsoDate,
  validateCorrectionDraft,
  validateOfficialUrl,
  validateQuantityInput,
  validateTransitPrepDraft,
} from './schema.js';
import {
  clearGuideState,
  loadGuideState,
  saveGuideState,
} from './storage.js';

describe('schema validation and official URL allowlist (#6452)', () => {
  it('validates strict calendar ISO dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-04-31')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('1800-01-01')).toBe(false);
    expect(isValidIsoDate(null)).toBe(false);
  });

  it('permits verified HTTPS official hosts and rejects lookalike/insecure URLs', () => {
    expect(isAllowedOfficialHost('ntps.nic.in')).toBe(true);
    expect(isAllowedOfficialHost('sub.ntps.nic.in')).toBe(true);
    expect(isAllowedOfficialHost('ntps.nic.in.evil.com')).toBe(false);
    expect(isAllowedOfficialHost('evil-ntps.nic.in')).toBe(false);

    expect(validateOfficialUrl('https://ntps.nic.in/')).toBe('https://ntps.nic.in/');
    expect(validateOfficialUrl('http://ntps.nic.in/')).toBeNull();
    expect(validateOfficialUrl('https://user:pass@ntps.nic.in/')).toBeNull();
    expect(validateOfficialUrl('https://ntps.nic.in:8443/')).toBeNull();
    expect(validateOfficialUrl('javascript:alert(1)')).toBeNull();
    expect(validateOfficialUrl('https://example.org/forest')).toBeNull();
  });

  it('validates quantity inputs and draft/correction forms', () => {
    expect(validateQuantityInput('', 'quintal').valid).toBe(true);
    expect(validateQuantityInput('12.5', 'quintal')).toEqual({
      valid: true,
      numeric: 12.5,
      error: null,
    });
    expect(validateQuantityInput('-5', 'quintal').valid).toBe(false);
    expect(validateQuantityInput('0', 'quintal').valid).toBe(false);
    expect(validateQuantityInput('abc', 'quintal').valid).toBe(false);
    expect(validateQuantityInput('2000000', 'quintal').valid).toBe(false);

    const badDraft = validateTransitPrepDraft({
      shortLabel: 'ab',
      stateId: 'maharashtra',
      produceCategory: 'mfp_non_nationalized',
      originTenure: 'cfr_gram_sabha',
      movementScope: 'headload_local_sale',
      districtTier: 'fifth_schedule_pesa',
      departmentTrack: 'gram_sabha_tribal',
      serviceVariation: 'gram_sabha_frc',
      plannedDate: '2026-02-30',
      quantityValue: '-1',
      quantityUnit: 'kg',
    });
    expect(badDraft.valid).toBe(false);
    expect(badDraft.errors.length).toBeGreaterThanOrEqual(3);

    const badCorr = validateCorrectionDraft({
      category: 'outdated_rule',
      description: 'too short',
      replacementUrl: 'https://untrusted-site.com/test',
    });
    expect(badCorr.valid).toBe(false);
    expect(badCorr.errors).toHaveLength(2);
  });
});

describe('privacy redaction, masking, CSV safety & storage fallback (#6452)', () => {
  it('detects and redacts personal IDs, vehicle plates, compartment refs, and permit numbers', () => {
    const raw =
      'Driver Name: Sample Person, phone 9876543210, Aadhaar 1234 5678 9012, Vehicle MH12AB1234, TP-2026-8812, Compartment C-42, test@example.org';
    const findings = detectSensitivePatterns(raw);
    expect(findings).toEqual(
      expect.arrayContaining([
        'phone number',
        'Aadhaar-like 12-digit number',
        'email address',
        'vehicle no',
        'transit ref',
        'location ref',
        'name',
      ])
    );

    const redacted = redactTransitNote(raw);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('MH12AB1234');
    expect(redacted).not.toContain('TP-2026-8812');
    expect(redacted).not.toContain('C-42');
    expect(redacted).not.toContain('test@example.org');
    expect(redacted).toContain('[REDACTED_VEHICLE_NO]');
    expect(redacted).toContain('[REDACTED_TRANSIT_REF]');
  });

  it('masks transit references and prevents CSV formula injection', () => {
    expect(maskTransitReference('')).toBe('Not recorded');
    expect(maskTransitReference('TP-2026-9941')).toBe('[MASKED_REF:***41]');
    expect(maskTransitReference('[MASKED_REF:***4A]')).toBe('[MASKED_REF:***4A]');

    expect(escapeCsvCell('=CMD("calc")')).toBe(`"'=CMD(""calc"")"`);
    expect(escapeCsvCell('+1234')).toBe(`"'+1234"`);
    expect(escapeCsvCell('-1234')).toBe(`"'-1234"`);
    expect(escapeCsvCell('@SUM(A1)')).toBe(`"'@SUM(A1)"`);
    expect(safeHttpsUrl('http://ntps.nic.in')).toBe('');
    expect(safeShareableHttpsUrl('https://ntps.nic.in/track?id=secret123#frag')).toBe(
      'https://ntps.nic.in/track'
    );
  });

  it('sanitizes draft records and ensures sample scenarios contain zero real PII', () => {
    const cleaned = sanitizePrepRecordForStorage({
      shortLabel: '<script>alert(1)</script>Bamboo check MH12AB1234',
      rawReference: 'NOC-2026-7712',
      notes: 'Contact 9876543210 at 20.1234, 79.1234',
    });
    expect(cleaned.shortLabel).not.toContain('<script>');
    expect(cleaned.shortLabel).toContain('[REDACTED_VEHICLE_NO]');
    expect(cleaned.maskedReference).toBe('[MASKED_REF:***12]');
    expect(cleaned.notes).toContain('[REDACTED_PHONE]');
    expect(cleaned.notes).toContain('[REDACTED_LOCATION]');

    for (const sample of SAMPLE_SCENARIOS) {
      expect(sample.isSample).toBe(true);
      const findings = detectSensitivePatterns(`${sample.shortLabel} ${sample.districtHint} ${sample.notes}`);
      expect(findings).toEqual([]);
    }
  });

  it('persists safely and falls back to memory if storage throws', () => {
    const throwingStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('quota exceeded');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };

    const res = saveGuideState(
      {
        stateId: 'odisha',
        userDrafts: [{ shortLabel: 'Demo', rawReference: 'TP-9912' }],
      },
      throwingStorage
    );
    expect(res.persisted).toBe(false);
    expect(res.backend).toBe('memory');

    const loaded = loadGuideState();
    expect(loaded.stateId).toBe('odisha');
    expect(loaded.userDrafts[0].maskedReference).toBe('[MASKED_REF:***12]');
    clearGuideState();
  });
});
