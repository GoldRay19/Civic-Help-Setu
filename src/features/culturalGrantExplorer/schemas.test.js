import { describe, it, expect } from 'vitest';
import {
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  FORBIDDEN_OUT_OF_SCOPE_KEYS,
  FORBIDDEN_PII_KEYS,
  SCHEMA_VERSION,
  compareSemver,
  diffRecordVersions,
  isOfficialGovernmentUrl,
  isValidIsoDate,
  isValidSemver,
  isValidSha256,
  migrateRecordToCurrentVersion,
} from './schemas.js';

describe('culturalGrantExplorer schemas', () => {
  it('defines all five normalized entity types and three distinct data layers', () => {
    expect(ENTITY_TYPES).toEqual([
      'authority',
      'programme',
      'document',
      'location',
      'reportingPeriod',
    ]);
    expect(Object.values(DATA_LAYERS)).toEqual([
      'official',
      'derived',
      'community_submitted',
    ]);
  });

  it('validates semver, SHA-256, ISO calendar dates, and HTTPS .gov.in/.nic.in URLs', () => {
    expect(isValidSemver('1.2.3')).toBe(true);
    expect(isValidSemver('1.2')).toBe(false);
    expect(isValidSemver('v1.2.3')).toBe(false);

    expect(isValidSha256('a'.repeat(64))).toBe(true);
    expect(isValidSha256('z'.repeat(64))).toBe(false);
    expect(isValidSha256('abc')).toBe(false);

    expect(isValidIsoDate('2026-12-25')).toBe(true);
    expect(isValidIsoDate('2026-12-25T10:20:30Z')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('not-a-date')).toBe(false);

    expect(isOfficialGovernmentUrl('https://www.indiaculture.gov.in/schemes')).toBe(true);
    expect(isOfficialGovernmentUrl('https://upculture.up.nic.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('http://upculture.up.nic.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://user:pass@indiaculture.gov.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://example.org/grants')).toBe(false);
    expect(isOfficialGovernmentUrl('https://evil-gov.in.example.com/')).toBe(false);
  });

  it('migrates legacy v0.9.0 records into normalized v1.0.0 shape without losing provenance', () => {
    const legacy = {
      schemaVersion: '0.9.0',
      entityType: 'notice',
      layer: 'official',
      id: 'doc-legacy-1',
      programmeId: 'prog-1',
      reportingPeriodId: 'rp-2026-27',
      documentType: DOCUMENT_TYPES.APPLICATION_NOTICE,
      sourceName: 'State Culture Dept',
      sourceUrl: 'https://artandculture.tn.gov.in/',
      publishedAt: '2026-05-01',
      retrievedAt: '2026-05-02T09:00:00Z',
      reviewedAt: '2026-05-03',
      documentVersion: '1.0.0',
      retrievalStatus: 'active',
    };

    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.migratedFromVersion).toBe('0.9.0');
    expect(migrated.entityType).toBe('document');
    expect(migrated.dataLayer).toBe(DATA_LAYERS.OFFICIAL);
    expect(migrated.provenance.sourceUrl).toBe('https://artandculture.tn.gov.in/');
    expect(migrated.provenance.lastVerifiedAt).toBe('2026-05-03');
    expect(migrated.logicalSeriesId).toBe('prog-1:rp-2026-27:application_notice');
    expect(migrated.sourceUrl).toBeUndefined();
  });

  it('computes deterministic field-level diffs across versions', () => {
    const prev = {
      id: 'doc-1',
      provenance: { documentVersion: '1.0.0', publishedAt: '2026-04-20' },
      criteriaSummary: { totalWeightPercent: 100 },
    };
    const curr = {
      id: 'doc-2',
      provenance: { documentVersion: '1.1.0', publishedAt: '2026-07-08' },
      criteriaSummary: { totalWeightPercent: 100 },
    };
    const diffs = diffRecordVersions(prev, curr);
    expect(diffs).toEqual([
      { field: 'id', before: 'doc-1', after: 'doc-2' },
      { field: 'provenance.documentVersion', before: '1.0.0', after: '1.1.0' },
      { field: 'provenance.publishedAt', before: '2026-04-20', after: '2026-07-08' },
    ]);
  });

  it('tracks forbidden PII and out-of-scope ranking/certification keys and compares semver', () => {
    expect(FORBIDDEN_PII_KEYS).toContain('aadhaar');
    expect(FORBIDDEN_PII_KEYS).toContain('bankAccount');
    expect(FORBIDDEN_OUT_OF_SCOPE_KEYS).toContain('applicantRank');
    expect(FORBIDDEN_OUT_OF_SCOPE_KEYS).toContain('officialCertification');
    expect(compareSemver('1.1.0', '1.0.0')).toBeGreaterThan(0);
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('0.9.5', '1.0.0')).toBeLessThan(0);
  });
});
