import { describe, expect, it } from 'vitest';
import {
  buildSourceHealthReport,
  classifySourceHealth,
  computeContentDigestSync,
  computeDocumentChecksum,
  detectSeriesConflicts,
  ingestSourceUpdate,
  matchJurisdiction,
  migrateDocumentToCurrentVersion,
} from './ingestion.js';
import { HEALTH_STATUSES, PROVENANCE_TYPES, SOURCE_SCHEMA_VERSION } from './models.js';
import { DISTRICT_HEALTH_REFERRAL_SEED } from './dataset.js';

const BASE_DOC = {
  id: 'doc-test-1',
  seriesId: 'series-test-1',
  title: 'District Referral Notice',
  documentType: 'referral_guideline',
  authorityId: 'auth-mh-dhs',
  locationId: 'loc-mh-pune-haveli',
  reportingPeriodId: 'rp-2026-q4',
  version: '1.0.0',
  publishedAt: '2026-10-01T10:00:00Z',
  retrievedAt: '2026-10-05T10:00:00Z',
  lastVerifiedDate: '2026-10-05',
  sourceUrl: 'https://arogya.maharashtra.gov.in/referral-notice.pdf',
  summary: 'Published referral desk pathway v1.',
  availability: 'reachable',
  provenance: PROVENANCE_TYPES.OFFICIAL,
  archivedHistory: [],
};

