import { describe, it, expect } from 'vitest';
import {
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  EQUIPMENT_CATEGORIES,
  EQUIPMENT_STATES,
  EQUIPMENT_STATE_LIST,
  FACILITY_TYPES,
  SCHEMA_VERSION,
  assertNoForbiddenOutOfScopeClaims,
  checkJurisdictionBoundary,
  createProvenance,
  isValidIsoDate,
  migrateRecordToCurrentVersion,
  sealRecord,
  validateEffectivePeriodBounds,
  validateNormalizedEntity,
  validateProvenanceDates,
} from './schemas.js';

describe('districtHealthEquipmentPortal schemas (#5609)', () => {
  it('keeps installed, operational, under_maintenance, and unverified strictly distinct', () => {
    expect(EQUIPMENT_STATE_LIST).toEqual([
      EQUIPMENT_STATES.INSTALLED,
      EQUIPMENT_STATES.OPERATIONAL,
      EQUIPMENT_STATES.UNDER_MAINTENANCE,
      EQUIPMENT_STATES.UNVERIFIED,
    ]);
    expect(new Set(EQUIPMENT_STATE_LIST).size).toBe(4);
  });

  it('validates calendar date validity and effective period ordering', () => {
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);

    expect(
      validateEffectivePeriodBounds({ effectiveFrom: '2026-12-01', effectiveTo: '2026-12-31' })
        .valid,
    ).toBe(true);
    expect(
      validateEffectivePeriodBounds({ effectiveFrom: '2026-12-31', effectiveTo: '2026-12-01' })
        .valid,
    ).toBe(false);
    expect(
      validateEffectivePeriodBounds({ effectiveFrom: '2026-02-30', effectiveTo: null }).valid,
    ).toBe(false);

    expect(
      validateProvenanceDates({
        publishedAt: '2026-12-20T09:00:00Z',
        retrievedAt: '2026-12-19T09:00:00Z',
        lastVerifiedDate: '2026-12-20',
      }).valid,
    ).toBe(false);
    expect(
      validateProvenanceDates({
        publishedAt: '2026-12-20T09:00:00Z',
        retrievedAt: '2026-12-21T09:00:00Z',
        lastVerifiedDate: '2026-12-19',
      }).valid,
    ).toBe(false);
  });

  it('validates normalized entity models and seals deterministic SHA-256 checksums', () => {
    const doc = sealRecord({
      id: 'doc-test-1',
      logicalSeriesId: 'series-doc-test-1',
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.DOCUMENT,
      dataLayer: DATA_LAYERS.OFFICIAL,
      documentType: DOCUMENT_TYPES.MAINTENANCE_NOTICE,
      title: 'AMC Calibration Notice',
      referenceNumber: 'AMC-2026-01',
      authorityId: 'auth-1',
      locationId: 'loc-1',
      equipmentId: 'eq-1',
      effectivePeriodId: 'ep-1',
      summary: 'Calibration scheduled.',
      provenance: createProvenance({
        sourceName: 'District Health Office',
        sourceUrl: 'https://arogya.maharashtra.gov.in/amc',
        referenceNumber: 'AMC-2026-01',
        publishedAt: '2026-12-10T09:00:00Z',
        retrievedAt: '2026-12-11T09:00:00Z',
        lastVerifiedDate: '2026-12-11',
        documentVersion: '1.0.0',
      }),
    });

    expect(validateNormalizedEntity(doc).valid).toBe(true);
    expect(doc.provenance.contentHash).toMatch(/^[0-9a-f]{64}$/);
    expect(doc.provenance.checksum).toBe(`sha256:${doc.provenance.contentHash}`);

    const invalidStatus = {
      id: 'st-bad',
      logicalSeriesId: 'series-st-bad',
      entityType: ENTITY_TYPES.STATUS,
      equipmentId: 'eq-1',
      locationId: 'loc-1',
      authorityId: 'auth-1',
      effectivePeriodId: 'ep-1',
      operationalState: 'maybe_working',
      supportingDocumentIds: [],
      provenance: doc.provenance,
    };
    expect(validateNormalizedEntity(invalidStatus).valid).toBe(false);
  });

  it('migrates legacy v0.9.0 records without inventing missing dates and rejects out-of-scope claims', () => {
    const legacy = {
      schemaVersion: '0.9.0',
      id: 'eq-legacy-1',
      entityType: ENTITY_TYPES.EQUIPMENT,
      locationId: 'loc-1',
      authorityId: 'auth-1',
      equipmentName: 'X-Ray Unit',
      equipmentCategory: EQUIPMENT_CATEGORIES.IMAGING_RADIOLOGY,
      sourceName: 'Legacy Portal',
      sourceUrl: 'https://arogya.maharashtra.gov.in/legacy',
      lastVerifiedDate: '2026-12-15',
    };
    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.migrated).toBe(true);
    expect(migrated.record.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.record.provenance.publishedAt).toBe('');

    expect(() =>
      assertNoForbiddenOutOfScopeClaims({ automaticApproval: true }, 'TestRecord'),
    ).toThrow(/Forbidden out-of-scope key/);
    expect(() =>
      assertNoForbiddenOutOfScopeClaims({ officialCertification: 'Gold' }, 'TestRecord'),
    ).toThrow(/Forbidden out-of-scope key/);
    expect(() =>
      assertNoForbiddenOutOfScopeClaims({ paymentTransactionId: 'TXN-1' }, 'TestRecord'),
    ).toThrow(/Forbidden out-of-scope key/);
    expect(() =>
      assertNoForbiddenOutOfScopeClaims({ legalDetermination: 'Liable' }, 'TestRecord'),
    ).toThrow(/Forbidden out-of-scope key/);

    const boundaryMismatch = checkJurisdictionBoundary({
      location: { stateCode: 'MH', district: 'Pune', facilityType: FACILITY_TYPES.DISTRICT_HOSPITAL },
      authority: { name: 'KA Office', stateCode: 'KA', district: 'Mysuru', jurisdictionScope: 'district' },
    });
    expect(boundaryMismatch.withinBoundary).toBe(false);
  });
});
