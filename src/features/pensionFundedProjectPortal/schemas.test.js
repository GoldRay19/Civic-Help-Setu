import { describe, expect, it } from 'vitest';
import {
  DATA_LAYERS,
  FUND_STAGES,
  NON_MISUSE_DISCLAIMER,
  SCHEMA_VERSION,
  diffRecordVersions,
  formatInrCroresFromLakhs,
  formatInrLakhs,
  migrateRecordToCurrentVersion,
} from './schemas.js';

describe('schemas', () => {
  it('exposes distinct official, derived, and community_submitted data layers and distinct fund stages', () => {
    expect(DATA_LAYERS.OFFICIAL).toBe('official');
    expect(DATA_LAYERS.DERIVED).toBe('derived');
    expect(DATA_LAYERS.COMMUNITY_SUBMITTED).toBe('community_submitted');
    expect(FUND_STAGES.ALLOCATED).toBe('allocated');
    expect(FUND_STAGES.RELEASED).toBe('released');
    expect(FUND_STAGES.UTILIZED).toBe('utilized');
    expect(NON_MISUSE_DISCLAIMER.toLowerCase()).toContain('not proof of misuse');
  });

  it('migrates legacy v0.9.0 flat records to normalized v1.0.0 schema', () => {
    const legacy = {
      id: 'prog-legacy-1',
      entityType: 'programme',
      schemaVersion: '0.9.0',
      layer: 'official',
      title: 'Legacy Pension Hall',
      allocatedLakhs: 100.5,
      releasedLakhs: 80.25,
      utilizedLakhs: null,
      sourceName: 'Old Portal',
      sourceUrl: 'https://pensionersportal.gov.in/legacy',
      publishedAt: '2025-05-01',
      retrievedAt: '2025-05-02T08:00:00Z',
      lastVerifiedAt: '2025-05-05',
      version: '1.0.0',
      checksum: 'a'.repeat(64),
    };

    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.migratedFromVersion).toBe('0.9.0');
    expect(migrated.dataLayer).toBe('official');
    expect(migrated.layer).toBeUndefined();
    expect(migrated.allocatedAmountLakhs).toBe(100.5);
    expect(migrated.releasedAmountLakhs).toBe(80.25);
    expect(migrated.utilizedAmountLakhs).toBeNull();
    expect(migrated.provenance.sourceName).toBe('Old Portal');
    expect(migrated.provenance.reviewedAt).toBe('2025-05-05');
    expect(migrated.provenance.checksumSha256).toBe('a'.repeat(64));
    expect(migrated.provenance.checksumStatus).toBe('verified');
  });

  it('computes deterministic field-level diffs across nested objects while ignoring archivedHistory', () => {
    const prev = {
      id: 'prog-1',
      releasedAmountLakhs: 100,
      provenance: { documentVersion: '1.0.0', reviewedAt: '2026-07-01' },
      archivedHistory: [{ old: true }],
    };
    const next = {
      id: 'prog-1',
      releasedAmountLakhs: 140,
      provenance: { documentVersion: '1.1.0', reviewedAt: '2026-12-01' },
      archivedHistory: [prev],
    };

    const diff = diffRecordVersions(prev, next);
    expect(diff).toEqual([
      { field: 'provenance.documentVersion', before: '1.0.0', after: '1.1.0' },
      { field: 'provenance.reviewedAt', before: '2026-07-01', after: '2026-12-01' },
      { field: 'releasedAmountLakhs', before: 100, after: 140 },
    ]);
  });

  it('formats INR Lakhs and Crores and keeps missing amounts explicitly labeled', () => {
    expect(formatInrLakhs(null)).toBe('Not reported');
    expect(formatInrCroresFromLakhs(undefined)).toBe('Not reported');
    expect(formatInrLakhs(240)).toContain('240.00');
    expect(formatInrCroresFromLakhs(240)).toContain('2.40');
  });
});
