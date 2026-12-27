import { describe, expect, it } from 'vitest';
import {
  FACILITY_CATEGORIES,
  JURISDICTION_LEVELS,
  LEGACY_SCHEMA_VERSION,
  SCHEMA_VERSION,
  migrateLegacyRecord,
  validateCitizenDraft,
  validateFacilityRecord,
  validateSourceUrl,
} from './schemas.js';
import { INITIAL_RECORDS } from './catalog.js';

describe('validateSourceUrl', () => {
  it('accepts official HTTPS railway and gov.in domains', () => {
    expect(validateSourceUrl('https://railmadad.indianrailways.gov.in/', { requireOfficialHost: true }).valid).toBe(true);
    expect(validateSourceUrl('https://pgportal.gov.in/', { requireOfficialHost: true }).valid).toBe(true);
  });

  it('rejects non-HTTPS URLs and unofficial hosts for official records', () => {
    expect(validateSourceUrl('http://indianrailways.gov.in/', { requireOfficialHost: true }).valid).toBe(false);
    expect(validateSourceUrl('https://example.com/fake-railway', { requireOfficialHost: true }).valid).toBe(false);
    expect(validateSourceUrl('not-a-url').valid).toBe(false);
    expect(validateSourceUrl('').valid).toBe(false);
  });
});

describe('validateFacilityRecord', () => {
  it('validates complete official records in catalog', () => {
    const railmadad = INITIAL_RECORDS.find((r) => r.id === 'nat-railmadad-lifts');
    const result = validateFacilityRecord(railmadad);
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.missingFields).toEqual([]);
  });

  it('flags incomplete metadata records with missing dates and version', () => {
    const incomplete = INITIAL_RECORDS.find((r) => r.id === 'mun-approach-boundary-incomplete');
    const result = validateFacilityRecord(incomplete);
    expect(result.missingFields).toContain('provenance.publishedAt');
    expect(result.missingFields).toContain('provenance.lastVerifiedAt');
    expect(result.missingFields).toContain('provenance.documentVersion');
  });

  it('rejects user notes marked as verified official sources', () => {
    const invalid = {
      id: 'user-spoof',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: 'user_note',
      facilityCategory: 'lifts',
      jurisdictionLevel: 'agency',
      jurisdictionScope: 'Sample Division',
      escalationTier: 'division',
      title: 'User note attempting verified status',
      issuingAuthority: 'Resident',
      verificationStatus: 'verified',
      provenance: { sourceUrl: 'https://indianrailways.gov.in/' },
    };
    const result = validateFacilityRecord(invalid);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('User-entered notes'))).toBe(true);
  });

  it('warns on division-tier records claiming national rules and municipal premises bleed', () => {
    const badBoundary = {
      id: 'boundary-warn-1',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: 'official_record',
      facilityCategory: 'drinking_water',
      jurisdictionLevel: 'agency',
      jurisdictionScope: 'All-India national rule',
      escalationTier: 'division',
      title: 'Overbroad division scope test',
      issuingAuthority: 'Sample Division',
      verificationStatus: 'verified',
      provenance: {
        sourceUrl: 'https://indianrailways.gov.in/',
        publishedAt: '2026-10-01',
        lastVerifiedAt: '2026-12-01T00:00:00Z',
        documentVersion: '1.0.0',
        retrievalStatus: 'available',
      },
      amendmentHistory: [],
    };
    const result = validateFacilityRecord(badBoundary);
    expect(result.warnings.some((w) => w.includes('single zone or division'))).toBe(true);

    const munWarn = {
      ...badBoundary,
      id: 'boundary-warn-2',
      jurisdictionLevel: 'municipal',
      jurisdictionScope: 'Local City Corp',
      boundaryNote: 'Claims control over platform taps and coach interior.',
    };
    expect(validateFacilityRecord(munWarn).warnings.some((w) => w.includes('Municipal records apply outside'))).toBe(true);
  });

  it('rejects malformed amendment history entries', () => {
    const badAmendment = {
      id: 'bad-am-1',
      schemaVersion: SCHEMA_VERSION,
      dataLayer: 'official_record',
      facilityCategory: 'toilets',
      jurisdictionLevel: 'national',
      jurisdictionScope: 'National',
      escalationTier: 'national_portal',
      title: 'Malformed amendment test',
      issuingAuthority: 'Ministry of Railways',
      verificationStatus: 'verified',
      provenance: {
        sourceUrl: 'https://indianrailways.gov.in/',
        publishedAt: '2026-10-01',
        lastVerifiedAt: '2026-12-01T00:00:00Z',
        documentVersion: '1.0.0',
      },
      amendmentHistory: [{ version: '1.0.0', effectiveDate: 'bad-date', summary: '' }],
    };
    const result = validateFacilityRecord(badAmendment);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('Amendment history entry #1'))).toBe(true);
  });

  it('covers all five facility categories and five jurisdiction levels in catalog', () => {
    const cats = new Set(INITIAL_RECORDS.map((r) => r.facilityCategory));
    const levels = new Set(INITIAL_RECORDS.map((r) => r.jurisdictionLevel));
    for (const c of FACILITY_CATEGORIES) expect(cats.has(c)).toBe(true);
    for (const l of JURISDICTION_LEVELS) expect(levels.has(l)).toBe(true);
  });
});

describe('migrateLegacyRecord', () => {
  it('migrates v0.9.0 records safely to v1.0.0', () => {
    const migrated = migrateLegacyRecord({
      id: 'legacy-1',
      schemaVersion: LEGACY_SCHEMA_VERSION,
      title: 'Legacy lift reference',
      category: 'lifts',
      authority: 'Old Division Office',
      sourceUrl: 'https://indianrailways.gov.in/',
      publishedAt: '2025-01-01',
    });
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.facilityCategory).toBe('lifts');
    expect(migrated.issuingAuthority).toBe('Old Division Office');
    expect(migrated.provenance.sourceUrl).toBe('https://indianrailways.gov.in/');
  });
});

describe('validateCitizenDraft', () => {
  it('accepts valid factual draft and rejects missing fields or bad date', () => {
    expect(
      validateCitizenDraft({
        facilityCategory: 'lifts',
        stationName: 'Demo Junction',
        issueSummary: 'Platform 2 lift doors remained closed with out-of-service board.',
        observedDate: '2026-12-20',
      }).valid,
    ).toBe(true);

    const invalid = validateCitizenDraft({
      facilityCategory: 'invalid',
      stationName: 'A',
      issueSummary: 'short',
      observedDate: '20-12-2026',
    });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.facilityCategory).toBeTruthy();
    expect(invalid.errors.stationName).toBeTruthy();
    expect(invalid.errors.issueSummary).toBeTruthy();
    expect(invalid.errors.observedDate).toBeTruthy();
  });
});
