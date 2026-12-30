import { describe, it, expect } from 'vitest';
import {
  CURRENT_SCHEMA_VERSION,
  ENTITY_TYPES,
  LEGACY_SCHEMA_VERSION,
  compareSemver,
  diffRecordVersions,
  getSchemaSummary,
  isApprovedOfficialUrl,
  isValidIsoDate,
  isValidIsoTimestamp,
  isValidSha256,
  matchesJurisdiction,
  migrateRecordToCurrentVersion,
} from './schemas.js';

describe('districtEmploymentExchangeVacancyAudit schemas (#5617)', () => {
  it('defines reusable schemas for authority, programme, document, jurisdiction, and status', () => {
    expect(ENTITY_TYPES).toEqual([
      'authority',
      'programme',
      'document',
      'jurisdiction',
      'status',
    ]);
    const summary = getSchemaSummary();
    expect(summary.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(summary.outOfScope.length).toBeGreaterThanOrEqual(3);
  });

  it('validates ISO calendar dates, timestamps, semver, SHA-256, and official HTTPS URLs', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoTimestamp('2026-12-22T09:15:00Z')).toBe(true);
    expect(isValidIsoTimestamp('not-a-timestamp')).toBe(false);
    expect(compareSemver('1.2.0', '1.1.9')).toBe(1);
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('0.9.0', '1.0.0')).toBe(-1);
    expect(isValidSha256('a'.repeat(64))).toBe(true);
    expect(isValidSha256('xyz')).toBe(false);

    expect(isApprovedOfficialUrl('https://sewayojan.up.nic.in/')).toBe(true);
    expect(isApprovedOfficialUrl('https://rojgar.mahaswayam.gov.in/')).toBe(true);
    expect(isApprovedOfficialUrl('http://sewayojan.up.nic.in/')).toBe(false);
    expect(isApprovedOfficialUrl('https://evil.example.com/')).toBe(false);
    expect(isApprovedOfficialUrl('javascript:alert(1)')).toBe(false);
  });

  it('enforces hierarchical jurisdiction matching and blocks cross-district/state spillover', () => {
    const nat = { id: 'jur-in', level: 'national', stateCode: 'IN' };
    const up = { id: 'jur-up', level: 'state', stateCode: 'UP' };
    const lko = { id: 'jur-up-lko', level: 'district', stateCode: 'UP', districtCode: 'UP-LKO' };
    const knp = { id: 'jur-up-knp', level: 'district', stateCode: 'UP', districtCode: 'UP-KNP' };
    const pune = { id: 'jur-mh-pnq', level: 'district', stateCode: 'MH', districtCode: 'MH-PNQ' };
    const circle = {
      id: 'jur-lko-c1',
      level: 'circle',
      stateCode: 'UP',
      districtCode: 'UP-LKO',
      parentJurisdictionId: 'jur-up-lko',
    };
    const muni = {
      id: 'jur-lko-m1',
      level: 'municipal',
      stateCode: 'UP',
      districtCode: 'UP-LKO',
      parentJurisdictionId: 'jur-lko-c1',
    };

    expect(matchesJurisdiction(nat, lko).matched).toBe(true);
    expect(matchesJurisdiction(up, lko).matched).toBe(true);
    expect(matchesJurisdiction(lko, lko).matched).toBe(true);
    expect(matchesJurisdiction(circle, muni).matched).toBe(true);

    expect(matchesJurisdiction(up, pune).matched).toBe(false);
    expect(matchesJurisdiction(lko, knp).matched).toBe(false);
    expect(matchesJurisdiction(lko, pune).matched).toBe(false);
    expect(matchesJurisdiction(lko, up).matched).toBe(false);
    expect(matchesJurisdiction(null, lko).matched).toBe(false);
  });

  it('forward-migrates legacy 0.9.0 records into normalized 1.0.0 schema', () => {
    const legacy = {
      id: 'doc-legacy-1',
      entityType: 'document',
      schemaVersion: LEGACY_SCHEMA_VERSION,
      layer: 'official',
      sourceName: 'Sewayojan UP',
      sourceUrl: 'https://sewayojan.up.nic.in/',
      authorityId: 'auth-up-lko-exchange',
      publishedAt: '2026-10-01',
      retrievedAt: '2026-10-02T09:00:00Z',
      lastVerifiedAt: '2026-10-02',
      documentVersion: '1.0.0',
      effectiveStart: '2026-10-01',
      effectiveEnd: '2026-11-01',
    };

    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.migratedFromVersion).toBe(LEGACY_SCHEMA_VERSION);
    expect(migrated.dataLayer).toBe('official');
    expect(migrated.layer).toBeUndefined();
    expect(migrated.provenance.sourceUrl).toBe('https://sewayojan.up.nic.in/');
    expect(migrated.provenance.reviewedAt).toBe('2026-10-02');
    expect(migrated.provenance.checksumStatus).toBe('unavailable');
    expect(migrated.effectivePeriod).toMatchObject({
      startAt: '2026-10-01',
      endAt: '2026-11-01',
    });
  });

  it('computes deterministic field-level diffs across versions including nested values', () => {
    const v1 = {
      id: 'doc-1',
      title: 'Notice v1',
      aggregateCounts: { vacancies: 20 },
      effectivePeriod: { startAt: '2026-10-05', endAt: '2026-11-10' },
      provenance: { documentVersion: '1.0.0', retrievalStatus: 'archived' },
    };
    const v2 = {
      id: 'doc-1-r2',
      title: 'Notice v2 Corrigendum',
      aggregateCounts: { vacancies: 24 },
      effectivePeriod: { startAt: '2026-10-05', endAt: '2026-11-30' },
      provenance: { documentVersion: '1.2.0', retrievalStatus: 'current' },
    };

    const diff = diffRecordVersions(v1, v2);
    expect(diff.hasChanges).toBe(true);
    expect(diff.previousVersion).toBe('1.0.0');
    expect(diff.nextVersion).toBe('1.2.0');
    const changedFields = diff.changes.map((c) => c.field);
    expect(changedFields).toContain('aggregateCounts.vacancies');
    expect(changedFields).toContain('effectivePeriod.endAt');
    expect(changedFields).toContain('provenance.documentVersion');
  });
});
