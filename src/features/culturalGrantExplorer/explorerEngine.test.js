import { describe, it, expect } from 'vitest';
import {
  buildComparisonRows,
  buildDisclosureTimeline,
  buildDocumentsCsvExport,
  buildJsonExportEnvelope,
  computeFactualSummary,
  filterExplorerData,
  resolveProvenanceSummary,
} from './explorerEngine.js';
import { CATALOG_REFERENCE_DATE, SEED_COMMUNITY_SUBMISSIONS, SEED_DATASET } from './catalog.js';
import { DATA_LAYERS, SOURCE_HEALTH_STATUSES } from './schemas.js';
import { ROLES } from './privacy.js';

describe('culturalGrantExplorer engine', () => {
  it('filters by jurisdiction (including national coverage), health status, and search query', () => {
    const mh = filterExplorerData(
      SEED_DATASET,
      { jurisdictionCode: 'IN-MH', includeNational: true },
      CATALOG_REFERENCE_DATE
    );
    expect(mh.programmes.map((p) => p.id)).toContain('prog-mh-stage');
    expect(mh.programmes.map((p) => p.id)).toContain('prog-cfpg-in');
    expect(mh.programmes.map((p) => p.id)).not.toContain('prog-tn-lit');

    const mhOnly = filterExplorerData(
      SEED_DATASET,
      { jurisdictionCode: 'IN-MH', includeNational: false },
      CATALOG_REFERENCE_DATE
    );
    expect(mhOnly.programmes.map((p) => p.id)).toEqual(['prog-mh-stage']);

    const conflicts = filterExplorerData(
      SEED_DATASET,
      { healthStatus: SOURCE_HEALTH_STATUSES.CONFLICTING },
      CATALOG_REFERENCE_DATE
    );
    expect(conflicts.documents.length).toBeGreaterThanOrEqual(2);

    const search = filterExplorerData(
      SEED_DATASET,
      { query: 'oral literature' },
      CATALOG_REFERENCE_DATE
    );
    expect(search.programmes.map((p) => p.id)).toContain('prog-ka-archive');
  });

  it('orders timeline newest-first and sinks undated records to expose gaps', () => {
    const timeline = buildDisclosureTimeline(
      SEED_DATASET.documents,
      SEED_DATASET,
      CATALOG_REFERENCE_DATE
    );
    expect(timeline.length).toBe(SEED_DATASET.documents.length);
    const lastItem = timeline[timeline.length - 1];
    expect(lastItem.documentId).toBe('doc-rj-criteria-missing-prov');
    expect(lastItem.publishedAt).toBe('Missing date');
  });

  it('builds criteria vs award comparison rows without inferring applicant rankings', () => {
    const rows = buildComparisonRows(SEED_DATASET.programmes, SEED_DATASET, CATALOG_REFERENCE_DATE);
    expect(rows).toHaveLength(SEED_DATASET.programmes.length);
    rows.forEach((row) => {
      expect(row.applicantRankingInferred).toBe(false);
      expect(row.dataLayer).toBe(DATA_LAYERS.DERIVED);
    });
    const mh = rows.find((r) => r.programmeId === 'prog-mh-stage');
    expect(mh.hasConflict).toBe(true);
    expect(mh.corrigendumDeadline).toBe('2027-01-15');
    const up = rows.find((r) => r.programmeId === 'prog-up-craft');
    expect(up.awardAvailability).toBe('unavailable');
    expect(up.awardCount).toBeNull();
  });

  it('exposes full provenance and factual summary counts', () => {
    const doc = SEED_DATASET.documents.find((d) => d.id === 'doc-cfpg-criteria-2627-v110');
    const prov = resolveProvenanceSummary(doc, SEED_DATASET.documents, CATALOG_REFERENCE_DATE);
    expect(prov.sourceUrl).toMatch(/^https:\/\/www\.indiaculture\.gov\.in/);
    expect(prov.lastVerifiedAt).toBe('2026-12-18');
    expect(prov.checksumStatus).toBe('verified');

    const summary = computeFactualSummary(
      SEED_DATASET,
      SEED_COMMUNITY_SUBMISSIONS,
      CATALOG_REFERENCE_DATE
    );
    expect(summary.authorityCount).toBe(6);
    expect(summary.programmeCount).toBe(6);
    expect(summary.conflictingCount).toBeGreaterThanOrEqual(2);
    expect(summary.staleCount).toBeGreaterThanOrEqual(1);
    expect(summary.unavailableCount).toBeGreaterThanOrEqual(1);
    expect(summary.missingProvenanceCount).toBeGreaterThanOrEqual(1);
  });

  it('builds safe CSV and JSON export envelopes separating data layers', () => {
    const csv = buildDocumentsCsvExport(SEED_DATASET.documents, SEED_DATASET, {
      role: ROLES.PUBLIC_VIEWER,
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(csv).toContain('"last_verified_at"');
    expect(csv).toContain('"checksum_sha256"');
    expect(csv).toContain('"applicant_ranking_inferred"');

    const envDefault = buildJsonExportEnvelope(SEED_DATASET.documents, SEED_COMMUNITY_SUBMISSIONS, {
      role: ROLES.PUBLIC_VIEWER,
    });
    expect(envDefault.communitySubmissions).toHaveLength(0);
    expect(envDefault.officialDocuments.length).toBe(SEED_DATASET.documents.length);

    const envEditor = buildJsonExportEnvelope(SEED_DATASET.documents, SEED_COMMUNITY_SUBMISSIONS, {
      role: ROLES.EDITOR,
      includeCommunitySubmissions: true,
    });
    expect(envEditor.communitySubmissions).toHaveLength(SEED_COMMUNITY_SUBMISSIONS.length);
  });
});
