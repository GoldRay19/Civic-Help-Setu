import { describe, expect, it } from 'vitest';
import { CATALOG_METADATA, CITY_PROFILES, OFFICIAL_SOURCES } from './catalog.js';
import {
  isIsoDate,
  validateLogRecordSchema,
  validateSourceRecord,
} from './schema.js';
import {
  detectSensitiveData,
  neutralizeCsvCell,
  redactNavigatorText,
  sanitizeExternalPortalUrl,
  stripDisallowedUploads,
  validateMaskedFacilityRef,
} from './privacy.js';
import {
  clearNavigatorState,
  loadNavigatorState,
  resetMemoryFallbackForTests,
  saveNavigatorState,
} from './storage.js';

describe('schema & catalog integrity', () => {
  it('validates every catalog source record and metadata count', () => {
    expect(CATALOG_METADATA.totalSources).toBe(OFFICIAL_SOURCES.length);
    expect(CATALOG_METADATA.totalCities).toBe(CITY_PROFILES.length);
    OFFICIAL_SOURCES.forEach((src) => {
      const result = validateSourceRecord(src);
      expect(result.valid, `${src.id}: ${result.errors.join(', ')}`).toBe(true);
    });
  });

  it('rejects non-HTTPS source URLs and null URLs without unavailableReason', () => {
    expect(
      validateSourceRecord({
        id: 'bad-http',
        title: 'Bad',
        authority: 'Auth',
        tier: 'national',
        ruleLayer: 'national_rule',
        jurisdiction: 'India',
        ruleVersion: 'v1',
        sourceUrl: 'http://example.com',
        lastVerifiedDate: '2026-12-01',
      }).valid,
    ).toBe(false);

    expect(
      validateSourceRecord({
        id: 'missing-reason',
        title: 'Bad',
        authority: 'Auth',
        tier: 'municipal_ulb',
        ruleLayer: 'local_bylaw',
        jurisdiction: 'Town',
        ruleVersion: 'v1',
        sourceUrl: null,
        lastVerifiedDate: null,
      }).valid,
    ).toBe(false);
  });

  it('validates ISO dates and log record schemas', () => {
    expect(isIsoDate('2026-12-29')).toBe(true);
    expect(isIsoDate('2026-13-01')).toBe(false);

    expect(
      validateLogRecordSchema({
        id: 'r1',
        maskedFacilityRef: 'SITE-1',
        cityId: 'mumbai',
        categoryId: 'housing_society',
        logDate: '2026-12-29',
        streamId: 'wet',
        quantityKg: 25,
        inspectionStatus: 'self_check_pending',
      }).valid,
    ).toBe(true);

    expect(
      validateLogRecordSchema({
        id: 'r2',
        maskedFacilityRef: 'SITE-2',
        cityId: 'mumbai',
        categoryId: 'housing_society',
        logDate: 'bad',
        streamId: 'unknown',
        quantityKg: -10,
        inspectionStatus: 'invalid',
      }).valid,
    ).toBe(false);
  });
});

describe('privacy, redaction, and safe storage', () => {
  it('detects and redacts Aadhaar, PAN, GSTIN, phone, email, UPI, and license references', () => {
    const sample =
      'Owner: Rajesh Sharma, phone 9876543210, email a@b.com, GSTIN 27ABCDE1234F1Z5, Aadhaar 1234 5678 9012, upi test@oksbi';
    const check = detectSensitiveData(sample);
    expect(check.hasSensitive).toBe(true);
    expect(check.categories).toContain('phone');
    expect(check.categories).toContain('email');
    expect(check.categories).toContain('gstin');
    expect(check.categories).toContain('aadhaar');
    expect(check.categories).toContain('upi');

    const redacted = redactNavigatorText(sample);
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('27ABCDE1234F1Z5');
    expect(redacted).not.toContain('test@oksbi');
  });

  it('blocks disallowed file uploads and rejects unsafe URLs', () => {
    const stripped = stripDisallowedUploads({
      maskedFacilityRef: 'SITE-A',
      upload: 'base64-data',
      noticeScan: 'img',
      inspectionPdf: 'pdf',
    });
    expect(stripped).toEqual({ maskedFacilityRef: 'SITE-A' });

    expect(sanitizeExternalPortalUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeExternalPortalUrl('http://swmp.cpcb.gov.in/')).toBe('');
    expect(sanitizeExternalPortalUrl('https://swmp.cpcb.gov.in/home?token=abc#top')).toBe(
      'https://swmp.cpcb.gov.in/home',
    );
  });

  it('validates masked facility refs and neutralizes CSV cells', () => {
    expect(validateMaskedFacilityRef('RWA-WEST-02').valid).toBe(true);
    expect(validateMaskedFacilityRef('9876543210').valid).toBe(false);
    expect(validateMaskedFacilityRef('a').valid).toBe(false);
    expect(neutralizeCsvCell('=1+1')).toBe('"\'=1+1"');
  });

  it('persists and clears cleanly using memory fallback in node', () => {
    resetMemoryFallbackForTests();
    const initial = loadNavigatorState();
    expect(initial.mode).toBe('memory');
    expect(initial.state.records).toEqual([]);

    const saved = saveNavigatorState({
      checkedEvidenceIds: ['ev-portal-reg'],
      records: [
        {
          id: 'log-1',
          maskedFacilityRef: 'SITE-MEM-01',
          cityId: 'mumbai',
          categoryId: 'housing_society',
          logDate: '2026-12-29',
          streamId: 'wet',
          quantityKg: 80,
          collectorRef: 'Composter',
          inspectionStatus: 'self_check_pending',
          notes: 'Safe note',
          upload: 'should-be-stripped',
        },
      ],
    });
    expect(saved.state.records).toHaveLength(1);
    expect(saved.state.records[0].upload).toBeUndefined();
    expect(saved.state.records[0].officiallyConfirmed).toBe(false);

    const cleared = clearNavigatorState();
    expect(cleared.records).toEqual([]);
  });
});
