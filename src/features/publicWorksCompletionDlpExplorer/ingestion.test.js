import { describe, expect, it } from 'vitest';
import { DEFAULT_AS_OF, INITIAL_RECORDS, SAMPLE_INGESTION_BATCH } from './catalog.js';
import {
  adaptPortalExtractRecord,
  buildHealthSummary,
  detectConflicts,
  detectDuplicates,
  evaluateSourceHealth,
  ingestBatch,
  validateDatasetIntegrity,
  validateRecord,
} from './ingestion.js';
import { DATA_LAYERS, HEALTH_STATUSES, SCHEMA_VERSION, createProvenance } from './schemas.js';

describe('ingestion: adapters, validation, deduplication, versions, and stale records', () => {
  it('validates the initial dataset and detects expected conflicts and boundary issues', () => {
    const check = validateDatasetIntegrity(INITIAL_RECORDS);
    expect(check.errors).toEqual([]);
    // BBMP disputed draft handover intentionally carries a cross-state authority code
    expect(check.boundaryIssues.some((b) => b.workOrderId === 'wo-bbmp-ward85-drain')).toBe(true);
  });

  it('adapts e-procurement portal extracts cleanly without guessing missing fields', () => {
    const { record, adapter } = adaptPortalExtractRecord({
      recordKind: 'completion_certificate',
      id: 'cc-test-01',
      work_order_id: 'wo-test-01',
      cert_no: 'PWD/CC/2026/99',
      cert_type: 'provisional',
      issued_date: '15/08/2026',
      effective_completion_date: '',
      source_name: 'State PWD Portal',
      portal_url: 'https://pwd.maharashtra.gov.in',
      published_date: '16/08/2026',
      retrieved_at: '2026-12-01T10:00:00Z',
      last_verified_date: '01/12/2026',
      doc_version: '1.0.0',
    });

    expect(adapter).toBe('e_procurement_portal_extract');
    expect(record.issuedDate).toBe('2026-08-15');
    expect(record.effectiveCompletionDate).toBeNull();
    expect(record.provenance.lastVerifiedDate).toBe('2026-12-01');
    expect(validateRecord(record).ok).toBe(true);
  });

  it('enforces stale threshold boundaries (60d due soon, 90d current, 91d stale)', () => {
    const baseRecord = (lastVerifiedDate) => ({
      id: 'wo-stale-test',
      entityType: 'work_order',
      dataLayer: DATA_LAYERS.OFFICIAL,
      provenance: createProvenance({
        sourceName: 'Official Portal',
        sourceUrl: 'https://pmc.gov.in',
        publishedAt: '2026-01-01',
        retrievedAt: '2026-09-27T00:00:00Z',
        lastVerifiedDate,
        documentVersion: '1.0.0',
        retrievalStatus: 'verified',
      }),
    });

    const asOf = '2026-12-26T00:00:00Z';
    expect(evaluateSourceHealth(baseRecord('2026-11-26'), { asOf }).status).toBe(
      HEALTH_STATUSES.CURRENT
    );
    expect(evaluateSourceHealth(baseRecord('2026-09-27'), { asOf }).status).toBe(
      HEALTH_STATUSES.REVIEW_DUE_SOON
    );
    expect(evaluateSourceHealth(baseRecord('2026-09-26'), { asOf }).status).toBe(
      HEALTH_STATUSES.STALE
    );
  });

  it('detects unavailable sources and missing provenance before staleness', () => {
    const unavailable = INITIAL_RECORDS.find((r) => r.id === 'cc-lmc-2026-unavailable');
    const health = evaluateSourceHealth(unavailable, { asOf: DEFAULT_AS_OF });
    expect(health.status).toBe(HEALTH_STATUSES.UNAVAILABLE);

    const missing = {
      id: 'bad-prov',
      entityType: 'work_order',
      dataLayer: DATA_LAYERS.OFFICIAL,
      provenance: { sourceName: '', sourceUrl: 'http://insecure.example.com' },
    };
    expect(evaluateSourceHealth(missing, { asOf: DEFAULT_AS_OF }).status).toBe(
      HEALTH_STATUSES.MISSING_PROVENANCE
    );
  });

  it('detects side-by-side official conflicts on DLP duration and receiving authority', () => {
    const conflicts = detectConflicts(INITIAL_RECORDS);
    const dlpConflict = conflicts.find((c) => c.id === 'conflict-wo-bbmp-ward85-drain-defect_liability_clause');
    const hoConflict = conflicts.find((c) => c.id === 'conflict-wo-bbmp-ward85-drain-maintenance_handover');
    expect(dlpConflict).toBeDefined();
    expect(dlpConflict.claims).toHaveLength(2);
    expect(hoConflict).toBeDefined();
    expect(hoConflict.claims).toHaveLength(2);

    const summary = buildHealthSummary(INITIAL_RECORDS, DEFAULT_AS_OF);
    expect(summary.conflictWorkOrderIds).toContain('wo-bbmp-ward85-drain');
  });

  it('handles sample ingestion batch: adapts, migrates, supersedes into immutable history, deduplicates, and rejects PII/insecure URLs', () => {
    const { records, report } = ingestBatch(INITIAL_RECORDS, SAMPLE_INGESTION_BATCH);

    expect(report.accepted.some((a) => a.id === 'wo-nmc-ward22-drain')).toBe(true);
    expect(report.migrated.some((m) => m.id === 'insp-pmc-2026-03-legacy')).toBe(true);
    expect(report.superseded).toContainEqual({
      previousId: 'wo-pmc-ward12-road',
      previousVersion: '2.0.0',
      newId: 'wo-pmc-ward12-road-v21',
      newVersion: '2.1.0',
    });
    expect(report.duplicatesSkipped).toHaveLength(1);
    expect(report.rejected.some((r) => r.id === 'bad-pii-record')).toBe(true);

    const updatedWo = records.find((r) => r.logicalSeriesId === 'wo-pmc-ward12-road');
    expect(updatedWo.schemaVersion).toBe(SCHEMA_VERSION);
    expect(updatedWo.provenance.documentVersion).toBe('2.1.0');
    expect(updatedWo.archivedHistory).toHaveLength(2);
    expect(updatedWo.archivedHistory[1].provenance.retrievalStatus).toBe('archived');
    expect(updatedWo.archivedHistory[1].effectiveTo).toBe('2026-12-18');
  });

  it('rejects immutable version collisions and version regressions', () => {
    const existing = INITIAL_RECORDS.filter((r) => r.id === 'wo-pmc-ward12-road');
    const colliding = structuredClone(existing[0]);
    colliding.title = 'Tampered title at same 2.0.0 version';
    delete colliding.contentHash;

    const collisionResult = ingestBatch(existing, [colliding]);
    expect(collisionResult.report.rejected).toHaveLength(1);
    expect(collisionResult.report.rejected[0].errors[0]).toMatch(/Immutable version collision/i);

    const regression = structuredClone(existing[0]);
    regression.id = 'wo-pmc-ward12-road-old';
    regression.provenance.documentVersion = '1.5.0';
    delete regression.contentHash;

    const regResult = ingestBatch(existing, [regression]);
    expect(regResult.report.rejected).toHaveLength(1);
    expect(regResult.report.rejected[0].errors[0]).toMatch(/Version regression/i);
  });

  it('detects duplicate keys via detectDuplicates', () => {
    const dup = detectDuplicates([INITIAL_RECORDS[0], INITIAL_RECORDS[0]]);
    expect(dup).toHaveLength(1);
    expect(dup[0].type).toBe('series_version_duplicate');
  });
});
