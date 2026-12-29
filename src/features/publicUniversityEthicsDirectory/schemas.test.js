import { describe, expect, it } from 'vitest';
import {
  COMMITTEE_TYPES,
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  PROCESS_STATES,
  PROCESS_STATE_LIST,
  RECOGNITION_STATUSES,
  SCHEMA_VERSION,
  STUDY_REVIEW_SCOPES,
  assertNoForbiddenOutOfScopeClaims,
  checkInstitutionBoundary,
  createProvenance,
  isValidIsoDate,
  migrateRecordToCurrentVersion,
  sealRecord,
  validateEffectivePeriodBounds,
  validateNormalizedEntity,
  validateProvenanceDates,
} from './schemas.js';

describe('publicUniversityEthicsDirectory schemas (#5612)', () => {
  it('defines distinct committee process states and recognition statuses', () => {
    expect(PROCESS_STATE_LIST).toEqual([
      PROCESS_STATES.ACCEPTING_SUBMISSIONS,
      PROCESS_STATES.SCHEDULED_REVIEW_CYCLE,
      PROCESS_STATES.RECONSTITUTION_OR_PAUSED,
      PROCESS_STATES.UNVERIFIED,
    ]);
    expect(new Set(PROCESS_STATE_LIST).size).toBe(4);
    expect(Object.values(RECOGNITION_STATUSES)).toContain(RECOGNITION_STATUSES.ACTIVE_REGISTERED);
    expect(Object.values(RECOGNITION_STATUSES)).toContain(RECOGNITION_STATUSES.RENEWAL_PENDING);
  });

  it('enforces real calendar date validity, effective period bounds, and provenance date ordering', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);

    expect(
      validateEffectivePeriodBounds({ effectiveFrom: '2026-07-01', effectiveTo: '2027-06-30' })
        .valid,
    ).toBe(true);
    expect(
      validateEffectivePeriodBounds({ effectiveFrom: '2027-06-30', effectiveTo: '2026-07-01' })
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
    expect(
      validateProvenanceDates({
        publishedAt: '2026-12-15',
        retrievedAt: '2026-12-18T10:00:00Z',
        lastVerifiedDate: '',
        retrievalStatus: 'verified',
      }).valid,
    ).toBe(false);
  });

  it('seals deterministic SHA-256 checksums and supports explicit checksumUnavailableReason', () => {
    const sealedDoc = sealRecord({
      id: 'doc-sop-test',
      logicalSeriesId: 'series-doc-sop-test',
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.DOCUMENT,
      dataLayer: DATA_LAYERS.OFFICIAL,
      documentType: DOCUMENT_TYPES.SUBMISSION_SOP,
      title: 'Test University IEC SOP',
      referenceNumber: 'TEST/IEC/SOP/2026',
      authorityId: 'auth-test',
      locationId: 'loc-test',
      committeeId: 'comm-test',
      effectivePeriodId: 'ep-test',
      provenance: createProvenance({
        sourceName: 'Test Public University',
        sourceUrl: 'https://www.unipune.ac.in/ethics',
        referenceNumber: 'TEST/IEC/SOP/2026',
        publishedAt: '2026-12-01',
        retrievedAt: '2026-12-10T09:00:00Z',
        lastVerifiedDate: '2026-12-10',
        documentVersion: '1.0.0',
      }),
    });

    expect(validateNormalizedEntity(sealedDoc).valid).toBe(true);
    expect(sealedDoc.provenance.contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(sealedDoc.provenance.checksum).toBe(`sha256:${sealedDoc.provenance.contentHash}`);

    const unavailableDoc = sealRecord({
      id: 'doc-unavail-test',
      logicalSeriesId: 'series-doc-unavail-test',
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.DOCUMENT,
      dataLayer: DATA_LAYERS.OFFICIAL,
      documentType: DOCUMENT_TYPES.MEETING_NOTICE,
      title: 'Offline PDF Notice',
      referenceNumber: 'TEST/MTG/2026',
      authorityId: 'auth-test',
      locationId: 'loc-test',
      committeeId: 'comm-test',
      effectivePeriodId: 'ep-test',
      provenance: createProvenance({
        sourceName: 'Test University Portal',
        sourceUrl: 'https://www.unipune.ac.in/notice.pdf',
        publishedAt: '2026-12-01',
        retrievedAt: '2026-12-10T09:00:00Z',
        lastVerifiedDate: '2026-12-10',
        documentVersion: '1.0.0',
        retrievalStatus: 'unavailable',
        checksumUnavailableReason: 'Upstream PDF returned HTTP 503.',
      }),
    });
    expect(unavailableDoc.provenance.checksum).toBe('');
    expect(unavailableDoc.provenance.checksumUnavailableReason).toContain('HTTP 503');
  });

  it('validates campus-to-authority institutional boundaries and rejects invalid entities', () => {
    const auth = {
      id: 'auth-mh',
      name: 'SPPU',
      stateCode: 'MH',
      district: 'Pune',
      jurisdictionScope: 'campus',
      coveredCampuses: ['sppu-ganeshkhind'],
    };
    expect(
      checkInstitutionBoundary({
        authority: auth,
        location: { stateCode: 'MH', district: 'Pune', campusCode: 'sppu-ganeshkhind' },
      }).withinBoundary,
    ).toBe(true);
    expect(
      checkInstitutionBoundary({
        authority: auth,
        location: { stateCode: 'DL', district: 'North Delhi', campusCode: 'du-north' },
      }).withinBoundary,
    ).toBe(false);

    const badCommittee = {
      id: 'comm-bad',
      logicalSeriesId: 'series-comm-bad',
      entityType: ENTITY_TYPES.COMMITTEE,
      committeeCode: 'BAD-1',
      committeeName: 'Invalid Committee',
      committeeType: COMMITTEE_TYPES.IEC_BIOMEDICAL,
      authorityId: 'auth-mh',
      locationId: 'loc-1',
      effectivePeriodId: 'ep-1',
      reviewScopes: ['unknown_scope'],
    };
    expect(validateNormalizedEntity(badCommittee).valid).toBe(false);

    const validCommittee = {
      ...badCommittee,
      reviewScopes: [STUDY_REVIEW_SCOPES.HUMAN_BIOMEDICAL],
    };
    expect(validateNormalizedEntity(validCommittee).valid).toBe(true);
  });

  it('migrates legacy v0.9.0 records without inventing dates and rejects out-of-scope approval claims', () => {
    const legacy = {
      schemaVersion: '0.9.0',
      id: 'status-legacy-1',
      entityType: ENTITY_TYPES.STATUS,
      committeeId: 'comm-1',
      authorityId: 'auth-1',
      locationId: 'loc-1',
      effectivePeriodId: 'ep-1',
      status: PROCESS_STATES.ACCEPTING_SUBMISSIONS,
      sourceName: 'Legacy University Portal',
      sourceUrl: 'https://www.du.ac.in/',
      lastVerifiedDate: '2026-12-10',
    };

    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.migrated).toBe(true);
    expect(migrated.record.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.record.processState).toBe(PROCESS_STATES.ACCEPTING_SUBMISSIONS);
    expect(migrated.record.provenance.publishedAt).toBe('');

    expect(() =>
      assertNoForbiddenOutOfScopeClaims({ researchApproved: true }, 'TestRecord'),
    ).toThrow(/Forbidden out-of-scope key/);
    expect(() =>
      assertNoForbiddenOutOfScopeClaims({ ethicsClearanceCertificateId: 'EC-99' }, 'TestRecord'),
    ).toThrow(/Forbidden out-of-scope key/);
    expect(() =>
      assertNoForbiddenOutOfScopeClaims({ paymentTransactionId: 'TXN-1' }, 'TestRecord'),
    ).toThrow(/Forbidden out-of-scope key/);
    expect(() =>
      assertNoForbiddenOutOfScopeClaims(
        { note: 'This study approved by Civic Help Setu automatically.' },
        'TestRecord',
      ),
    ).toThrow(/Forbidden out-of-scope claim/);
  });
});
