import { describe, expect, it } from 'vitest';
import { INITIAL_RECORDS, REFERENCE_DATE } from './catalog.js';
import {
  buildSourceHealthReport,
  createCorrectionSubmission,
  detectCrossSourceConflicts,
  evaluateRecordHealth,
  ingestRecordBatch,
  transitionCorrectionStatus,
} from './ingestion.js';

describe('publicHousingRepairTracker ingestion, health & correction queue', () => {
  it('flags healthy, warning, stale, unavailable, and missing-provenance records', () => {
    const healthy = evaluateRecordHealth(
      INITIAL_RECORDS.find((r) => r.id === 'doc-dda-notice-01'),
      { referenceDate: REFERENCE_DATE }
    );
    expect(healthy.healthState).toBe('healthy');
    expect(healthy.reviewWarning).toBe(false);

    const stale = evaluateRecordHealth(
      INITIAL_RECORDS.find((r) => r.id === 'doc-tnuhdb-notice-01'),
      { referenceDate: REFERENCE_DATE }
    );
    expect(stale.healthState).toBe('stale');
    expect(stale.ageDays).toBeGreaterThan(180);

    const warning = evaluateRecordHealth(
      {
        dataLayer: 'official',
        provenance: {
          sourceName: 'Test Portal',
          sourceUrl: 'https://dda.gov.in/test',
          publishedAt: '2026-08-01',
          retrievedAt: '2026-08-02T00:00:00Z',
          reviewedAt: '2026-08-10',
          documentVersion: '1.0.0',
        },
      },
      { referenceDate: REFERENCE_DATE }
    );
    expect(warning.healthState).toBe('healthy');
    expect(warning.reviewWarning).toBe(true);

    const unavailable = evaluateRecordHealth(
      INITIAL_RECORDS.find((r) => r.id === 'doc-tnuhdb-insp-01'),
      { referenceDate: REFERENCE_DATE }
    );
    expect(unavailable.healthState).toBe('unavailable');

    const missing = evaluateRecordHealth({ dataLayer: 'official' }, { referenceDate: REFERENCE_DATE });
    expect(missing.healthState).toBe('missing_provenance');
  });

  it('detects cross-source conflicts on budget and planned completion date', () => {
    const conflicts = detectCrossSourceConflicts(INITIAL_RECORDS);
    expect(conflicts.length).toBeGreaterThanOrEqual(2);
    expect(conflicts.every((c) => c.dataLayer === 'derived')).toBe(true);
    expect(conflicts.some((c) => c.projectId === 'proj-mhada-lift-v2' && c.field === 'disclosedBudgetInr')).toBe(true);
    expect(conflicts.some((c) => c.projectId === 'proj-mhada-lift-v2' && c.field === 'disclosedCompletionDate')).toBe(true);

    const report = buildSourceHealthReport(INITIAL_RECORDS, { referenceDate: REFERENCE_DATE });
    expect(report.counts.conflicting).toBeGreaterThan(0);
    expect(report.counts.stale).toBeGreaterThan(0);
    expect(report.counts.unavailable).toBe(1);
  });

  it('deduplicates exact duplicates while preserving new document versions and migrating v0.9.0', () => {
    const exactDup = INITIAL_RECORDS.find((r) => r.id === 'doc-dda-notice-01');
    const newVersion = {
      ...exactDup,
      id: 'doc-dda-notice-01-v1-1',
      documentVersion: '1.1.0',
      summary: 'Updated isolation window extended by 1 hour for tank curing.',
      provenance: {
        ...exactDup.provenance,
        documentVersion: '1.1.0',
        publishedAt: '2026-07-02',
        retrievedAt: '2026-12-20T12:00:00Z',
        reviewedAt: '2026-12-21',
      },
    };
    const legacyRecord = {
      id: 'doc-legacy-ingest',
      entityType: 'document',
      schemaVersion: '0.9.0',
      authorityId: 'auth-dda',
      projectId: 'proj-dda-water-v1',
      locationId: 'loc-dda-r7',
      logicalSeriesId: 'series-legacy-ingest',
      documentKind: 'service_update',
      referenceNumber: 'DDA/SU/09',
      title: 'Legacy Service Update',
      summary: 'Migrated during ingestion.',
      documentVersion: '1.0.0',
      effectiveDate: '2026-11-10',
      isCurrent: true,
      sourceName: 'DDA Portal',
      sourceUrl: 'https://dda.gov.in/notices/su-09',
      publishedAt: '2026-11-10',
      retrievedAt: '2026-12-20T10:00:00Z',
      reviewedAt: '2026-12-21',
    };
    const badRecord = { ...exactDup, id: 'doc-bad', flatNumber: '12A' };

    const result = ingestRecordBatch([exactDup, newVersion, legacyRecord, badRecord], {
      existingRecords: INITIAL_RECORDS,
      role: 'editor',
      requirePermission: true,
      referenceDate: REFERENCE_DATE,
    });

    expect(result.summary.duplicates).toBe(1);
    expect(result.summary.accepted).toBe(2);
    expect(result.summary.migrated).toBe(1);
    expect(result.summary.versionUpdates).toBe(1);
    expect(result.summary.rejected).toBe(1);

    expect(() =>
      ingestRecordBatch([exactDup], { role: 'public_viewer', requirePermission: true })
    ).toThrow(/Access denied/);
  });

  it('creates redacted public submissions and enforces role-gated queue transitions', () => {
    const created = createCorrectionSubmission({
      submissionType: 'unverified_common_area_defect',
      housingBlock: 'Block C-14 (Common Facilities)',
      summary: 'Notice near Flat 305 says lift closed; Mr. Arun Verma phone 9876543210 reported dim light.',
      officialReferenceUrl: 'https://mhada.gov.in/en/notices/c14-lift-notice-2026-041',
    });

    expect(created.ok).toBe(true);
    expect(created.submission.dataLayer).toBe('public_submission');
    expect(created.submission.isOfficialFinding).toBe(false);
    expect(created.submission.summary).not.toContain('305');
    expect(created.submission.summary).not.toContain('Arun Verma');
    expect(created.submission.summary).not.toContain('9876543210');

    expect(() =>
      transitionCorrectionStatus(created.submission, 'under_review', { role: 'contributor' })
    ).toThrow(/Access denied/);

    const reviewed = transitionCorrectionStatus(created.submission, 'under_review', {
      role: 'reviewer',
    });
    expect(reviewed.queueStatus).toBe('under_review');

    const verified = transitionCorrectionStatus(reviewed, 'verified_for_draft', {
      role: 'reviewer',
    });
    expect(verified.queueStatus).toBe('verified_for_draft');
    expect(verified.isOfficialFinding).toBe(false);

    expect(() =>
      transitionCorrectionStatus(verified, 'published_overlay', { role: 'reviewer' })
    ).toThrow(/Access denied/);

    const published = transitionCorrectionStatus(verified, 'published_overlay', {
      role: 'editor',
    });
    expect(published.queueStatus).toBe('published_overlay');
    expect(published.dataLayer).toBe('public_submission');
    expect(published.isOfficialFinding).toBe(false);
    expect(published.auditTrail).toHaveLength(4);
  });
});
