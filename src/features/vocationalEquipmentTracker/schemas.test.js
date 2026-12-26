import { describe, expect, it } from 'vitest';
import {
  CURRENT_SCHEMA_VERSION,
  ENTITY_TYPES,
  diffRecordVersions,
  findForbiddenLearnerPiiKeys,
  findOutOfScopeKeys,
  isOfficialGovernmentUrl,
  migrateRecordToCurrentVersion,
} from './schemas.js';

describe('vocationalEquipmentTracker/schemas', () => {
  it('defines all six required entity types', () => {
    expect(ENTITY_TYPES).toEqual([
      'authority',
      'service',
      'project',
      'location',
      'document',
      'status',
    ]);
  });

  it('migrates legacy 0.9.0 project records to 1.0.0 with provenance intact', () => {
    const legacy = {
      id: 'proj-legacy-1',
      seriesId: 'series-legacy-1',
      entityType: 'project',
      schemaVersion: '0.9.0',
      authorityId: 'auth-dgt-msde',
      serviceId: 'svc-ev-diagnostics',
      locationId: 'loc-nsti-bengaluru-ev',
      title: 'Legacy CNC Lathe Package',
      trade: 'Turner',
      equipmentSummary: '4 lathes',
      quantity: 4,
      contractValue: 2200000,
      vendorName: 'Legacy Vendor',
      status: 'delivered',
      sourceTitle: 'Legacy DGT Notice',
      sourceLink: 'https://dgt.gov.in/legacy',
      publishedDate: '2025-04-01',
      fetchedAt: '2025-04-05T10:00:00Z',
      verifiedDate: '2025-04-06',
      docVersion: '1.0.0',
    };

    const migrated = migrateRecordToCurrentVersion(legacy);
    expect(migrated.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(migrated.migratedFromVersion).toBe('0.9.0');
    expect(migrated.logicalSeriesId).toBe('series-legacy-1');
    expect(migrated.procurementStatus).toBe('delivered');
    expect(migrated.operationalStatus).toBe('unverified');
    expect(migrated.sanctionedQuantity).toBe(4);
    expect(migrated.awardValueInr).toBe(2200000);
    expect(migrated.provenance).toEqual({
      sourceName: 'Legacy DGT Notice',
      sourceUrl: 'https://dgt.gov.in/legacy',
      publishedAt: '2025-04-01',
      retrievedAt: '2025-04-05T10:00:00Z',
      reviewedAt: '2025-04-06',
      documentVersion: '1.0.0',
    });
    expect(migrated.sourceLink).toBeUndefined();
  });

  it('rejects unsupported schema versions', () => {
    expect(() =>
      migrateRecordToCurrentVersion({ id: 'x', schemaVersion: '0.1.0' })
    ).toThrow(/Unsupported schemaVersion/);
  });

  it('computes field-level diffs including nested provenance changes', () => {
    const v1 = {
      id: 'proj-1',
      operationalStatus: 'installed_not_commissioned',
      commissionedQuantity: 0,
      awardValueInr: 1000000,
      provenance: {
        documentVersion: '1.0.0',
        reviewedAt: '2026-09-01',
      },
    };
    const v2 = {
      id: 'proj-1',
      operationalStatus: 'commissioned_available',
      commissionedQuantity: 6,
      awardValueInr: 1050000,
      provenance: {
        documentVersion: '1.1.0',
        reviewedAt: '2026-12-10',
      },
    };

    const diffs = diffRecordVersions(v1, v2);
    expect(diffs.map((d) => d.field)).toEqual([
      'awardValueInr',
      'commissionedQuantity',
      'operationalStatus',
      'provenance.documentVersion',
      'provenance.reviewedAt',
    ]);
    expect(diffs.find((d) => d.field === 'operationalStatus')).toEqual({
      field: 'operationalStatus',
      before: 'installed_not_commissioned',
      after: 'commissioned_available',
    });
  });

  it('detects out-of-scope accreditation/compliance keys and learner PII keys', () => {
    expect(findOutOfScopeKeys({ accreditationStatus: 'approved', complianceScore: 95 })).toEqual([
      'accreditationStatus',
      'complianceScore',
    ]);
    expect(findForbiddenLearnerPiiKeys({ learnerName: 'A', rollNumber: '123', aadhaar: '1111' })).toEqual([
      'learnerName',
      'rollNumber',
      'aadhaar',
    ]);
  });

  it('allows only HTTPS .gov.in and .nic.in domains as official government URLs', () => {
    expect(isOfficialGovernmentUrl('https://dgt.gov.in/notices')).toBe(true);
    expect(isOfficialGovernmentUrl('https://ncvtmis.gov.in/')).toBe(true);
    expect(isOfficialGovernmentUrl('https://services.nic.in/portal')).toBe(true);
    expect(isOfficialGovernmentUrl('http://dgt.gov.in/insecure')).toBe(false);
    expect(isOfficialGovernmentUrl('https://dgt.gov.in.evil.example/')).toBe(false);
    expect(isOfficialGovernmentUrl('https://example.org/blog')).toBe(false);
  });
});
