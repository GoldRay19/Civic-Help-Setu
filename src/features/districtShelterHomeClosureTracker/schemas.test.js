import { describe, expect, it } from 'vitest';
import {
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  FINDING_CATEGORIES,
  HOME_CATEGORIES,
  SCHEMA_VERSION,
  SEVERITY_BANDS,
  TRACKING_STATES,
  TRACKING_STATE_LIST,
  assertNoForbiddenOutOfScopeClaims,
  checkDistrictJurisdictionBoundary,
  createProvenance,
  isValidIsoDate,
  migrateRecordToCurrentVersion,
  sealRecord,
  validateEffectivePeriodBounds,
  validateNormalizedEntity,
  validateProvenanceDates,
} from './schemas.js';

describe('districtShelterHomeClosureTracker schemas (#5614)', () => {
  it('enforces strict separation between recommendations, authority responses, and verified closures', () => {
    expect(TRACKING_STATE_LIST).toEqual([
      TRACKING_STATES.RECOMMENDATION_PUBLISHED,
      TRACKING_STATES.AUTHORITY_RESPONSE_RECORDED,
      TRACKING_STATES.FOLLOW_UP_PENDING_VERIFICATION,
      TRACKING_STATES.VERIFIED_CLOSURE,
      TRACKING_STATES.UNVERIFIED,
    ]);

    const authorityOnlyClaimingClosure = sealRecord({
      id: 'status-invalid-closure',
      logicalSeriesId: 'series-status-invalid-closure',
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.STATUS,
      dataLayer: DATA_LAYERS.OFFICIAL,
      recommendationId: 'rec-1',
      authorityId: 'auth-1',
      locationId: 'loc-1',
      effectivePeriodId: 'ep-1',
      trackingState: TRACKING_STATES.AUTHORITY_RESPONSE_RECORDED,
      verifiedClosureRecorded: true,
      recommendationDocumentId: 'doc-init',
      authorityResponseDocumentId: 'doc-atr',
      authorityActionDate: '2026-11-10',
      supportingDocumentIds: ['doc-init', 'doc-atr'],
      provenance: createProvenance({
        sourceName: 'District Portal',
        sourceUrl: 'https://pune.gov.in/',
        publishedAt: '2026-11-10',
        retrievedAt: '2026-11-11T10:00:00Z',
        lastVerifiedDate: '2026-11-11',
        documentVersion: '1.0.0',
      }),
    });
    expect(validateNormalizedEntity(authorityOnlyClaimingClosure).valid).toBe(false);

    const verifiedWithoutDistinctFollowUp = sealRecord({
      id: 'status-same-doc-closure',
      logicalSeriesId: 'series-status-same-doc',
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.STATUS,
      dataLayer: DATA_LAYERS.OFFICIAL,
      recommendationId: 'rec-1',
      authorityId: 'auth-1',
      locationId: 'loc-1',
      effectivePeriodId: 'ep-1',
      trackingState: TRACKING_STATES.VERIFIED_CLOSURE,
      verifiedClosureRecorded: true,
      recommendationDocumentId: 'doc-init',
      followUpInspectionDocumentId: 'doc-init',
      followUpInspectionDate: '2026-11-20',
      supportingDocumentIds: ['doc-init'],
      provenance: createProvenance({
        sourceName: 'District Portal',
        sourceUrl: 'https://pune.gov.in/',
        publishedAt: '2026-11-20',
        retrievedAt: '2026-11-21T10:00:00Z',
        lastVerifiedDate: '2026-11-21',
        documentVersion: '1.0.0',
      }),
    });
    const res = validateNormalizedEntity(verifiedWithoutDistinctFollowUp);
    expect(res.valid).toBe(false);
    expect(res.errors.join(' ')).toContain('followUpInspectionDocumentId');
  });

  it('enforces real calendar date validity, effective period bounds, and provenance date ordering', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);

    expect(
      validateEffectivePeriodBounds({ effectiveFrom: '2026-04-01', effectiveTo: '2027-03-31' })
        .valid,
    ).toBe(true);
    expect(
      validateEffectivePeriodBounds({ effectiveFrom: '2027-03-31', effectiveTo: '2026-04-01' })
        .valid,
    ).toBe(false);
    expect(
      validateEffectivePeriodBounds({ effectiveFrom: '2026-02-30', effectiveTo: null }).valid,
    ).toBe(false);

    expect(
      validateProvenanceDates({
        publishedAt: '2026-12-15',
        retrievedAt: '2026-12-14T10:00:00Z',
        lastVerifiedDate: '2026-12-15',
        retrievalStatus: 'verified',
      }).valid,
    ).toBe(false);
    expect(
      validateProvenanceDates({
        publishedAt: '2026-12-15',
        retrievedAt: '2026-12-18T10:00:00Z',
        lastVerifiedDate: '2026-12-14',
        retrievalStatus: 'verified',
      }).valid,
    ).toBe(false);

    const badTargetDateRec = sealRecord({
      id: 'rec-bad-dates',
      logicalSeriesId: 'series-rec-bad-dates',
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.RECOMMENDATION,
      dataLayer: DATA_LAYERS.OFFICIAL,
      recommendationCode: 'REC-BAD-1',
      title: 'Test Recommendation',
      findingCategory: FINDING_CATEGORIES.SANITATION_WATER_HYGIENE,
      severityBand: SEVERITY_BANDS.HIGH_PRIORITY,
      issuedDate: '2026-11-15',
      targetActionDate: '2026-11-01',
      sourceInspectionDocumentId: 'doc-1',
      responsibleAuthorityId: 'auth-1',
      oversightAuthorityId: 'auth-1',
      locationId: 'loc-1',
      effectivePeriodId: 'ep-1',
      provenance: createProvenance({
        sourceName: 'District Portal',
        sourceUrl: 'https://pune.gov.in/',
        publishedAt: '2026-11-15',
        retrievedAt: '2026-11-16T10:00:00Z',
        lastVerifiedDate: '2026-11-16',
        documentVersion: '1.0.0',
      }),
    });
    expect(validateNormalizedEntity(badTargetDateRec).valid).toBe(false);
  });

  it('seals SHA-256 checksums, supports checksumUnavailableReason, validates boundaries, and blocks out-of-scope claims', () => {
    const sealedDoc = sealRecord({
      id: 'doc-followup-ok',
      logicalSeriesId: 'series-doc-followup-ok',
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.DOCUMENT,
      dataLayer: DATA_LAYERS.OFFICIAL,
      documentType: DOCUMENT_TYPES.FOLLOW_UP_INSPECTION_REPORT,
      title: 'Follow-Up Shelter Inspection Report',
      referenceNumber: 'PUNE/WCD/FU/2026/09',
      authorityId: 'auth-pune',
      locationId: 'loc-pune',
      effectivePeriodId: 'ep-1',
      followUpInspectionDate: '2026-12-10',
      provenance: createProvenance({
        sourceName: 'Pune Portal',
        sourceUrl: 'https://pune.gov.in/',
        referenceNumber: 'PUNE/WCD/FU/2026/09',
        publishedAt: '2026-12-11',
        retrievedAt: '2026-12-12T09:00:00Z',
        lastVerifiedDate: '2026-12-12',
        documentVersion: '1.0.0',
      }),
    });
    expect(validateNormalizedEntity(sealedDoc).valid).toBe(true);
    expect(sealedDoc.provenance.checksum).toMatch(/^sha256:[0-9a-f]{64}$/);

    const unavailDoc = sealRecord({
      id: 'doc-unavail',
      logicalSeriesId: 'series-doc-unavail',
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.DOCUMENT,
      dataLayer: DATA_LAYERS.OFFICIAL,
      documentType: DOCUMENT_TYPES.FOLLOW_UP_INSPECTION_REPORT,
      title: 'Offline Follow-Up PDF',
      referenceNumber: 'EKM/SJD/FU/2026/99',
      authorityId: 'auth-ekm',
      locationId: 'loc-ekm',
      effectivePeriodId: 'ep-1',
      provenance: createProvenance({
        sourceName: 'Ernakulam Portal',
        sourceUrl: 'https://ernakulam.nic.in/fu.pdf',
        referenceNumber: 'EKM/SJD/FU/2026/99',
        retrievalStatus: 'unavailable',
        checksumUnavailableReason: 'HTTP 503 during fetch.',
        documentVersion: '1.0.0',
      }),
    });
    expect(unavailDoc.provenance.checksum).toBe('');
    expect(unavailDoc.provenance.checksumUnavailableReason).toContain('HTTP 503');

    expect(
      checkDistrictJurisdictionBoundary({
        authority: {
          name: 'Pune District WCD',
          stateCode: 'MH',
          district: 'Pune',
          jurisdictionScope: 'district',
        },
        location: {
          homeName: 'Chennai Shelter',
          homeCategory: HOME_CATEGORIES.DESTITUTE_REHAB_HOME,
          stateCode: 'TN',
          district: 'Chennai',
        },
      }).withinBoundary,
    ).toBe(false);

    expect(() =>
      assertNoForbiddenOutOfScopeClaims({ facilitySafetyCertified: true }, 'Test'),
    ).toThrow(/Forbidden out-of-scope key/);
    expect(() =>
      assertNoForbiddenOutOfScopeClaims(
        { note: 'Facility safety certified by Civic Help Setu.' },
        'Test',
      ),
    ).toThrow(/Forbidden out-of-scope claim text/);

    const migrated = migrateRecordToCurrentVersion({
      schemaVersion: '0.9.0',
      id: 'legacy-status-1',
      entityType: ENTITY_TYPES.STATUS,
      recommendationId: 'rec-1',
      authorityId: 'auth-1',
      locationId: 'loc-1',
      effectivePeriodId: 'ep-1',
      recommendationDocumentId: 'doc-init',
      status: TRACKING_STATES.RECOMMENDATION_PUBLISHED,
      sourceName: 'Legacy Register',
      sourceUrl: '',
    });
    expect(migrated.migrated).toBe(true);
    expect(migrated.record.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.record.provenance.lastVerifiedDate).toBe('');
    expect(migrated.record.provenance.sourceUrl).toBe('');
    expect(migrated.record.verifiedClosureRecorded).toBe(false);
  });
});
