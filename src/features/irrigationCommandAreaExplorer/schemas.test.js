import { describe, expect, it } from 'vitest';
import {
  DATA_LAYERS,
  ENTITY_TYPES,
  PARCEL_APPLICABILITY_MODES,
  SCHEMA_VERSION,
  SEASONS,
  assertNoForbiddenOutOfScopeClaims,
  checkJurisdictionBoundary,
  compareSemver,
  computeRecordChecksum,
  createEffectivePeriod,
  createProvenance,
  diffRecordVersions,
  evaluateEffectivePeriod,
  isDateOrderValid,
  isValidIsoDate,
  migrateRecordToCurrentVersion,
  normalizeMapLayer,
  sealRecord,
} from './schemas.js';

describe('schemas: normalized models, date validity, checksums & boundaries (#5610)', () => {
  it('computes deterministic SHA-256 checksums independent of key order and leaves unavailable checksums null', () => {
    const recA = {
      id: 'doc-1',
      entityType: ENTITY_TYPES.DOCUMENT,
      notifiedCcaHectares: 1200,
      provenance: createProvenance({
        sourceName: 'Maharashtra WRD',
        sourceUrl: 'https://wrd.maharashtra.gov.in/',
        publishedAt: '2026-11-01',
        retrievedAt: '2026-12-18T09:00:00Z',
        lastVerifiedDate: '2026-12-18',
      }),
      archivedHistory: [],
    };
    const recB = {
      archivedHistory: [{ id: 'old' }],
      provenance: createProvenance({
        lastVerifiedDate: '2026-12-18',
        retrievedAt: '2026-12-18T09:00:00Z',
        publishedAt: '2026-11-01',
        sourceUrl: 'https://wrd.maharashtra.gov.in/',
        sourceName: 'Maharashtra WRD',
      }),
      notifiedCcaHectares: 1200,
      entityType: ENTITY_TYPES.DOCUMENT,
      id: 'doc-1',
    };

    expect(computeRecordChecksum(recA)).toBe(computeRecordChecksum(recB));
    expect(sealRecord(recA).provenance.checksum).toMatch(/^[a-f0-9]{64}$/);

    const unavailableDoc = sealRecord({
      ...recA,
      provenance: createProvenance({
        ...recA.provenance,
        retrievalStatus: 'unavailable',
        checksum: null,
      }),
    });
    expect(unavailableDoc.provenance.checksum).toBeNull();
  });

  it('validates calendar dates, date order, and effective period lifecycle windows', () => {
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isDateOrderValid('2026-11-01', '2026-12-01')).toBe(true);
    expect(isDateOrderValid('2026-12-01', '2026-11-01')).toBe(false);

    const activePeriod = createEffectivePeriod({
      id: 'p-active',
      season: SEASONS.RABI,
      effectiveFrom: '2026-11-01',
      effectiveTo: '2027-02-28',
    });
    expect(evaluateEffectivePeriod(activePeriod, '2026-12-29').status).toBe('active');
    expect(evaluateEffectivePeriod(activePeriod, '2026-10-15').status).toBe('upcoming');
    expect(evaluateEffectivePeriod(activePeriod, '2027-03-05').status).toBe('expired');

    const invertedPeriod = createEffectivePeriod({
      id: 'p-bad',
      effectiveFrom: '2026-12-10',
      effectiveTo: '2026-11-10',
    });
    expect(evaluateEffectivePeriod(invertedPeriod, '2026-12-29').status).toBe('invalid_range');
  });

  it('migrates legacy 0.9.0 records to 1.0.0 and computes field-level diffs', () => {
    const legacy = {
      schemaVersion: '0.9.0',
      id: 'loc-legacy-1',
      entityType: ENTITY_TYPES.LOCATION,
      stateCode: 'MH',
      district: 'Pune',
      sourceName: 'WRD Portal',
      sourceUrl: 'https://wrd.maharashtra.gov.in/',
      publishedAt: '2026-05-01',
      lastVerifiedDate: '2026-12-10',
      mapLayer: {
        layerId: 'l1',
        layerTitle: 'Legacy Command Map',
        sourceName: 'WRD GIS',
        scale: '1:50,000',
      },
    };
    const { record, migrated, fromVersion, toVersion } = migrateRecordToCurrentVersion(legacy);
    expect(migrated).toBe(true);
    expect(fromVersion).toBe('0.9.0');
    expect(toVersion).toBe(SCHEMA_VERSION);
    expect(record.dataLayer).toBe(DATA_LAYERS.OFFICIAL);
    expect(record.mapLayer.parcelApplicability).toBe(
      PARCEL_APPLICABILITY_MODES.UNCERTAIN_REFER_AUTHORITY,
    );

    const updated = { ...record, district: 'Ahilyanagar' };
    expect(diffRecordVersions(record, updated).some((d) => d.field === 'district')).toBe(true);
    expect(normalizeMapLayer({ scale: '1:25,000' }).parcelApplicability).toBe(
      PARCEL_APPLICABILITY_MODES.UNCERTAIN_REFER_AUTHORITY,
    );
    expect(compareSemver('2.0.0', '1.9.0')).toBe(1);
  });

  it('enforces jurisdiction boundaries and blocks out-of-scope approval/certification/payment/legal keys', () => {
    const mhLoc = { stateCode: 'MH', district: 'Pune' };
    const mhAuth = { stateCode: 'MH', district: 'Pune', jurisdictionScope: 'district', coveredDistricts: ['Pune'] };
    const kaAuth = { stateCode: 'KA', district: 'Belagavi', jurisdictionScope: 'district', coveredDistricts: ['Belagavi'] };

    expect(checkJurisdictionBoundary({ location: mhLoc, authority: mhAuth }).withinBoundary).toBe(true);
    expect(checkJurisdictionBoundary({ location: mhLoc, authority: kaAuth }).boundaryStatus).toBe(
      'cross_state_authority_mismatch',
    );

    expect(() => assertNoForbiddenOutOfScopeClaims({ automaticApproval: true })).toThrow(
      /Forbidden out-of-scope key/,
    );
    expect(() => assertNoForbiddenOutOfScopeClaims({ paymentProcessing: 'initiated' })).toThrow(
      /Forbidden out-of-scope key/,
    );
    expect(() => assertNoForbiddenOutOfScopeClaims({ legalDetermination: 'entitled' })).toThrow(
      /Forbidden out-of-scope key/,
    );
    expect(() =>
      assertNoForbiddenOutOfScopeClaims({ text: 'Certified parcel entitlement granted.' }),
    ).toThrow(/Out-of-scope claim pattern/);
  });
});
