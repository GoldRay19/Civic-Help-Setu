import { describe, it, expect } from 'vitest';
import {
  DATA_LAYERS,
  ENTITY_TYPES,
  SCHEMA_VERSION,
  createAsset,
  diffRecordVersions,
  getResponsibilityClassification,
  hasOfficialResponsibilityBasis,
  migrateRecordToCurrentVersion,
} from './schemas.js';
import { LEGACY_SAMPLE_V09, buildSeedCatalog } from './catalog.js';

describe('schemas v1.0.0', () => {
  it('contains all five normalized entity types in the seed catalog', () => {
    const catalog = buildSeedCatalog();
    expect(ENTITY_TYPES).toEqual([
      'authority',
      'asset',
      'document',
      'location',
      'reportingPeriod',
    ]);
    expect(catalog.authorities.length).toBeGreaterThanOrEqual(5);
    expect(catalog.assets.length).toBeGreaterThanOrEqual(8);
    expect(catalog.documents.length).toBeGreaterThanOrEqual(8);
    expect(catalog.locations.length).toBeGreaterThanOrEqual(5);
    expect(catalog.reportingPeriods.length).toBeGreaterThanOrEqual(4);

    for (const group of [
      catalog.authorities,
      catalog.assets,
      catalog.documents,
      catalog.locations,
      catalog.reportingPeriods,
    ]) {
      for (const record of group) {
        expect(record.schemaVersion).toBe(SCHEMA_VERSION);
        expect(record.provenance).toBeDefined();
      }
    }
  });

  it('forces inferred_boundary assets to derived layer with no managingAuthorityId', () => {
    const asset = createAsset({
      id: 'asset-inf-test',
      name: 'Inferred Connector',
      jurisdictionBasis: 'inferred_boundary',
      dataLayer: DATA_LAYERS.OFFICIAL,
      managingAuthorityId: 'auth-bmc-swd',
      candidateAuthorityIds: ['auth-bmc-swd', 'auth-nhai-drain'],
      provenance: {
        sourceName: 'Derived Atlas',
        sourceUrl: 'https://portal.mcgm.gov.in',
        lastVerifiedAt: '2026-12-01T00:00:00Z',
        retrievalStatus: 'ok',
      },
    });

    expect(asset.dataLayer).toBe(DATA_LAYERS.DERIVED);
    expect(asset.managingAuthorityId).toBeNull();
    expect(hasOfficialResponsibilityBasis(asset)).toBe(false);
    expect(getResponsibilityClassification(asset)).toMatchObject({
      code: 'inferred_boundary',
      isOfficial: false,
      layer: DATA_LAYERS.DERIVED,
    });
  });

  it('confirms official responsibility only when backed by official order/handover, sourceUrl, and lastVerifiedAt', () => {
    const official = createAsset({
      id: 'asset-off-1',
      name: 'Verified Outfall',
      jurisdictionBasis: 'official_order',
      managingAuthorityId: 'auth-bmc-swd',
      provenance: {
        sourceName: 'ULB Order',
        sourceUrl: 'https://portal.mcgm.gov.in/order/1',
        lastVerifiedAt: '2026-12-10T00:00:00Z',
        retrievalStatus: 'ok',
      },
    });
    expect(hasOfficialResponsibilityBasis(official)).toBe(true);
    expect(getResponsibilityClassification(official).isOfficial).toBe(true);

    const missingVerified = createAsset({
      ...official,
      provenance: { ...official.provenance, lastVerifiedAt: null },
    });
    expect(hasOfficialResponsibilityBasis(missingVerified)).toBe(false);

    const disputed = createAsset({
      ...official,
      conflictIds: ['conf-1'],
    });
    expect(getResponsibilityClassification(disputed)).toMatchObject({
      code: 'disputed_overlap',
      isOfficial: false,
    });
  });

  it('migrates legacy v0.9.0 records immutably and produces deterministic sorted diffs', () => {
    const snapshot = JSON.stringify(LEGACY_SAMPLE_V09);
    const migrated = migrateRecordToCurrentVersion(LEGACY_SAMPLE_V09);

    expect(JSON.stringify(LEGACY_SAMPLE_V09)).toBe(snapshot);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.entityType).toBe('asset');
    expect(migrated.jurisdictionBasis).toBe('inferred_boundary');
    expect(migrated.dataLayer).toBe(DATA_LAYERS.DERIVED);
    expect(migrated.provenance.sourceUrl).toBe('https://portal.mcgm.gov.in/legacy/ward14');
    expect(migrated.provenance.documentVersion).toBe('0.9.0');

    const diff = diffRecordVersions(LEGACY_SAMPLE_V09, migrated);
    const fields = diff.map((d) => d.field);
    expect(fields).toEqual([...fields].sort());
    expect(fields).toContain('schemaVersion');
    expect(fields).toContain('jurisdictionBasis');
  });
});
