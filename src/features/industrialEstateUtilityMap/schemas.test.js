import { describe, it, expect } from 'vitest';
import {
  SCHEMA_VERSION,
  compareSemver,
  diffRecordVersions,
  isOfficialGovUrl,
  isValidIsoDate,
  isValidIsoDateOrTimestamp,
  migrateRecordToCurrentVersion,
} from './schemas.js';

describe('schemas v1.0.0', () => {
  it('validates ISO dates, timestamps, semver ordering, and official HTTPS .gov.in/.nic.in URLs', () => {
    expect(isValidIsoDate('2026-12-25')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDateOrTimestamp('2026-12-25T11:30:00Z')).toBe(true);
    expect(isValidIsoDateOrTimestamp('not-a-date')).toBe(false);

    expect(compareSemver('2.0.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareSemver('1.0.0', '1.0.0')).toBe(0);
    expect(compareSemver('1.0.0', '1.0.1')).toBeLessThan(0);

    expect(isOfficialGovUrl('https://www.midcindia.gov.in/notices/')).toBe(true);
    expect(isOfficialGovUrl('https://districts.nic.in/pune')).toBe(true);
    expect(isOfficialGovUrl('http://www.midcindia.gov.in/')).toBe(false);
    expect(isOfficialGovUrl('https://evil.example.com/midc.gov.in')).toBe(false);
  });

  it('migrates legacy v0.9.0 flat records to normalized v1.0.0 schema without mutating input', () => {
    const legacy = {
      id: 'asset-legacy-1',
      type: 'utility_asset',
      layer: 'official',
      name: 'Legacy Drainage Line',
      source: 'MIDC Archive',
      url: 'https://www.midcindia.gov.in/archive',
      issuedAt: '2025-01-10',
      fetchedAt: '2025-01-12T10:00:00Z',
      verifiedAt: '2025-02-01',
      version: '0.9.0',
      status: 'verified',
      serviceStatusUpdatedAt: '2025-02-01T08:00:00Z',
    };
    const snapshot = JSON.stringify(legacy);
    const migrated = migrateRecordToCurrentVersion(legacy);

    expect(JSON.stringify(legacy)).toBe(snapshot);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.migratedFromVersion).toBe('0.9.0');
    expect(migrated.entityType).toBe('asset');
    expect(migrated.dataLayer).toBe('official');
    expect(migrated.statusUpdatedAt).toBe('2025-02-01T08:00:00Z');
    expect(migrated.provenance.sourceName).toBe('MIDC Archive');
    expect(migrated.provenance.sourceUrl).toBe('https://www.midcindia.gov.in/archive');
    expect(migrated.provenance.documentVersion).toBe('0.9.0');
    expect(migrated.url).toBeUndefined();
    expect(migrated.layer).toBeUndefined();
  });

  it('produces deterministic sorted field-level version diffs', () => {
    const prev = {
      id: 'doc-1',
      title: 'Road Contract',
      contractSummary: { slaHours: 96, contractValueInr: 44000000 },
      provenance: { documentVersion: '1.0.0' },
    };
    const next = {
      id: 'doc-1',
      title: 'Road Contract',
      contractSummary: { slaHours: 72, contractValueInr: 48500000 },
      provenance: { documentVersion: '2.0.0', lastVerifiedAt: '2026-12-20' },
    };
    const diff = diffRecordVersions(prev, next);
    expect(diff.map((d) => d.field)).toEqual([
      'contractSummary.contractValueInr',
      'contractSummary.slaHours',
      'provenance.documentVersion',
      'provenance.lastVerifiedAt',
    ]);
    expect(diff.find((d) => d.field === 'contractSummary.slaHours')).toMatchObject({
      changeType: 'modified',
      before: 96,
      after: 72,
    });
    expect(diff.find((d) => d.field === 'provenance.lastVerifiedAt')).toMatchObject({
      changeType: 'added',
      after: '2026-12-20',
    });
  });
});
