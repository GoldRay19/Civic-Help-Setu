import { describe, expect, it } from 'vitest';
import {
  DEMO_FACILITY_RECORDS,
  OFFICIAL_SOURCE_REFERENCES,
} from './catalog.js';
import { containsSensitiveReference, redactSwmInput, safeHttpUrl } from './privacy.js';
import {
  isValidIsoDate,
  validateFacilityRecord,
  validateRequestDraft,
} from './schema.js';
import { clearDraft, loadDraft, saveDraft } from './storage.js';

describe('solidWastePlantMonitor privacy, schema & storage', () => {
  it('validates all catalog demo records and official source references', () => {
    for (const rec of DEMO_FACILITY_RECORDS) {
      const result = validateFacilityRecord(rec);
      expect(result.valid, `${rec.id}: ${result.errors.join(', ')}`).toBe(true);
      expect(rec.dataKind).toBe('illustrative_demo');
    }
    for (const src of OFFICIAL_SOURCE_REFERENCES) {
      expect(src.dataKind).toBe('official_reference');
      expect(isValidIsoDate(src.lastVerifiedAt)).toBe(true);
      expect(safeHttpUrl(src.url)).toBeTruthy();
    }
  });

  it('rejects impossible dates, negative capacities, and unsafe URLs', () => {
    expect(isValidIsoDate('2026-02-31')).toBe(false);
    expect(isValidIsoDate('2026-12-28')).toBe(true);
    expect(safeHttpUrl('javascript:alert(1)')).toBe('');
    expect(safeHttpUrl('data:text/html,hi')).toBe('');
    expect(safeHttpUrl('https://cpcb.gov.in/')).toBe('https://cpcb.gov.in/');

    const bad = {
      ...DEMO_FACILITY_RECORDS[0],
      periodStart: '2026-12-01',
      periodEnd: '2026-01-01',
      sourceUrl: 'javascript:alert(1)',
      capacity: { designCapacityTpd: -10 },
    };
    const res = validateFacilityRecord(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.join(' ')).toContain('periodStart cannot be after periodEnd');
    expect(res.errors.join(' ')).toContain('sourceUrl');
    expect(res.errors.join(' ')).toContain('designCapacityTpd');
  });

  it('redacts personal identifiers, secrets, GPS coordinates, plates, and reference IDs', () => {
    const sample =
      '<b>Note</b> Aadhaar 2345 6789 0123 PAN ABCDE1234F phone 9876543210 email test@example.com coords 18.5204, 73.8567 plate MH12AB1234 IFSC SBIN0001234 UPI rahul@okicici OTP 456789 SWM-2026-445566';
    const cleaned = redactSwmInput(sample);
    expect(containsSensitiveReference(sample)).toBe(true);
    expect(cleaned).not.toContain('<b>');
    expect(cleaned).not.toContain('2345 6789 0123');
    expect(cleaned).not.toContain('ABCDE1234F');
    expect(cleaned).not.toContain('9876543210');
    expect(cleaned).not.toContain('test@example.com');
    expect(cleaned).not.toContain('18.5204');
    expect(cleaned).not.toContain('MH12AB1234');
    expect(cleaned).not.toContain('SBIN0001234');
    expect(cleaned).not.toContain('rahul@okicici');
    expect(cleaned).not.toContain('456789');
    expect(cleaned).not.toContain('SWM-2026-445566');
  });

  it('validates draft fields cleanly', () => {
    const invalid = validateRequestDraft({
      state: '',
      district: '',
      facilityLabel: 'ab',
      reportingPeriod: '',
      officialReferenceUrl: 'ftp://bad.local',
      summary: 'short',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.state).toBeTruthy();
    expect(invalid.errors.district).toBeTruthy();
    expect(invalid.errors.facilityLabel).toBeTruthy();
    expect(invalid.errors.officialReferenceUrl).toBeTruthy();
    expect(invalid.errors.summary).toBeTruthy();

    const valid = validateRequestDraft({
      state: 'Maharashtra',
      district: 'Pune',
      facilityLabel: 'Sector A Plant',
      reportingPeriod: 'FY 2026-27 Q2 (Jul–Sep 2026)',
      officialReferenceUrl: 'https://cpcb.gov.in/',
      summary: 'Requesting signed Form IV annexure for missing reject tonnage.',
    });
    expect(valid.valid).toBe(true);
  });

  it('persists redacted drafts using memory fallback when window is absent', () => {
    clearDraft();
    const res = saveDraft({
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      facilityLabel: 'East Corridor Plant',
      reportingPeriod: 'FY 2026-27 Q1 (Apr–Jun 2026)',
      officialReferenceUrl: 'https://bbmp.gov.in/',
      summary: 'Missing leachate note — phone 9876543210.',
    });
    expect(res.ok).toBe(true);
    const loaded = loadDraft();
    expect(loaded.summary).not.toContain('9876543210');
    expect(loaded.summary).toContain('[REDACTED_PHONE]');
    clearDraft();
  });
});
