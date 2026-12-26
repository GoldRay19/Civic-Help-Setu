import { describe, expect, it } from 'vitest';
import { INITIAL_PUBLIC_SUBMISSIONS, INITIAL_RECORDS } from './catalog.js';
import {
  ENTITY_TYPES,
  SCHEMA_VERSION,
  compareSchemaVersions,
  diffRecordVersions,
  findForbiddenCertificationKeys,
  findForbiddenPrivacyKeys,
  migrateRecordToCurrentVersion,
  validateEntityRecord,
} from './schemas.js';

describe('publicHousingRepairTracker schemas', () => {
  it('validates every initial official record across all 6 entity types', () => {
    const seenTypes = new Set(INITIAL_RECORDS.map((r) => r.entityType));
    for (const type of ENTITY_TYPES) {
      expect(seenTypes.has(type)).toBe(true);
    }

    for (const record of INITIAL_RECORDS) {
      const result = validateEntityRecord(record);
      expect(result.errors, `${record.id} errors`).toEqual([]);
      expect(result.valid).toBe(true);
    }
  });

  it('validates initial public submissions without treating them as official findings', () => {
    for (const sub of INITIAL_PUBLIC_SUBMISSIONS) {
      const result = validateEntityRecord(sub);
      expect(result.valid).toBe(true);
      expect(sub.dataLayer).toBe('public_submission');
      expect(sub.isOfficialFinding).toBe(false);
    }
  });

  it('rejects resident identity and private unit fields anywhere in a record', () => {
    const bad = {
      ...INITIAL_RECORDS.find((r) => r.entityType === 'document'),
      flatNumber: 'B-402',
      residentName: 'Example Person',
    };
    expect(findForbiddenPrivacyKeys(bad)).toEqual(['flatNumber', 'residentName']);
    const res = validateEntityRecord(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('Privacy boundary violation'))).toBe(true);
  });

  it('rejects private location facilityScope', () => {
    const badLocation = {
      ...INITIAL_RECORDS.find((r) => r.entityType === 'location'),
      facilityScope: 'private_unit',
    };
    const res = validateEntityRecord(badLocation);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('public_common_area'))).toBe(true);
  });

  it('rejects out-of-scope accreditation/compliance/legal decision fields', () => {
    const bad = {
      ...INITIAL_RECORDS.find((r) => r.entityType === 'project'),
      complianceScore: 92,
      legalDecision: 'approved',
    };
    expect(findForbiddenCertificationKeys(bad)).toEqual(['complianceScore', 'legalDecision']);
    const res = validateEntityRecord(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('Out-of-scope field'))).toBe(true);
  });

  it('rejects public submissions marked as official/verified findings', () => {
    const badSub = {
      ...INITIAL_PUBLIC_SUBMISSIONS[0],
      isOfficialFinding: true,
      verifiedFinding: true,
    };
    const res = validateEntityRecord(badSub);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('isOfficialFinding'))).toBe(true);
    expect(res.errors.some((e) => e.includes('verified findings'))).toBe(true);
  });

  it('rejects non-government official source URLs and inverted timestamps', () => {
    const badDoc = {
      ...INITIAL_RECORDS.find((r) => r.entityType === 'document'),
      provenance: {
        sourceName: 'Blog Mirror',
        sourceUrl: 'https://example.org/notice',
        publishedAt: '2026-12-10',
        retrievedAt: '2026-12-01T10:00:00Z',
        reviewedAt: '2026-12-11',
        documentVersion: '1.0.0',
      },
    };
    const res = validateEntityRecord(badDoc);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes('.gov.in or .nic.in'))).toBe(true);
    expect(res.errors.some((e) => e.includes('cannot precede'))).toBe(true);
  });

  it('migrates legacy v0.9.0 records cleanly to v1.0.0 and rejects unsupported versions', () => {
    const legacy = {
      id: 'doc-legacy-1',
      entityType: 'document',
      schemaVersion: '0.9.0',
      authorityId: 'auth-dda',
      projectId: 'proj-dda-water-v1',
      locationId: 'loc-dda-r7',
      logicalSeriesId: 'series-legacy',
      documentKind: 'service_update',
      referenceNumber: 'DDA/LEGACY/01',
      title: 'Legacy Update',
      summary: 'Old format record.',
      documentVersion: '1.0.0',
      effectiveDate: '2026-11-01',
      isCurrent: true,
      sourceName: 'DDA Portal',
      sourceUrl: 'https://dda.gov.in/notices/legacy-01',
      publishedAt: '2026-11-01',
      retrievedAt: '2026-11-02T09:00:00Z',
      reviewedAt: '2026-11-03',
    };
    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.ok).toBe(true);
    expect(migrated.migrated).toBe(true);
    expect(migrated.record.schemaVersion).toBe(SCHEMA_VERSION);
    expect(migrated.record.migratedFromVersion).toBe('0.9.0');
    expect(validateEntityRecord(migrated.record).valid).toBe(true);

    const unsupported = migrateRecordToCurrentVersion({ schemaVersion: '2.5.0' });
    expect(unsupported.ok).toBe(false);
  });

  it('compares semantic versions and computes field-level diffs including provenance', () => {
    expect(compareSchemaVersions('0.9.0', '1.0.0')).toBe(-1);
    expect(compareSchemaVersions('1.0.0', '1.0.0')).toBe(0);
    expect(compareSchemaVersions('1.1.0', '1.0.0')).toBe(1);

    const v1 = INITIAL_RECORDS.find((r) => r.id === 'proj-mhada-lift-v1');
    const v2 = INITIAL_RECORDS.find((r) => r.id === 'proj-mhada-lift-v2');
    const changes = diffRecordVersions(v1, v2);
    expect(changes.some((c) => c.field === 'approvedBudgetInr' && c.before === 1850000 && c.after === 2020000)).toBe(true);
    expect(changes.some((c) => c.field === 'plannedCompletionDate' && c.before === '2026-08-31' && c.after === '2026-10-15')).toBe(true);
  });
});
