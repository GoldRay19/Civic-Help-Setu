import { describe, expect, it } from 'vitest';
import {
  DATA_LAYERS,
  SCHEMA_VERSION,
  buildJurisdictionKey,
  checkJurisdictionBoundary,
  computeSha256Hex,
  createProvenance,
  diffRecordVersions,
  findForbiddenKeys,
  migrateRecordToCurrentVersion,
  sealRecord,
} from './schemas.js';

describe('schemas: jurisdiction boundaries, version migration, and guards', () => {
  it('builds deterministic jurisdiction keys', () => {
    expect(
      buildJurisdictionKey({
        stateCode: 'MH',
        district: 'Pune',
        ulbOrBlock: 'Pune Municipal Corporation',
        wardOrZone: 'Ward 12 Shivajinagar',
      })
    ).toBe('mh/pune/pune-municipal-corporation/ward-12-shivajinagar');
  });

  it('enforces jurisdiction boundaries across states, districts, and handovers', () => {
    const pmc = {
      id: 'auth-pmc',
      name: 'PMC',
      stateCode: 'MH',
      state: 'Maharashtra',
      district: 'Pune',
      jurisdictionScope: 'local',
    };
    const mahaPwd = {
      id: 'auth-pwd',
      name: 'Maharashtra PWD',
      stateCode: 'MH',
      state: 'Maharashtra',
      district: 'Pune',
      jurisdictionScope: 'statewide',
    };
    const bbmp = {
      id: 'auth-bbmp',
      name: 'BBMP',
      stateCode: 'KA',
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      jurisdictionScope: 'local',
    };
    const puneWard = {
      id: 'jur-pune-w12',
      stateCode: 'MH',
      state: 'Maharashtra',
      district: 'Pune',
      ulbOrBlock: 'PMC',
      wardOrZone: 'Ward 12',
    };
    const nagpurWard = {
      id: 'jur-ngp-w5',
      stateCode: 'MH',
      state: 'Maharashtra',
      district: 'Nagpur',
      ulbOrBlock: 'NMC',
      wardOrZone: 'Ward 5',
    };

    expect(checkJurisdictionBoundary(pmc, puneWard)).toMatchObject({
      withinBoundary: true,
      boundaryStatus: 'aligned',
    });

    expect(checkJurisdictionBoundary(pmc, nagpurWard)).toMatchObject({
      withinBoundary: false,
      boundaryStatus: 'district_mismatch',
    });

    expect(checkJurisdictionBoundary(bbmp, puneWard)).toMatchObject({
      withinBoundary: false,
      boundaryStatus: 'state_mismatch',
    });

    // Authorized state-to-local inter-agency handover within same district passes
    expect(
      checkJurisdictionBoundary(mahaPwd, puneWard, {
        allowCrossJurisdictionHandover: true,
        handoverToAuthority: pmc,
      })
    ).toMatchObject({
      withinBoundary: true,
      boundaryStatus: 'inter_agency_handover',
    });

    // Cross-state handover transfer is rejected
    expect(
      checkJurisdictionBoundary(pmc, puneWard, {
        allowCrossJurisdictionHandover: true,
        handoverToAuthority: bbmp,
      })
    ).toMatchObject({
      withinBoundary: false,
      boundaryStatus: 'handover_state_mismatch',
    });
  });

  it('migrates legacy v0.9.0 records without inventing missing certificates or DLP', () => {
    const legacy = {
      id: 'wo-legacy-1',
      schemaVersion: '0.9.0',
      entityType: 'project',
      layer: 'official',
      workOrderNumber: 'PWD/2025/01',
      title: 'Legacy Culvert Work',
      authorityId: 'auth-pwd',
      locationId: 'jur-pune-w12',
      hasCompletionCertificate: false,
      sourceName: 'PWD Portal',
      sourceUrl: 'https://pwd.maharashtra.gov.in',
      publishedAt: '2025-11-01',
      retrievedAt: '2026-10-01T10:00:00Z',
      reviewedAt: '2026-10-01',
      documentVersion: '1.0.0',
      retrievalStatus: 'verified',
    };

    const { record, migrated, fromVersion, toVersion } = migrateRecordToCurrentVersion(legacy);
    expect(migrated).toBe(true);
    expect(fromVersion).toBe('0.9.0');
    expect(toVersion).toBe(SCHEMA_VERSION);
    expect(record.entityType).toBe('work_order');
    expect(record.dataLayer).toBe(DATA_LAYERS.OFFICIAL);
    expect(record.jurisdictionId).toBe('jur-pune-w12');
    expect(record.completionCertificateStatus).toBe('unavailable');
    expect(record.dlpStatusContractFact).toBe('unavailable');
    expect(record.provenance.lastVerifiedDate).toBe('2026-10-01');
  });

  it('computes deterministic SHA-256 hashes and version diffs', () => {
    expect(computeSha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );

    const v1 = sealRecord({
      id: 'wo-1',
      workOrderStatus: 'in_progress',
      effectiveFrom: '2026-01-01',
      provenance: createProvenance({
        sourceName: 'Portal',
        sourceUrl: 'https://pmc.gov.in',
        publishedAt: '2026-01-01',
        retrievedAt: '2026-02-01T00:00:00Z',
        lastVerifiedDate: '2026-02-01',
        documentVersion: '1.0.0',
      }),
    });

    const v2 = sealRecord({
      id: 'wo-1',
      workOrderStatus: 'completed_certified',
      effectiveFrom: '2026-06-01',
      provenance: createProvenance({
        sourceName: 'Portal',
        sourceUrl: 'https://pmc.gov.in',
        publishedAt: '2026-06-01',
        retrievedAt: '2026-06-02T00:00:00Z',
        lastVerifiedDate: '2026-06-02',
        documentVersion: '2.0.0',
      }),
    });

    const diff = diffRecordVersions(v1, v2);
    expect(diff.hasChanges).toBe(true);
    expect(diff.previousVersion).toBe('1.0.0');
    expect(diff.currentVersion).toBe('2.0.0');
    expect(diff.changes.some((c) => c.field === 'workOrderStatus')).toBe(true);
    expect(diff.changes.some((c) => c.field === 'effectiveFrom')).toBe(true);
  });

  it('detects forbidden PII and out-of-scope verdict keys recursively', () => {
    const hits = findForbiddenKeys({
      id: 'wo-1',
      nested: { engineerName: 'Private Person', irregularityVerdict: 'confirmed' },
    });
    expect(hits).toContain('nested.engineerName');
    expect(hits).toContain('nested.irregularityVerdict');
  });
});
