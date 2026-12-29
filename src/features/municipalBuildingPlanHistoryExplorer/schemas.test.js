import { describe, expect, it } from 'vitest';
import {
  DATA_LAYERS,
  ENTITY_TYPES,
  SCHEMA_VERSION,
  assertNoForbiddenOutOfScopeClaims,
  checkJurisdictionBoundary,
  compareSemver,
  computeRecordChecksum,
  createEffectivePeriod,
  createProvenance,
  diffRecordVersions,
  enforcePublicationBoundary,
  evaluateEffectivePeriod,
  findRestrictedContentKeys,
  isDateOrderValid,
  isValidIsoDate,
  migrateRecordToCurrentVersion,
  sealRecord,
} from './schemas.js';

describe('schemas: normalized models, checksums, date validity & boundaries (#5611)', () => {
  it('computes deterministic SHA-256 checksums regardless of key order and keeps unavailable checksums null', () => {
    const recA = {
      id: 'doc-pmc-1',
      entityType: ENTITY_TYPES.DOCUMENT,
      reportedFloorsCount: 8,
      provenance: createProvenance({
        sourceName: 'PMC Building Permission Portal',
        sourceUrl: 'https://pmc.gov.in/',
        publishedAt: '2026-10-01',
        retrievedAt: '2026-12-20T09:15:00Z',
        lastVerifiedDate: '2026-12-20',
      }),
      archivedHistory: [],
    };
    const recB = {
      archivedHistory: [{ id: 'prior' }],
      provenance: createProvenance({
        lastVerifiedDate: '2026-12-20',
        retrievedAt: '2026-12-20T09:15:00Z',
        publishedAt: '2026-10-01',
        sourceUrl: 'https://pmc.gov.in/',
        sourceName: 'PMC Building Permission Portal',
      }),
      reportedFloorsCount: 8,
      entityType: ENTITY_TYPES.DOCUMENT,
      id: 'doc-pmc-1',
    };

    expect(computeRecordChecksum(recA)).toBe(computeRecordChecksum(recB));
    expect(sealRecord(recA).provenance.checksum).toMatch(/^[a-f0-9]{64}$/);

    const unavailable = sealRecord({
      ...recA,
      provenance: createProvenance({
        ...recA.provenance,
        retrievalStatus: 'unavailable',
      }),
    });
    expect(unavailable.provenance.checksum).toBeNull();
  });

  it('validates real calendar dates, date ordering, and effective periods', () => {
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('2026-04-31')).toBe(false);
    expect(isValidIsoDate('2026-12-29')).toBe(true);
    expect(isDateOrderValid('2026-01-01', '2026-12-29')).toBe(true);
    expect(isDateOrderValid('2026-12-29', '2026-01-01')).toBe(false);

    const period = createEffectivePeriod({
      id: 'per-1',
      effectiveFrom: '2026-11-01',
      effectiveTo: '2028-10-31',
    });
    expect(evaluateEffectivePeriod(period, '2026-12-29').status).toBe('active');
    expect(evaluateEffectivePeriod(period, '2026-10-01').status).toBe('upcoming');
    expect(evaluateEffectivePeriod(period, '2029-01-01').status).toBe('expired');

    const inverted = createEffectivePeriod({
      id: 'per-bad',
      effectiveFrom: '2026-12-15',
      effectiveTo: '2026-11-01',
    });
    expect(evaluateEffectivePeriod(inverted, '2026-12-29').status).toBe('invalid_range');
  });

  it('migrates legacy 0.9.0 records to 1.0.0 and computes version diffs', () => {
    const legacy = {
      id: 'doc-legacy-1',
      entityType: ENTITY_TYPES.DOCUMENT,
      schemaVersion: '0.9.0',
      title: 'Legacy Plan Approval',
      sourceName: 'PMC Portal',
      sourceUrl: 'https://pmc.gov.in/',
      publishedAt: '2025-05-10',
      retrievedAt: '2025-05-11T10:00:00Z',
      lastVerifiedDate: '2025-05-11',
      documentVersion: '1.0.0',
    };
    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.dataLayer).toBe(DATA_LAYERS.OFFICIAL);
    expect(migrated.provenance.checksum).toMatch(/^[a-f0-9]{64}$/);

    const updated = sealRecord({
      ...migrated,
      title: 'Legacy Plan Approval (Amended)',
      provenance: { ...migrated.provenance, documentVersion: '1.1.0', lastVerifiedDate: '2026-12-20' },
    });
    const diffs = diffRecordVersions(migrated, updated);
    expect(diffs.some((d) => d.field === 'title')).toBe(true);
    expect(diffs.some((d) => d.field === 'provenance.documentVersion')).toBe(true);
    expect(compareSemver('1.1.0', '1.0.0')).toBe(1);
  });

  it('enforces jurisdiction boundaries, publication-permission stripping, and out-of-scope guards', () => {
    const municipalAuth = {
      id: 'auth-pmc',
      name: 'PMC',
      stateCode: 'MH',
      district: 'Pune',
      ulbName: 'Pune Municipal Corporation',
      jurisdictionScope: 'municipal',
    };
    expect(
      checkJurisdictionBoundary(
        { stateCode: 'MH', district: 'Pune', ulbName: 'Pune Municipal Corporation' },
        municipalAuth,
      ).valid,
    ).toBe(true);
    expect(
      checkJurisdictionBoundary(
        { stateCode: 'KA', district: 'Bengaluru Urban', ulbName: 'BBMP' },
        municipalAuth,
      ).valid,
    ).toBe(false);

    const restrictedDoc = enforcePublicationBoundary({
      id: 'doc-restr',
      publicationPermitted: false,
      rawDrawingBytes: 'base64-payload',
      internalOfficerMemo: 'restricted memo',
      issuedConditions: [{ clauseRef: 'C1', titleOnly: 'Structural stability on file', detail: 'Secret detail' }],
    });
    expect(findRestrictedContentKeys(restrictedDoc)).toEqual([]);
    expect(restrictedDoc.issuedConditions[0].detail).toBeUndefined();
    expect(restrictedDoc.publicationRestrictionNote).toContain('not published');

    expect(() =>
      assertNoForbiddenOutOfScopeClaims({
        buildingLegality: 'illegal',
      }),
    ).toThrow(/Forbidden out-of-scope/);
    expect(() =>
      assertNoForbiddenOutOfScopeClaims({
        note: 'Building is declared legal by Civic Help Setu',
      }),
    ).toThrow(/Forbidden out-of-scope/);
  });
});
