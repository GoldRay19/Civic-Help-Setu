import { describe, expect, it } from 'vitest';
import {
  CURRENT_SCHEMA_VERSION,
  ENTITY_TYPES,
  compareSemver,
  createDerivedNotice,
  createProvenance,
  diffRecordVersions,
  findDisallowedKeys,
  isValidIsoDate,
  isValidSemver,
  migrateRecordToCurrentVersion,
} from './schemas.js';
import { LEGACY_V090_SAMPLE } from './catalog.js';

describe('library acquisition explorer schemas', () => {
  it('defines all six required civic disclosure entity types', () => {
    expect(ENTITY_TYPES).toEqual([
      'authority',
      'service',
      'project',
      'location',
      'document',
      'status',
    ]);
  });

  it('validates and compares semantic versions', () => {
    expect(isValidSemver('1.0.0')).toBe(true);
    expect(isValidSemver('v1.0.0')).toBe(false);
    expect(isValidSemver('1.0')).toBe(false);
    expect(compareSemver('1.0.0', '1.1.0')).toBeLessThan(0);
    expect(compareSemver('2.0.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareSemver('1.2.3', '1.2.3')).toBe(0);
  });

  it('validates ISO date and timestamp formats', () => {
    expect(isValidIsoDate('2026-12-25')).toBe(true);
    expect(isValidIsoDate('2026-12-25T10:15:00Z')).toBe(true);
    expect(isValidIsoDate('25-12-2026')).toBe(false);
    expect(isValidIsoDate('not-a-date')).toBe(false);
  });

  it('migrates legacy v0.9.0 records cleanly into v1.0.0 with provenance intact', () => {
    const migrated = migrateRecordToCurrentVersion(LEGACY_V090_SAMPLE);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.migratedFromVersion).toBe('0.9.0');
    expect(migrated.dataLayer).toBe('official');
    expect(migrated.logicalSeriesId).toBe('series-dpl-collection-policy');
    expect(migrated.provenance.sourceName).toBe('Delhi Public Library Archive');
    expect(migrated.provenance.sourceUrl).toBe('https://dpl.gov.in/archive/policy-2024-25');
    expect(migrated.provenance.publishedAt).toBe('2024-05-10T00:00:00Z');
    expect(migrated.provenance.retrievedAt).toBe('2024-06-01T00:00:00Z');
    expect(migrated.provenance.documentVersion).toBe('0.9.0');
  });

  it('rejects unsupported schema versions', () => {
    expect(() =>
      migrateRecordToCurrentVersion({ id: 'x', schemaVersion: '9.9.9' })
    ).toThrow(RangeError);
  });

  it('computes nested provenance and field-level version diffs', () => {
    const prev = {
      id: 'doc-1',
      title: 'Policy Draft',
      keyMetrics: { floor: 6 },
      provenance: createProvenance({
        sourceName: 'DPL',
        sourceUrl: 'https://dpl.gov.in/draft',
        publishedAt: '2026-04-01T00:00:00Z',
        retrievedAt: '2026-04-02T00:00:00Z',
        reviewedAt: '2026-04-02T00:00:00Z',
        documentVersion: '1.0.0',
      }),
    };
    const next = {
      ...prev,
      title: 'Policy Final',
      keyMetrics: { floor: 10 },
      provenance: {
        ...prev.provenance,
        documentVersion: '1.1.0',
        publishedAt: '2026-05-01T00:00:00Z',
      },
    };

    const diff = diffRecordVersions(prev, next);
    expect(diff.hasChanges).toBe(true);
    expect(diff.previousVersion).toBe('1.0.0');
    expect(diff.nextVersion).toBe('1.1.0');
    const fields = diff.changes.map((c) => c.field);
    expect(fields).toContain('title');
    expect(fields).toContain('keyMetrics');
    expect(fields).toContain('provenance.documentVersion');
    expect(fields).toContain('provenance.publishedAt');
  });

  it('detects forbidden reading-history/patron keys and out-of-scope claims recursively', () => {
    const result = findDisallowedKeys({
      id: 'bad',
      nested: {
        readingHistory: ['book-a'],
        libraryCardNumber: 'LIB-1234',
        officialAccreditation: true,
      },
    });
    expect(result.patronKeys).toContain('nested.readingHistory');
    expect(result.patronKeys).toContain('nested.libraryCardNumber');
    expect(result.outOfScopeKeys).toContain('nested.officialAccreditation');
  });

  it('creates derived notices flagged as non-official decisions', () => {
    const notice = createDerivedNotice({
      id: 'd-1',
      title: 'Budget mismatch',
      summary: 'Totals differ',
      sourceRecordIds: ['a', 'b'],
      computedAt: '2026-12-25T00:00:00Z',
    });
    expect(notice.dataLayer).toBe('derived');
    expect(notice.isOfficialDecision).toBe(false);
    expect(notice.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });
});
