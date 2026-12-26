import { describe, expect, it } from 'vitest';
import {
  ENTITY_TYPES,
  SCHEMA_DEFINITIONS,
  SCHEMA_VERSION,
  diffRecordVersions,
  findForbiddenPiiKeys,
  findOutOfScopeKeys,
  isOfficialHttpsUrl,
  isValidHelplineFormat,
  isValidIsoDate,
  isValidSemver,
  isVerifiedOfficialHelpline,
  migrateRecordToCurrentVersion,
} from './schemas.js';

describe('stateSchemeHelplineDirectory schemas (#5642)', () => {
  it('defines versioned v1.0.0 schemas for all 6 required entities', () => {
    expect(ENTITY_TYPES).toEqual([
      'authority',
      'service',
      'project',
      'location',
      'document',
      'status',
    ]);
    ENTITY_TYPES.forEach((entityType) => {
      expect(SCHEMA_DEFINITIONS[entityType]).toBeDefined();
      expect(SCHEMA_DEFINITIONS[entityType].version).toBe(SCHEMA_VERSION);
      expect(SCHEMA_DEFINITIONS[entityType].requiredFields).toContain('provenance');
      expect(SCHEMA_DEFINITIONS[entityType].requiredFields).toContain('dataLayer');
    });
  });

  it('validates official Indian government HTTPS domains strictly', () => {
    expect(isOfficialHttpsUrl('https://krishi.maharashtra.gov.in/circular')).toBe(true);
    expect(isOfficialHttpsUrl('https://jansunwai.up.nic.in')).toBe(true);
    expect(isOfficialHttpsUrl('https://india.gov.in')).toBe(true);
    expect(isOfficialHttpsUrl('http://krishi.maharashtra.gov.in')).toBe(false);
    expect(isOfficialHttpsUrl('https://fake-gov.in.example.com')).toBe(false);
    expect(isOfficialHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isOfficialHttpsUrl('https://user:pass@india.gov.in')).toBe(false);
  });

  it('validates ISO dates, semver strings, and helpline formats', () => {
    expect(isValidIsoDate('2026-10-01')).toBe(true);
    expect(isValidIsoDate('2026-12-10T09:15:00Z')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(isValidIsoDate('10/01/2026')).toBe(false);

    expect(isValidSemver('1.0.0')).toBe(true);
    expect(isValidSemver('2.10.3')).toBe(true);
    expect(isValidSemver('v1.0')).toBe(false);

    expect(isValidHelplineFormat('104')).toBe(true);
    expect(isValidHelplineFormat('1800-120-8040')).toBe(true);
    expect(isValidHelplineFormat('044-2827-6791')).toBe(true);
    expect(isValidHelplineFormat('not-a-phone')).toBe(false);
    expect(isValidHelplineFormat('12')).toBe(false);
  });

  it('detects forbidden PII/secret and out-of-scope accreditation keys recursively', () => {
    const sample = {
      id: 'x',
      nested: {
        email: 'user@example.com',
        complianceCertificate: 'fake-cert',
      },
    };
    expect(findForbiddenPiiKeys(sample)).toEqual(['nested.email']);
    expect(findOutOfScopeKeys(sample)).toEqual(['nested.complianceCertificate']);
  });

  it('migrates legacy v0.9.0 records without silently promoting crowd-sourced entries', () => {
    const legacyOfficial = {
      id: 'svc-legacy-1',
      entityType: 'service',
      schemaVersion: '0.9.0',
      dataLayer: 'official',
      isOfficialNumber: true,
      isCrowdSourced: false,
      helplineNumber: '1800-120-8040',
      sourceName: 'State Portal',
      sourceUrl: 'https://krishi.maharashtra.gov.in',
      publishedAt: '2026-01-01',
      retrievedAt: '2026-01-02T00:00:00Z',
      reviewedAt: '2026-01-02',
      docVersion: '0.9.0',
      documentIds: ['doc-1'],
    };

    const migrated = migrateRecordToCurrentVersion(legacyOfficial);
    expect(migrated.schemaVersion).toBe('1.0.0');
    expect(migrated.migratedFromVersion).toBe('0.9.0');
    expect(migrated.provenance.sourceUrl).toBe('https://krishi.maharashtra.gov.in');
    expect(migrated.supportingDocumentIds).toEqual(['doc-1']);
    expect(migrated.isOfficialNumber).toBe(true);
    expect(migrated.sourceUrl).toBeUndefined();

    const legacyCrowd = {
      ...legacyOfficial,
      id: 'svc-legacy-crowd',
      dataLayer: undefined,
      isCrowdSourced: true,
      sourceUrl: 'https://blog.example.com',
    };
    const migratedCrowd = migrateRecordToCurrentVersion(legacyCrowd);
    expect(migratedCrowd.dataLayer).toBe('public_submission');
    expect(migratedCrowd.isOfficialNumber).toBe(false);
    expect(isVerifiedOfficialHelpline(migratedCrowd)).toBe(false);
  });

  it('computes field-level diffs including nested provenance changes', () => {
    const v1 = {
      id: 'svc-1',
      helplineNumber: '1800-233-4000',
      contactStatus: 'changed',
      archivedHistory: [],
      provenance: { documentVersion: '1.0.0', reviewedAt: '2026-09-15' },
    };
    const v2 = {
      id: 'svc-1',
      helplineNumber: '1800-120-8040',
      contactStatus: 'active',
      archivedHistory: [{ previousHelplineNumber: '1800-233-4000' }],
      provenance: { documentVersion: '2.0.0', reviewedAt: '2026-12-10' },
    };
    const diffs = diffRecordVersions(v1, v2);
    expect(diffs).toEqual([
      { field: 'contactStatus', before: 'changed', after: 'active' },
      { field: 'helplineNumber', before: '1800-233-4000', after: '1800-120-8040' },
      { field: 'provenance.documentVersion', before: '1.0.0', after: '2.0.0' },
      { field: 'provenance.reviewedAt', before: '2026-09-15', after: '2026-12-10' },
    ]);
  });

  it('blocks non-official or crowd-sourced service records from isVerifiedOfficialHelpline', () => {
    const valid = {
      entityType: 'service',
      dataLayer: 'official',
      isCrowdSourced: false,
      isOfficialNumber: true,
      helplineNumber: '104',
      provenance: {
        sourceName: 'Karnataka Health Portal',
        sourceUrl: 'https://karunadu.karnataka.gov.in',
        publishedAt: '2026-02-05',
        retrievedAt: '2026-12-08T06:40:00Z',
        reviewedAt: '2026-12-08',
        documentVersion: '1.4.0',
      },
    };
    expect(isVerifiedOfficialHelpline(valid)).toBe(true);
    expect(isVerifiedOfficialHelpline({ ...valid, dataLayer: 'public_submission' })).toBe(false);
    expect(isVerifiedOfficialHelpline({ ...valid, isCrowdSourced: true })).toBe(false);
    expect(isVerifiedOfficialHelpline({ ...valid, provenance: { ...valid.provenance, sourceUrl: 'https://example.org' } })).toBe(false);
  });
});
