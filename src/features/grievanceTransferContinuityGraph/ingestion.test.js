import { describe, expect, it } from 'vitest';
import { INITIAL_DATASET } from './dataset.js';
import {
  applyVersionedUpdate,
  assessSourceHealth,
  detectDuplicates,
  validateDatasetIntegrity,
  validateIngestionRecord,
} from './ingestion.js';

describe('grievanceTransferContinuityGraph ingestion & versioning (#5598)', () => {
  it('validates the full INITIAL_DATASET with zero schema or referential errors', () => {
    const report = validateDatasetIntegrity(INITIAL_DATASET);
    expect(report.valid).toBe(true);
    expect(report.errors).toEqual([]);
    expect(report.counts.caseGraphs).toBeGreaterThanOrEqual(5);
  });

  it('rejects non-HTTPS URLs, unconfirmed handoffs, and prohibited government-access wording', () => {
    const badDoc = validateIngestionRecord('documents', {
      id: 'doc-bad',
      title: 'Bad Notice',
      referenceCode: 'REF-1',
      docType: 'portal_notice',
      provenance: 'official',
      sourceUrl: 'http://insecure.gov.in/',
      effectiveFrom: '2026-05-01',
      effectiveTo: '2026-04-01',
      retrievedAt: '2026-12-01T10:00:00Z',
      lastVerifiedDate: '2026-12-01',
      extractSummary: 'Provides direct access to government case systems.',
    });
    expect(badDoc.valid).toBe(false);
    expect(badDoc.errors.some((e) => e.includes('HTTPS'))).toBe(true);
    expect(badDoc.errors.some((e) => e.includes('effectiveTo'))).toBe(true);
    expect(badDoc.errors.some((e) => e.includes('system-access'))).toBe(true);
  });

  it('detects duplicate IDs, checksum collisions, and duplicate case handoff hops', () => {
    const dupDataset = {
      ...INITIAL_DATASET,
      documents: [
        INITIAL_DATASET.documents[0],
        { ...INITIAL_DATASET.documents[0], id: 'doc-dup-checksum' },
      ],
      caseGraphs: [
        {
          ...INITIAL_DATASET.caseGraphs[0],
          handoffEdges: [
            INITIAL_DATASET.caseGraphs[0].handoffEdges[0],
            { ...INITIAL_DATASET.caseGraphs[0].handoffEdges[0], id: 'hop-dup-copy' },
          ],
        },
      ],
    };
    const findings = detectDuplicates(dupDataset);
    expect(findings.some((f) => f.type === 'checksum_collision')).toBe(true);
    expect(findings.some((f) => f.type === 'duplicate_handoff_hop')).toBe(true);
  });

  it('applies immutable version changes while preserving superseded history and effective dates', () => {
    const baseline = INITIAL_DATASET.documents[0];
    const unchanged = applyVersionedUpdate(baseline, {
      lastVerifiedDate: '2026-12-25',
    });
    expect(unchanged.status).toBe('unchanged_reverified');
    expect(unchanged.document.version).toBe(baseline.version);

    const updated = applyVersionedUpdate(baseline, {
      effectiveFrom: '2027-01-01',
      extractSummary: 'Revised 2027 transfer SLA from 48 hours to 24 hours.',
      lastVerifiedDate: '2026-12-26',
      changeNote: 'Shortened Ward-to-Drainage transfer SLA to 24h.',
    });
    expect(updated.status).toBe('updated_with_conflict');
    expect(updated.conflictFlags).toContain('effective_date_changed');
    expect(updated.document.version).toBe('1.2');
    expect(updated.document.previousChecksum).toBe(baseline.checksum);
    expect(updated.document.versionHistory.length).toBe(baseline.versionHistory.length + 1);
    expect(updated.document.versionHistory[0].superseded).toBe(true);
    expect(updated.document.versionHistory[1].effectiveTo).toBe('2027-01-01');
    expect(updated.document.versionHistory[2].superseded).toBe(false);
    // Input document stays unmutated
    expect(baseline.versionHistory[baseline.versionHistory.length - 1].superseded).toBe(false);
  });

  it('reports stale, conflicting, and unavailable sources in source-health monitoring', () => {
    const health = assessSourceHealth(INITIAL_DATASET, {
      referenceDate: '2026-12-26',
      staleAfterDays: 90,
    });
    expect(health.staleCount).toBeGreaterThanOrEqual(1);
    expect(health.unavailableCount).toBeGreaterThanOrEqual(1);
    expect(health.conflictingCaseCount).toBeGreaterThanOrEqual(1);

    const staleDoc = health.documents.find((d) => d.documentId === 'doc-up-jansunwai-pension-2026');
    expect(staleDoc.state).toBe('stale');
    expect(staleDoc.health).toBe('degraded');

    const unavailableDoc = health.documents.find((d) => d.documentId === 'doc-tn-cmwssb-charter-2026');
    expect(unavailableDoc.state).toBe('unavailable');
    expect(unavailableDoc.health).toBe('attention_required');
  });
});
