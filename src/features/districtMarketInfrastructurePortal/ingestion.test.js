import { describe, expect, it } from 'vitest';
import { CATALOG_REFERENCE_DATE, createInitialCatalogSnapshot } from './catalog.js';
import {
  buildTraceabilityAudit,
  checkMissingLifecycleDocuments,
  computeContentFingerprint,
  computeRecordDedupeKey,
  detectCrossSourceConflicts,
  evaluateSourceHealth,
  ingestRecordsWithDeduplication,
  validateEntityRecord,
} from './ingestion.js';
import { CURRENT_SCHEMA_VERSION } from './schemas.js';

function makeValidDoc(overrides = {}) {
  return {
    id: 'DOC-TEST-001',
    logicalSeriesId: 'DOC-TEST-001',
    entityType: 'document',
    schemaVersion: CURRENT_SCHEMA_VERSION,
    dataLayer: 'official',
    projectId: 'PRJ-MKT-UP-002',
    authorityId: 'AUTH-UP-MANDI',
    documentType: 'work_milestone',
    referenceNumber: 'UPMP-TEST-2026-01',
    title: 'Test Work Milestone Record',
    summary: 'Structural foundation complete.',
    reportedFundingStage: 'funds_released',
    reportedCompletionStage: 'in_progress',
    reportedAmountInr: 18500000,
    provenance: {
      sourceName: 'UP Mandi Parishad',
      sourceUrl: 'https://upmandiparishad.upsdc.gov.in/',
      publishedAt: '2026-12-10',
      retrievedAt: '2026-12-15T10:00:00Z',
      reviewedAt: '2026-12-15',
      documentVersion: '1.0.0',
      retrievalStatus: 'available',
      supersededBy: null,
      notes: '',
    },
    ...overrides,
  };
}

