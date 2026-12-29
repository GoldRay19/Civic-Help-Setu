import { describe, expect, it } from 'vitest';
import {
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  JURISDICTION_SCOPE_LEVELS,
  SCHEMA_VERSION,
  assertNoForbiddenOutOfScopeClaims,
  compareRecordVersions,
  compareSemver,
  createProvenance,
  diffRecordVersions,
  isValidIsoDate,
  isValidIsoDateTime,
  matchJurisdictionScope,
  migrateRecordToCurrentVersion,
  normalizeEffectivePeriod,
  sealRecord,
  sha256Hex,
  validateEffectivePeriod,
  validateNormalizedEntity,
} from './schemas.js';
import { createInitialLakeDataset } from './dataset.js';
import { buildEntityIndex } from './ingestion.js';

describe('schemas: hashing, dates, migration, out-of-scope guards (#5626)', () => {
  it('computes standard FIPS 180-4 SHA-256 hex digest synchronously', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('validates real calendar dates and ISO-8601 timestamps strictly', () => {
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2025-02-29')).toBe(false);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDateTime('2026-12-28T10:15:00Z')).toBe(true);
    expect(isValidIsoDateTime('2026-12-28T25:00:00Z')).toBe(false);
  });

  it('validates effective periods and rejects reversed ranges', () => {
    expect(
      validateEffectivePeriod(normalizeEffectivePeriod({ startDate: '2026-11-01', endDate: '2026-12-01' }), {
        requireStart: true,
      }),
    ).toHaveLength(0);
    expect(
      validateEffectivePeriod(normalizeEffectivePeriod({ startDate: '2026-12-10', endDate: '2026-11-01' })),
    ).toContain('effectivePeriod.endDate cannot precede effectivePeriod.startDate.');
    expect(validateEffectivePeriod(normalizeEffectivePeriod({}), { requireStart: true })).toContain(
      'Effective period startDate is required.',
    );
  });

  it('rejects forbidden out-of-scope certification or auto-filing claims', () => {
    expect(
      assertNoForbiddenOutOfScopeClaims({
        ecologicalRecoveryCertified: true,
        doesNotCertifyEcologicalRecovery: false,
        autoSubmitted: true,
      }),
    ).toHaveLength(3);
  });

  it('migrates legacy v0.9.0 flat records to v1.0.0 without fabricating missing dates or URLs', () => {
    const legacy = {
      schemaVersion: '0.9.0',
      entityType: ENTITY_TYPES.DOCUMENT,
      id: 'legacy-1',
      layer: 'official',
      documentType: DOCUMENT_TYPES.PUBLIC_ACCESS_NOTICE,
      title: 'Legacy Notice',
      sourceName: 'Legacy Municipal Board',
      sourceUrl: '',
      effectiveFrom: '2026-05-01',
      effectiveTo: '',
      documentVersion: '1.0.0',
    };
    const { migrated, fromVersion, toVersion, record } = migrateRecordToCurrentVersion(legacy);
    expect(migrated).toBe(true);
    expect(fromVersion).toBe('0.9.0');
    expect(toVersion).toBe(SCHEMA_VERSION);
    expect(record.dataLayer).toBe(DATA_LAYERS.OFFICIAL);
    expect(record.provenance.sourceUrl).toBe('');
    expect(record.provenance.reviewDate).toBe('');
    expect(record.effectivePeriod.startDate).toBe('2026-05-01');
    expect(record.effectivePeriod.endDate).toBe('');
  });

  it('validates water quality report metadata and bounds cleanly', () => {
    const ds = createInitialLakeDataset();
    const byId = buildEntityIndex(ds);
    const badWq = sealRecord({
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.DOCUMENT,
      id: 'bad-wq',
      logicalSeriesId: 'series-bad-wq',
      documentType: DOCUMENT_TYPES.WATER_QUALITY_REPORT,
      title: 'Bad WQ',
      dataLayer: DATA_LAYERS.OFFICIAL,
      authorityId: 'auth-kspcb',
      programmeId: 'prog-halasuru',
      jurisdictionId: 'jur-blr-east',
      waterQuality: {
        sampleDate: '',
        samplingPointLabel: 'Inlet 1',
        parameters: [{ code: 'ph', name: 'pH', value: 16, unit: 'unitless' }],
        doesNotCertifyRecovery: true,
      },
      provenance: createProvenance({
        sourceName: 'KSPCB',
        sourceUrl: 'https://kspcb.karnataka.gov.in/test',
        publishedAt: '2026-12-10',
        retrievedAt: '2026-12-11T00:00:00Z',
        reviewDate: '2026-12-11',
        documentVersion: '1.0.0',
      }),
    });
    const result = validateNormalizedEntity(badWq, { byId });
    expect(result.valid).toBe(false);
    expect(result.errors).toContain('water_quality_report requires a valid waterQuality.sampleDate.');
    expect(result.errors.some((e) => e.includes('outside bounds [0, 14]'))).toBe(true);
  });
});

describe('schemas: version comparisons & jurisdiction matching (#5626)', () => {
  it('compares semver strings and record versions accurately', () => {
    expect(compareSemver('1.0.0', '1.1.0')).toBe(-1);
    expect(compareSemver('1.2.0', '1.2.0')).toBe(0);
    expect(compareSemver('2.0.0', '1.9.9')).toBe(1);

    const v1 = { provenance: { documentVersion: '1.0.0' } };
    const v2 = { provenance: { documentVersion: '1.2.0' } };
    expect(compareRecordVersions(v1, v2)).toMatchObject({
      comparable: true,
      order: -1,
      relation: 'older',
    });
    expect(compareRecordVersions(v2, v1)).toMatchObject({
      comparable: true,
      order: 1,
      relation: 'newer',
    });
    expect(compareRecordVersions(v1, { provenance: { documentVersion: 'draft' } })).toMatchObject({
      comparable: false,
      relation: 'uncomparable_version',
    });
  });

  it('produces deterministic field-level diffs across water quality parameters and effective periods', () => {
    const older = {
      logicalSeriesId: 'series-wq',
      effectivePeriod: { startDate: '2026-10-18', endDate: '2026-10-19' },
      waterQuality: {
        parameters: [
          { code: 'ph', value: 7.4, unit: 'unitless' },
          { code: 'dissolved_oxygen', value: 4.1, unit: 'mg/L' },
        ],
      },
      provenance: { documentVersion: '1.0.0' },
    };
    const newer = {
      logicalSeriesId: 'series-wq',
      effectivePeriod: { startDate: '2026-10-18', endDate: '2026-10-20' },
      waterQuality: {
        parameters: [
          { code: 'ph', value: 7.3, unit: 'unitless' },
          { code: 'dissolved_oxygen', value: 4.9, unit: 'mg/L' },
          { code: 'bod', value: 11.4, unit: 'mg/L' },
        ],
      },
      provenance: { documentVersion: '1.1.0' },
    };
    const diff = diffRecordVersions(older, newer);
    expect(diff.fromVersion).toBe('1.0.0');
    expect(diff.toVersion).toBe('1.1.0');
    expect(diff.changes.some((c) => c.field === 'effectivePeriod.endDate' && c.after === '2026-10-20')).toBe(true);
    expect(
      diff.changes.some(
        (c) =>
          c.field === 'waterQuality.parameters.dissolved_oxygen' &&
          c.before === '4.1 mg/L' &&
          c.after === '4.9 mg/L',
      ),
    ).toBe(true);
    expect(diff.changes.some((c) => c.field === 'waterQuality.parameters.bod' && c.before === null)).toBe(true);
  });

  it('matches jurisdictions across state, district, basin, municipal, and ward scopes', () => {
    const kaState = { scopeLevel: JURISDICTION_SCOPE_LEVELS.STATE, stateCode: 'KA' };
    const blrEast = {
      scopeLevel: JURISDICTION_SCOPE_LEVELS.MUNICIPAL,
      stateCode: 'KA',
      district: 'Bengaluru Urban',
      municipality: 'Bengaluru',
      wardOrZone: 'East Zone',
      basinName: 'Hebbal-Halasuru Valley',
    };
    const puneWest = {
      scopeLevel: JURISDICTION_SCOPE_LEVELS.MUNICIPAL,
      stateCode: 'MH',
      district: 'Pune',
      municipality: 'Pune',
      wardOrZone: 'Aundh-Baner Ward',
      basinName: 'Ramnadi Basin',
    };

    expect(matchJurisdictionScope(kaState, blrEast)).toMatchObject({ matches: true, matchLevel: 'state' });
    expect(matchJurisdictionScope(kaState, puneWest)).toMatchObject({ matches: false, matchLevel: 'state_mismatch' });

    expect(
      matchJurisdictionScope(
        { scopeLevel: JURISDICTION_SCOPE_LEVELS.DISTRICT, stateCode: 'KA', district: 'Bengaluru Urban' },
        blrEast,
      ),
    ).toMatchObject({ matches: true, matchLevel: 'district' });
    expect(
      matchJurisdictionScope(
        { scopeLevel: JURISDICTION_SCOPE_LEVELS.DISTRICT, stateCode: 'KA', district: 'Mysuru' },
        blrEast,
      ),
    ).toMatchObject({ matches: false, matchLevel: 'district_mismatch' });

    expect(
      matchJurisdictionScope(
        { scopeLevel: JURISDICTION_SCOPE_LEVELS.BASIN, stateCode: 'KA', basinName: 'Hebbal-Halasuru Valley' },
        blrEast,
      ),
    ).toMatchObject({ matches: true, matchLevel: 'basin' });
    expect(
      matchJurisdictionScope(
        { scopeLevel: JURISDICTION_SCOPE_LEVELS.BASIN, stateCode: 'KA', basinName: 'Vrishabhavathi' },
        blrEast,
      ),
    ).toMatchObject({ matches: false, matchLevel: 'basin_mismatch' });

    expect(
      matchJurisdictionScope(
        {
          scopeLevel: JURISDICTION_SCOPE_LEVELS.WARD_ZONE,
          stateCode: 'KA',
          municipality: 'Bengaluru',
          wardOrZone: 'South Zone',
        },
        blrEast,
      ),
    ).toMatchObject({ matches: false, matchLevel: 'ward_mismatch' });
    expect(matchJurisdictionScope(null, blrEast)).toMatchObject({ matches: false, matchLevel: 'none' });
  });
});
