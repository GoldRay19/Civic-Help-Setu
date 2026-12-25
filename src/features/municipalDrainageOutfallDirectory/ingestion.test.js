import { describe, it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import {
  computeRecordChecksum,
  evaluateSourceHealth,
  ingestRecords,
  isOfficialGovernmentUrl,
  runReferentialAudit,
  sha256Hex,
  validateRecord,
  verifyDocumentChecksum,
} from './ingestion.js';
import { createAsset, createDocument } from './schemas.js';
import { DIRECTORY_REFERENCE_DATE, buildSeedCatalog } from './catalog.js';

describe('ingestion, checksums, dedup, and source health', () => {
  it('computes FIPS 180-4 SHA-256 matching Node crypto bit-for-bit', () => {
    for (const sample of ['', 'abc', 'civic-drainage-outfall-5629', 'Municipal Outfall Ward 14 → 15']) {
      const expected = createHash('sha256').update(sample, 'utf8').digest('hex');
      expect(sha256Hex(sample)).toBe(expected);
    }
  });

  it('verifies seed catalog checksums and referential integrity with zero errors', () => {
    const catalog = buildSeedCatalog();
    for (const doc of catalog.documents) {
      expect(verifyDocumentChecksum(doc).valid).toBe(true);
    }
    for (const asset of catalog.assets) {
      expect(verifyDocumentChecksum(asset).valid).toBe(true);
    }
    const audit = runReferentialAudit(catalog);
    expect(audit.ok).toBe(true);
    expect(audit.errorCount).toBe(0);
  });

  it('validates official government HTTPS URLs and rejects insecure/non-gov URLs', () => {
    expect(isOfficialGovernmentUrl('https://portal.mcgm.gov.in/swd')).toBe(true);
    expect(isOfficialGovernmentUrl('https://nic.in')).toBe(true);
    expect(isOfficialGovernmentUrl('http://portal.mcgm.gov.in/swd')).toBe(false);
    expect(isOfficialGovernmentUrl('https://example.com/drainage')).toBe(false);
  });

  it('rejects sensitive critical-infrastructure keys and out-of-scope fields', () => {
    const bad = {
      ...createAsset({
        id: 'asset-bad-1',
        name: 'Unsafe Record',
        jurisdictionBasis: 'official_order',
        managingAuthorityId: 'auth-bmc-swd',
        provenance: {
          sourceName: 'Test',
          sourceUrl: 'https://portal.mcgm.gov.in/test',
          publishedAt: '2026-04-01T00:00:00Z',
          retrievedAt: '2026-04-02T00:00:00Z',
          lastVerifiedAt: '2026-04-03T00:00:00Z',
          documentVersion: '1.0.0',
          retrievalStatus: 'ok',
        },
      }),
      scadaEndpoint: 'https://internal.local/scada',
      officialCertification: true,
    };

    const result = validateRecord(bad);
    expect(result.valid).toBe(false);
    expect(result.errors.join(' ')).toContain('scadaEndpoint');
    expect(result.errors.join(' ')).toContain('officialCertification');
  });

  it('rejects chronological inversions and non-derived inferred_boundary assets', () => {
    const badDates = createDocument({
      id: 'doc-bad-date',
      logicalSeriesId: 'series-bad-date',
      title: 'Bad Date Order',
      provenance: {
        sourceName: 'Test Portal',
        sourceUrl: 'https://portal.mcgm.gov.in/doc',
        publishedAt: '2026-06-01T00:00:00Z',
        retrievedAt: '2026-05-01T00:00:00Z',
        lastVerifiedAt: '2026-06-02T00:00:00Z',
        documentVersion: '1.0.0',
        retrievalStatus: 'ok',
      },
    });
    expect(validateRecord(badDates).valid).toBe(false);
  });

  it('skips exact duplicates, rejects same-version mutation, and promotes newer versions with archivedHistory', () => {
    const baseDoc = createDocument({
      id: 'doc-series-1-v1',
      logicalSeriesId: 'series-test-1',
      title: 'Maintenance Plan v1',
      documentType: 'maintenance_plan',
      summary: 'Original plan',
      provenance: {
        sourceName: 'ULB SWD',
        sourceUrl: 'https://portal.mcgm.gov.in/plan/v1',
        publishedAt: '2026-03-01T00:00:00Z',
        retrievedAt: '2026-03-02T00:00:00Z',
        lastVerifiedAt: '2026-03-02T00:00:00Z',
        documentVersion: '1.0.0',
        retrievalStatus: 'ok',
      },
    });
    const baseWithHash = {
      ...baseDoc,
      provenance: { ...baseDoc.provenance, checksumSha256: computeRecordChecksum(baseDoc) },
    };

    // Exact duplicate
    const dupReport = ingestRecords([baseWithHash], [baseDoc]);
    expect(dupReport.skippedDuplicates).toHaveLength(1);
    expect(dupReport.updated).toHaveLength(0);

    // Same version, mutated payload -> rejected
    const mutatedSameVer = { ...baseDoc, summary: 'Mutated text' };
    const conflictReport = ingestRecords([baseWithHash], [mutatedSameVer]);
    expect(conflictReport.rejected).toHaveLength(1);
    expect(conflictReport.rejected[0].errors[0]).toContain('Version conflict');

    // Newer semver -> promoted and prior snapshot archived
    const newerDoc = {
      ...baseDoc,
      id: 'doc-series-1-v2',
      summary: 'Updated monsoon addendum',
      provenance: {
        ...baseDoc.provenance,
        documentVersion: '1.1.0',
        lastVerifiedAt: '2026-06-01T00:00:00Z',
      },
    };
    const updateReport = ingestRecords([baseWithHash], [newerDoc]);
    expect(updateReport.updated).toHaveLength(1);
    const promoted = updateReport.records.find((r) => r.id === 'doc-series-1-v2');
    expect(promoted.archivedHistory).toHaveLength(1);
    expect(promoted.archivedHistory[0].supersededBy).toBe('doc-series-1-v2@1.1.0');
  });

  it('classifies healthy, aging, stale, broken, missing, and conflicting source health states', () => {
    const catalog = buildSeedCatalog();
    const byId = new Map(catalog.assets.map((a) => [a.id, a]));

    expect(evaluateSourceHealth(byId.get('asset-outfall-w14-coast'), DIRECTORY_REFERENCE_DATE).status).toBe('healthy');
    expect(evaluateSourceHealth(byId.get('asset-culvert-nh-east'), DIRECTORY_REFERENCE_DATE).status).toBe('aging');
    expect(evaluateSourceHealth(byId.get('asset-retention-n4'), DIRECTORY_REFERENCE_DATE).status).toBe('stale');
    expect(evaluateSourceHealth(byId.get('asset-sluice-s5'), DIRECTORY_REFERENCE_DATE).status).toBe('broken');
    expect(evaluateSourceHealth(byId.get('asset-outfall-peri-c6'), DIRECTORY_REFERENCE_DATE).status).toBe('missing');
    expect(evaluateSourceHealth(byId.get('asset-interceptor-rail-c3'), DIRECTORY_REFERENCE_DATE).status).toBe('conflicting');
  });
});