describe('districtMarketInfrastructurePortal ingestion (#5641)', () => {
  it('validates compliant official records and rejects bad URLs, timestamp order, PII, and out-of-scope claims', () => {
    expect(validateEntityRecord(makeValidDoc()).valid).toBe(true);

    const bad = makeValidDoc({
      aadhaarNumber: '1234 5678 9012',
      complianceCertificate: 'YES',
      provenance: {
        sourceName: 'Unofficial Blog',
        sourceUrl: 'https://example.org/post',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-10T00:00:00Z',
        reviewedAt: '2026-12-20',
        documentVersion: 'invalid',
      },
    });
    const result = validateEntityRecord(bad);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('Out-of-scope'))).toBe(true);
    expect(result.errors.some((e) => e.includes('PII'))).toBe(true);
    expect(result.errors.some((e) => e.includes('.gov.in'))).toBe(true);
    expect(result.errors.some((e) => e.includes('retrievedAt cannot precede'))).toBe(true);
    expect(result.errors.some((e) => e.includes('semantic version'))).toBe(true);
  });

  it('prevents public submissions from asserting isOfficialFinding', () => {
    const spoofed = makeValidDoc({ dataLayer: 'public_submission', isOfficialFinding: true });
    const result = validateEntityRecord(spoofed);
    expect(result.valid).toBe(false);
    expect(result.errors.some((e) => e.includes('isOfficialFinding'))).toBe(true);
  });

  it('deduplicates exact repeats and archives previous versions on substantive change', () => {
    const catalog = createInitialCatalogSnapshot();
    const doc = makeValidDoc();
    expect(computeRecordDedupeKey(doc)).toBe('official::document::doc-test-001');
    expect(computeContentFingerprint(doc)).toMatch(/^fnv1a_/);

    const first = ingestRecordsWithDeduplication(catalog, [doc]);
    expect(first.added).toHaveLength(1);
    expect(first.duplicates).toHaveLength(0);
    expect(first.updated).toHaveLength(0);

    // Exact duplicate skipped
    const dup = ingestRecordsWithDeduplication(first.catalog, [doc]);
    expect(dup.duplicates).toHaveLength(1);
    expect(dup.added).toHaveLength(0);

    // Updated revision archives v1.0.0
    const revised = makeValidDoc({
      summary: 'Roof slab completed.',
      provenance: { ...doc.provenance, documentVersion: '1.1.0', reviewedAt: '2026-12-24' },
    });
    const upd = ingestRecordsWithDeduplication(dup.catalog, [revised]);
    expect(upd.updated).toHaveLength(1);
    expect(upd.updated[0].previousVersion).toBe('1.0.0');
    expect(upd.updated[0].newVersion).toBe('1.1.0');
    const stored = upd.catalog.documents.find((d) => d.id === 'DOC-TEST-001');
    expect(stored.archivedHistory).toHaveLength(1);
    expect(stored.archivedHistory[0].provenance.retrievalStatus).toBe('archived');
    expect(stored.archivedHistory[0].provenance.supersededBy).toBe('DOC-TEST-001');
  });

  it('supports auto-migration of v0.9.0 records and dry-run isolation', () => {
    const catalog = createInitialCatalogSnapshot();
    const legacy = {
      id: 'PRJ-LEG-001',
      entityType: 'project',
      schemaVersion: '0.9.0',
      layer: 'official',
      title: 'Legacy Shed',
      district: 'Pune',
      state: 'Maharashtra',
      locationId: 'LOC-MH-NASHIK-01',
      serviceId: 'SRV-AMI-GRANT',
      authorityId: 'AUTH-MH-MSAMB',
      stage: 'sanctioned',
      sourceName: 'MSAMB',
      sourceUrl: 'https://msamb.gov.in/',
      publishedDate: '2026-11-01',
      fetchedAt: '2026-11-05T08:00:00Z',
      checkedDate: '2026-11-06',
      docVer: '1.0.0',
    };
    const dry = ingestRecordsWithDeduplication(catalog, [legacy], { autoMigrate: true, dryRun: true });
    expect(dry.added).toHaveLength(1);
    expect(dry.catalog.projects.length).toBe(catalog.projects.length);

    const committed = ingestRecordsWithDeduplication(catalog, [legacy], { autoMigrate: true, dryRun: false });
    expect(committed.catalog.projects.length).toBe(catalog.projects.length + 1);
  });

  it('detects cross-source amount and completion conflicts without auto-resolution', () => {
    const catalog = createInitialCatalogSnapshot();
    const conflicts = detectCrossSourceConflicts(catalog.documents, catalog.projects);
    const indore = conflicts.filter((c) => c.projectId === 'PRJ-MKT-MP-003');
    expect(indore.some((c) => c.conflictType === 'amount_mismatch')).toBe(true);
    expect(indore.some((c) => c.conflictType === 'completion_status_mismatch')).toBe(true);
  });

  it('marks missing and unreachable lifecycle slots explicitly', () => {
    const catalog = createInitialCatalogSnapshot();
    const up = catalog.projects.find((p) => p.id === 'PRJ-MKT-UP-002');
    const upSlots = checkMissingLifecycleDocuments(up, catalog.documents);
    expect(upSlots.find((s) => s.stageKey === 'grant_order').availability).toBe('available');
    expect(upSlots.find((s) => s.stageKey === 'completion_record').availability).toBe('unavailable');
    expect(upSlots.find((s) => s.stageKey === 'opening_notice').availability).toBe('unavailable');

    const ka = catalog.projects.find((p) => p.id === 'PRJ-MKT-KA-004');
    const kaSlots = checkMissingLifecycleDocuments(ka, catalog.documents);
    expect(kaSlots.find((s) => s.stageKey === 'tender_document').availability).toBe('source_unreachable');
  });

  it('classifies all six source-health states accurately', () => {
    const healthy = evaluateSourceHealth(
      makeValidDoc({ provenance: { ...makeValidDoc().provenance, reviewedAt: '2026-12-10' } }),
      { referenceDate: CATALOG_REFERENCE_DATE }
    );
    expect(healthy.state).toBe('healthy');

    const warning = evaluateSourceHealth(
      makeValidDoc({ provenance: { ...makeValidDoc().provenance, reviewedAt: '2026-08-05' } }),
      { referenceDate: CATALOG_REFERENCE_DATE }
    );
    expect(warning.state).toBe('review_warning');

    const stale = evaluateSourceHealth(
      makeValidDoc({ provenance: { ...makeValidDoc().provenance, reviewedAt: '2026-04-20' } }),
      { referenceDate: CATALOG_REFERENCE_DATE }
    );
    expect(stale.state).toBe('stale');

    const conflicting = evaluateSourceHealth(makeValidDoc(), {
      referenceDate: CATALOG_REFERENCE_DATE,
      conflictingProjectIds: new Set(['PRJ-MKT-UP-002']),
    });
    expect(conflicting.state).toBe('conflicting');

    const unavailable = evaluateSourceHealth(makeValidDoc(), {
      referenceDate: CATALOG_REFERENCE_DATE,
      hasUnavailableDoc: true,
    });
    expect(unavailable.state).toBe('unavailable');

    const missingProv = evaluateSourceHealth(
      makeValidDoc({ provenance: { sourceName: 'X', sourceUrl: 'http://bad.example' } }),
      { referenceDate: CATALOG_REFERENCE_DATE }
    );
    expect(missingProv.state).toBe('missing_provenance');
  });

  it('builds a traceability audit confirming official URL and review date on initial catalog', () => {
    const catalog = createInitialCatalogSnapshot();
    const audit = buildTraceabilityAudit(catalog);
    expect(audit.totalProjects).toBe(catalog.projects.length);
    expect(audit.fullyTraceableCount).toBe(catalog.projects.length);
    expect(audit.untraceableCount).toBe(0);
    expect(audit.conflictCount).toBeGreaterThan(0);
  });
});
