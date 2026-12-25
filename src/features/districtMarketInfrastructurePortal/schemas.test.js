import { describe, expect, it } from 'vitest';
import {
  COMPLETION_STAGES,
  CURRENT_SCHEMA_VERSION,
  ENTITY_TYPES,
  FORBIDDEN_OUT_OF_SCOPE_KEYS,
  FORBIDDEN_PII_KEYS,
  FUNDING_STAGES,
  LEGACY_SCHEMA_VERSION,
  assessFundingCompletionGap,
  diffRecordVersions,
  findForbiddenKeys,
  isOfficialGovernmentUrl,
  isValidIsoTimestamp,
  isValidSemver,
  migrateRecordToCurrentVersion,
} from './schemas.js';

describe('districtMarketInfrastructurePortal schemas (#5641)', () => {
  it('defines all six required entity types and keeps funding vs completion enums distinct', () => {
    expect(ENTITY_TYPES).toEqual([
      'authority',
      'service',
      'project',
      'location',
      'document',
      'status',
    ]);
    expect(FUNDING_STAGES).toContain('sanctioned');
    expect(FUNDING_STAGES).toContain('funds_released');
    expect(FUNDING_STAGES).not.toContain('opened_for_public');
    expect(COMPLETION_STAGES).toContain('opened_for_public');
    expect(COMPLETION_STAGES).toContain('completion_certified');
    expect(COMPLETION_STAGES).not.toContain('funds_released');
  });

  it('validates semver, ISO timestamps, and official HTTPS .gov.in/.nic.in URLs', () => {
    expect(isValidSemver('1.0.0')).toBe(true);
    expect(isValidSemver('v1.0')).toBe(false);
    expect(isValidIsoTimestamp('2026-12-25')).toBe(true);
    expect(isValidIsoTimestamp('2026-12-25T10:30:00Z')).toBe(true);
    expect(isValidIsoTimestamp('25/12/2026')).toBe(false);

    expect(isOfficialGovernmentUrl('https://agmarknet.gov.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('https://jansunwai.up.nic.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('http://agmarknet.gov.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://user:pass@agmarknet.gov.in/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://example.com/fake.gov.in')).toBe(false);
  });

  it('migrates legacy v0.9.0 project records forward to v1.0.0 cleanly', () => {
    const legacy = {
      id: 'PRJ-LEGACY-1',
      entityType: 'project',
      schemaVersion: LEGACY_SCHEMA_VERSION,
      layer: 'official',
      stage: 'sanctioned',
      authorityId: 'AUTH-MH-MSAMB',
      documentIds: ['DOC-1'],
      sourceName: 'MSAMB Bulletin',
      sourceUrl: 'https://msamb.gov.in/',
      publishedDate: '2026-09-01',
      fetchedAt: '2026-09-05T10:00:00Z',
      checkedDate: '2026-09-06',
      docVer: '1.2.0',
    };

    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.migratedFromVersion).toBe(LEGACY_SCHEMA_VERSION);
    expect(migrated.dataLayer).toBe('official');
    expect(migrated.fundingStage).toBe('sanctioned');
    expect(migrated.completionStage).toBe('unknown');
    expect(migrated.authorityIds).toEqual(['AUTH-MH-MSAMB']);
    expect(migrated.supportingDocumentIds).toEqual(['DOC-1']);
    expect(migrated.provenance.sourceUrl).toBe('https://msamb.gov.in/');
    expect(migrated.provenance.documentVersion).toBe('1.2.0');
    expect(migrated.stage).toBeUndefined();
    expect(migrated.layer).toBeUndefined();
  });

  it('throws on unsupported schema versions', () => {
    expect(() => migrateRecordToCurrentVersion({ id: 'X', schemaVersion: '3.0.0' })).toThrow(
      /Unsupported schema version/
    );
  });

  it('computes field-level diffs including nested provenance changes', () => {
    const prev = {
      id: 'PRJ-1',
      fundingStage: 'funds_released',
      completionStage: 'in_progress',
      sanctionedAmountInr: 1000000,
      provenance: {
        documentVersion: '1.0.0',
        reviewedAt: '2026-06-01',
      },
    };
    const next = {
      id: 'PRJ-1',
      fundingStage: 'utilized',
      completionStage: 'opened_for_public',
      sanctionedAmountInr: 1200000,
      provenance: {
        documentVersion: '2.0.0',
        reviewedAt: '2026-12-01',
      },
    };
    const diffs = diffRecordVersions(prev, next);
    const fields = diffs.map((d) => d.field);
    expect(fields).toContain('fundingStage');
    expect(fields).toContain('completionStage');
    expect(fields).toContain('sanctionedAmountInr');
    expect(fields).toContain('provenance.documentVersion');
    expect(fields).toContain('provenance.reviewedAt');
  });

  it('flags funding-vs-completion gaps without implying completion from sanction', () => {
    const gap = assessFundingCompletionGap({
      fundingStage: 'funds_released',
      completionStage: 'tender_issued',
    });
    expect(gap.hasGap).toBe(true);
    expect(gap.summary).toMatch(/does not prove completion/);

    const matched = assessFundingCompletionGap({
      fundingStage: 'utilized',
      completionStage: 'opened_for_public',
    });
    expect(matched.hasGap).toBe(false);
  });

  it('recursively finds forbidden PII and out-of-scope keys', () => {
    const sample = {
      id: 'DOC-1',
      nested: { aadhaarNumber: '1234', officialAccreditation: true },
    };
    expect(findForbiddenKeys(sample, FORBIDDEN_PII_KEYS)).toEqual(['nested.aadhaarNumber']);
    expect(findForbiddenKeys(sample, FORBIDDEN_OUT_OF_SCOPE_KEYS)).toEqual([
      'nested.officialAccreditation',
    ]);
  });
});