describe('districtHealthReferralNetwork ingestion & source-health', () => {
  it('migrates legacy v0.9.0 documents to schema v1.0.0', () => {
    const migrated = migrateDocumentToCurrentVersion({
      id: 'legacy-1',
      title: 'Old notice',
      officialUrl: 'https://nhm.maharashtra.gov.in/old.pdf',
      verifiedOn: '2026-09-01',
      docVersion: '1.1.0',
    });
    expect(migrated.schemaVersion).toBe(SOURCE_SCHEMA_VERSION);
    expect(migrated.sourceUrl).toBe('https://nhm.maharashtra.gov.in/old.pdf');
    expect(migrated.lastVerifiedDate).toBe('2026-09-01');
    expect(migrated.version).toBe('1.1.0');
    expect(Array.isArray(migrated.archivedHistory)).toBe(true);
  });

  it('produces deterministic checksums', async () => {
    const d1 = computeContentDigestSync({ a: 1, b: 2 });
    const d2 = computeContentDigestSync({ b: 2, a: 1 });
    expect(d1).toBe(d2);
    expect(d1).toMatch(/^fnv1a64:[a-f0-9]{16}$/);

    const asyncDigest = await computeDocumentChecksum('official-document-payload');
    expect(asyncDigest).toMatch(/^(sha256:[a-f0-9]{64}|fnv1a64:[a-f0-9]{16})$/);
  });

  it('inserts new docs, skips exact duplicates, rejects mutated same-version & downgrades, and archives updates', () => {
    const insertRes = ingestSourceUpdate([], BASE_DOC);
    expect(insertRes.status).toBe('inserted');
    expect(insertRes.documents).toHaveLength(1);

    const dupRes = ingestSourceUpdate(insertRes.documents, BASE_DOC);
    expect(dupRes.status).toBe('duplicate_skipped');

    const mutatedSameVer = ingestSourceUpdate(insertRes.documents, {
      ...BASE_DOC,
      summary: 'Tampered payload reusing version 1.0.0',
    });
    expect(mutatedSameVer.status).toBe('rejected');
    expect(mutatedSameVer.reason).toMatch(/Version conflict/i);

    const updateRes = ingestSourceUpdate(insertRes.documents, {
      ...BASE_DOC,
      version: '1.2.0',
      lastVerifiedDate: '2026-12-01',
      retrievedAt: '2026-12-01T10:00:00Z',
      summary: 'Updated official referral desk pathway v1.2.',
    });
    expect(updateRes.status).toBe('updated');
    expect(updateRes.supersededVersion).toBe('1.0.0');
    expect(updateRes.record.archivedHistory).toHaveLength(1);
    expect(updateRes.record.archivedHistory[0].version).toBe('1.0.0');

    const downgradeRes = ingestSourceUpdate(updateRes.documents, {
      ...BASE_DOC,
      version: '1.1.0',
    });
    expect(downgradeRes.status).toBe('rejected');
    expect(downgradeRes.reason).toMatch(/Non-monotonic/i);
  });

  it('rejects community-provenance records entering the official ingestion pipeline', () => {
    const res = ingestSourceUpdate([], {
      ...BASE_DOC,
      provenance: PROVENANCE_TYPES.COMMUNITY,
    });
    expect(res.status).toBe('rejected');
  });

  it('matches jurisdictions and reports explicit mismatch reasons', () => {
    const ok = matchJurisdiction(
      { state: 'Maharashtra', district: 'Pune', block: 'Haveli', programmeType: 'free_diagnostics' },
      { state: 'maharashtra', district: 'Pune' },
    );
    expect(ok.matched).toBe(true);
    expect(ok.mismatchReasons).toEqual([]);

    const mismatch = matchJurisdiction(
      { state: 'Karnataka', district: 'Mysuru', block: 'Nanjangud' },
      { state: 'Maharashtra', district: 'Pune' },
    );
    expect(mismatch.matched).toBe(false);
    expect(mismatch.mismatchReasons).toHaveLength(2);
  });

  it('detects conflicts and classifies source health in priority order', () => {
    const { conflicts, conflictingDocIds } = detectSeriesConflicts(
      DISTRICT_HEALTH_REFERRAL_SEED.documents,
    );
    expect(conflicts.length).toBeGreaterThanOrEqual(1);
    expect(conflictingDocIds.has('doc-mh-fdi-charter-a')).toBe(true);

    expect(
      classifySourceHealth({ id: 'missing', sourceUrl: '', lastVerifiedDate: '' }).status,
    ).toBe(HEALTH_STATUSES.MISSING_PROVENANCE);

    expect(
      classifySourceHealth(
        { id: 'doc-mh-fdi-charter-a', sourceUrl: 'https://nhm.maharashtra.gov.in/a', lastVerifiedDate: '2026-12-01' },
        { referenceDate: '2026-12-25', conflictingDocIds },
      ).status,
    ).toBe(HEALTH_STATUSES.CONFLICTING);

    expect(
      classifySourceHealth(
        { ...BASE_DOC, availability: 'unavailable', lastVerifiedDate: '2026-12-01' },
        { referenceDate: '2026-12-25' },
      ).status,
    ).toBe(HEALTH_STATUSES.UNAVAILABLE);

    expect(
      classifySourceHealth(
        { ...BASE_DOC, lastVerifiedDate: '2026-04-01' },
        { referenceDate: '2026-12-25' },
      ).status,
    ).toBe(HEALTH_STATUSES.STALE);

    expect(
      classifySourceHealth(
        { ...BASE_DOC, lastVerifiedDate: '2026-08-10' },
        { referenceDate: '2026-12-25' },
      ).status,
    ).toBe(HEALTH_STATUSES.REVIEW_DUE_SOON);

    expect(
      classifySourceHealth(
        { ...BASE_DOC, lastVerifiedDate: '2026-11-15' },
        { referenceDate: '2026-12-25' },
      ).status,
    ).toBe(HEALTH_STATUSES.HEALTHY);

    const report = buildSourceHealthReport(DISTRICT_HEALTH_REFERRAL_SEED.documents, '2026-12-25');
    expect(report.counts[HEALTH_STATUSES.HEALTHY]).toBeGreaterThan(0);
    expect(report.counts[HEALTH_STATUSES.CONFLICTING]).toBeGreaterThan(0);
    expect(report.counts[HEALTH_STATUSES.STALE]).toBeGreaterThan(0);
    expect(report.counts[HEALTH_STATUSES.UNAVAILABLE]).toBeGreaterThan(0);
    expect(report.counts[HEALTH_STATUSES.MISSING_PROVENANCE]).toBeGreaterThan(0);
  });
});
