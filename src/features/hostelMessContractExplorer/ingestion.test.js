import { describe, expect, it } from 'vitest';
import { HEALTH_STATUS, PROVENANCE, RETRIEVAL_STATUS, isValidChecksum } from './models.js';
import {
  buildSourceHealthSummary,
  computeContentDigestSync,
  computeDocumentChecksum,
  detectDocumentConflicts,
  diffDocumentVersions,
  evaluateDocumentHealth,
  ingestDocumentBatch,
  migrateDocumentToCurrentVersion,
} from './ingestion.js';
import { AS_OF_DATE, HOSTEL_MESS_DATASET } from './dataset.js';

describe('hostelMessContractExplorer ingestion, updates & source health', () => {
  it('computes deterministic checksums synchronously and asynchronously', async () => {
    const syncA = computeContentDigestSync({ a: 1, b: 2 });
    const syncB = computeContentDigestSync({ b: 2, a: 1 });
    expect(syncA).toBe(syncB);
    expect(isValidChecksum(syncA)).toBe(true);

    const asyncHash = await computeDocumentChecksum({ a: 1, b: 2 });
    expect(isValidChecksum(asyncHash)).toBe(true);
  });

  it('migrates legacy 0.9.0 documents to current schema version', () => {
    const migrated = migrateDocumentToCurrentVersion({
      id: 'legacy-1',
      schemaVersion: '0.9.0',
      seriesId: 'series-legacy',
      type: 'inspection_report',
      title: 'Legacy Note',
      hostelId: 'asset-ka-yelahanka',
      authorityId: 'auth-ka-swd',
      period: '2026-Q3',
      layer: 'official',
      publisher: 'KA SWD',
      url: 'https://swd.karnataka.gov.in/',
      publishDate: '2026-08-01',
      fetchedAt: '2026-08-02T10:00:00Z',
      verifiedDate: '2026-08-02',
      version: '1.0.0',
    });
    expect(migrated.schemaVersion).toBe('1.0.0');
    expect(migrated.migratedFromVersion).toBe('0.9.0');
    expect(isValidChecksum(migrated.checksum)).toBe(true);
  });

  it('detects exact duplicates, rejects mutated version reuse, and supersedes newer versions', () => {
    const existingDoc = HOSTEL_MESS_DATASET.documents.find((d) => d.id === 'doc-tn-g-insp');
    const result = ingestDocumentBatch(HOSTEL_MESS_DATASET.documents, [
      // Exact duplicate
      { ...existingDoc },
      // Mutated payload reusing same version 1.0.0
      {
        ...existingDoc,
        checksum: '',
        summary: 'Mutated text without incrementing version.',
      },
      // Valid update with incremented version 1.1.0
      {
        ...existingDoc,
        id: 'doc-tn-g-insp-v2',
        documentVersion: '1.1.0',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-21T08:00:00Z',
        lastVerifiedDate: '2026-12-21',
        checksum: '',
        reportedDeficienciesCount: 0,
        summary: 'Updated inspection summary after ventilation fan repair.',
      },
      // Invalid timestamp order (retrievedAt before publishedAt)
      {
        id: 'doc-bad-time',
        logicalSeriesId: 'series-bad-time',
        documentType: 'inspection_report',
        title: 'Bad Time',
        assetId: 'asset-tn-guindy',
        authorityId: 'auth-tn-bcmbcd',
        provenance: PROVENANCE.OFFICIAL,
        sourceUrl: 'https://bcmbcmw.tn.gov.in/',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-10T08:00:00Z',
        lastVerifiedDate: '2026-12-20',
        documentVersion: '1.0.0',
      },
      // Unsupported certification text
      {
        id: 'doc-bad-verdict',
        logicalSeriesId: 'series-bad-verdict',
        documentType: 'service_standard',
        title: 'Officially certified safe hostel mess',
        assetId: 'asset-tn-guindy',
        authorityId: 'auth-tn-bcmbcd',
        provenance: PROVENANCE.OFFICIAL,
        sourceUrl: 'https://bcmbcmw.tn.gov.in/',
        publishedAt: '2026-12-10',
        retrievedAt: '2026-12-11T08:00:00Z',
        lastVerifiedDate: '2026-12-11',
        documentVersion: '1.0.0',
      },
    ]);

    expect(result.duplicates).toHaveLength(1);
    expect(result.accepted).toHaveLength(1);
    expect(result.superseded).toHaveLength(1);
    expect(result.superseded[0].previousId).toBe('doc-tn-g-insp');
    expect(result.superseded[0].newId).toBe('doc-tn-g-insp-v2');
    expect(result.rejected.length).toBe(3);

    const archivedPrev = result.documents.find((d) => d.id === 'doc-tn-g-insp');
    expect(archivedPrev.retrievalStatus).toBe(RETRIEVAL_STATUS.ARCHIVED);
    expect(archivedPrev.supersededBy).toBe('doc-tn-g-insp-v2');

    const newDoc = result.documents.find((d) => d.id === 'doc-tn-g-insp-v2');
    expect(newDoc.archivedHistory).toHaveLength(1);
    const diffs = diffDocumentVersions(existingDoc, newDoc);
    expect(diffs.some((d) => d.field === 'reportedDeficienciesCount')).toBe(true);
  });

  it('flags conflicting, stale, unavailable, missing_provenance, and healthy records accurately', () => {
    const conflicts = detectDocumentConflicts(HOSTEL_MESS_DATASET.documents);
    expect(conflicts.some((c) => c.assetId === 'asset-mh-pune' && c.field === 'reportedDeficienciesCount')).toBe(true);

    const summary = buildSourceHealthSummary(HOSTEL_MESS_DATASET.documents, AS_OF_DATE);
    expect(summary.counts.healthy).toBeGreaterThan(0);
    expect(summary.counts.conflicting).toBeGreaterThan(0);
    expect(summary.counts.stale).toBeGreaterThan(0);
    expect(summary.counts.unavailable).toBeGreaterThan(0);
    expect(summary.counts.missing_provenance).toBeGreaterThan(0);
    expect(summary.counts.archived).toBeGreaterThan(0);

    const missingHealth = evaluateDocumentHealth(
      HOSTEL_MESS_DATASET.documents.find((d) => d.id === 'doc-tn-g-missing'),
      conflicts,
      AS_OF_DATE,
    );
    expect(missingHealth.status).toBe(HEALTH_STATUS.MISSING_PROVENANCE);

    const staleHealth = evaluateDocumentHealth(
      HOSTEL_MESS_DATASET.documents.find((d) => d.id === 'doc-up-l-ctr'),
      conflicts,
      AS_OF_DATE,
    );
    expect(staleHealth.status).toBe(HEALTH_STATUS.STALE);

    const withdrawnHealth = evaluateDocumentHealth(
      HOSTEL_MESS_DATASET.documents.find((d) => d.id === 'doc-rj-j-withdrawn'),
      conflicts,
      AS_OF_DATE,
    );
    expect(withdrawnHealth.status).toBe(HEALTH_STATUS.UNAVAILABLE);
  });
});
