import { describe, expect, it } from 'vitest';
import { createInitialLakeDataset, createSampleIngestionBatch } from './dataset.js';
import {
  adaptPortalExtractRow,
  assessRecordHealth,
  buildEditorialReviewQueue,
  ingestLakeBatch,
  normalizePortalDate,
  runSourceHealthChecks,
  createUserObservation,
  transitionEditorialReviewItem,
} from './ingestion.js';
import { ROLES } from './privacy.js';
import {
  CATALOG_REFERENCE_DATE,
  DATA_LAYERS,
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  HEALTH_STATES,
  REVIEW_CATEGORIES,
  REVIEW_STATUSES,
  SCHEMA_VERSION,
  createProvenance,
  normalizeEffectivePeriod,
} from './schemas.js';

describe('ingestion, source updates, deduplication & health states (#5626)', () => {
  it('normalizes DD/MM/YYYY and rejects invalid calendar dates without inventing values', () => {
    expect(normalizePortalDate('28/12/2026')).toBe('2026-12-28');
    expect(normalizePortalDate('30/02/2026')).toBe('');
    const adapted = adaptPortalExtractRow({
      entityType: ENTITY_TYPES.DOCUMENT,
      document_type: DOCUMENT_TYPES.WATER_QUALITY_REPORT,
      id: 'ext-1',
      title: 'Extract Row',
      portal_url: '',
      sample_date: '',
    });
    expect(adapted.record.provenance.sourceUrl).toBe('');
    expect(adapted.record.waterQuality.sampleDate).toBe('');
  });

  it('blocks public viewers from running ingestion batches', () => {
    const ds = createInitialLakeDataset();
    expect(() =>
      ingestLakeBatch(ds, createSampleIngestionBatch(), { role: ROLES.PUBLIC_VIEWER }),
    ).toThrow(/Permission denied/);
  });

  it('processes sample source updates: accepts new, supersedes & archives old, skips duplicate, rejects invalid', () => {
    const ds = createInitialLakeDataset();
    const { dataset, report } = ingestLakeBatch(ds, createSampleIngestionBatch(), {
      role: ROLES.EDITOR,
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(report.accepted).toBe(1);
    expect(report.superseded).toBe(1);
    expect(report.duplicatesSkipped).toBe(1);
    expect(report.rejected).toBe(2);

    const updatedAccess = dataset.documents.find((d) => d.id === 'doc-hal-access-v120');
    expect(updatedAccess).toBeDefined();
    expect(updatedAccess.provenance.supersedesRecordId).toBe('doc-hal-access-v110');
    expect(updatedAccess.archivedHistory).toHaveLength(2);
    const archivedV110 = updatedAccess.archivedHistory[1];
    expect(archivedV110.id).toBe('doc-hal-access-v110');
    expect(archivedV110.provenance.retrievalStatus).toBe('archived');
    expect(archivedV110.provenance.supersededBy).toBe('doc-hal-access-v120');
    expect(archivedV110.effectivePeriod.endDate).toBe('2026-12-27');
  });

  it('rejects immutable version collisions, version regressions, future timestamps, and jurisdiction mismatches', () => {
    const ds = createInitialLakeDataset();
    const collision = {
      ...ds.documents.find((d) => d.id === 'doc-hal-contract-v100'),
      summary: 'Tampered summary without version bump',
    };
    const regression = {
      ...ds.documents.find((d) => d.id === 'doc-hal-access-v110'),
      id: 'doc-hal-access-v105',
      provenance: {
        ...ds.documents.find((d) => d.id === 'doc-hal-access-v110').provenance,
        documentVersion: '1.0.5',
      },
    };
    const mismatch = {
      schemaVersion: SCHEMA_VERSION,
      entityType: ENTITY_TYPES.DOCUMENT,
      id: 'doc-cross-state',
      logicalSeriesId: 'series-cross-state',
      documentType: DOCUMENT_TYPES.RESTORATION_NOTICE,
      title: 'Cross-state mismatch',
      dataLayer: DATA_LAYERS.OFFICIAL,
      authorityId: 'auth-bbmp-lakes',
      programmeId: 'prog-pashan',
      jurisdictionId: 'jur-pune-west',
      effectivePeriod: normalizeEffectivePeriod({ startDate: '2026-12-10' }),
      provenance: createProvenance({
        sourceName: 'BBMP',
        sourceUrl: 'https://bbmp.gov.in/lakes/mismatch',
        referenceNumber: 'BBMP/MIS/01',
        publishedAt: '2026-12-10',
        retrievedAt: '2026-12-20T09:00:00Z',
        reviewDate: '2026-12-20',
        documentVersion: '1.0.0',
      }),
    };
    const futureClock = {
      ...mismatch,
      id: 'doc-future',
      logicalSeriesId: 'series-future',
      authorityId: 'auth-bbmp-lakes',
      programmeId: 'prog-halasuru',
      jurisdictionId: 'jur-blr-east',
      provenance: createProvenance({
        sourceName: 'BBMP',
        sourceUrl: 'https://bbmp.gov.in/lakes/future',
        referenceNumber: 'BBMP/FUT/01',
        publishedAt: '2026-12-10',
        retrievedAt: '2027-01-15T09:00:00Z',
        reviewDate: '2026-12-20',
        documentVersion: '1.0.0',
      }),
    };

    const { report } = ingestLakeBatch(ds, [collision, regression, mismatch, futureClock], {
      role: ROLES.EDITOR,
      referenceDate: CATALOG_REFERENCE_DATE,
    });
    expect(report.rejected).toBe(4);
    expect(report.details.some((d) => d.code === 'immutable_version_collision')).toBe(true);
    expect(report.details.some((d) => d.code === 'version_regression')).toBe(true);
    expect(
      report.details.some((d) => d.reasons.some((r) => r.includes('Jurisdiction mismatch'))),
    ).toBe(true);
    expect(
      report.details.some((d) => d.reasons.some((r) => r.includes('Future retrieval timestamp'))),
    ).toBe(true);
  });

  it('classifies health states in priority order including expired active notices', () => {
    const ds = createInitialLakeDataset();
    const health = runSourceHealthChecks(ds, CATALOG_REFERENCE_DATE);
    expect(health.counts[HEALTH_STATES.CONFLICTING]).toBeGreaterThanOrEqual(2);
    expect(health.counts[HEALTH_STATES.STALE]).toBeGreaterThanOrEqual(2);
    expect(health.counts[HEALTH_STATES.UNAVAILABLE]).toBeGreaterThanOrEqual(2);
    expect(health.counts[HEALTH_STATES.MISSING_PROVENANCE]).toBeGreaterThanOrEqual(2);

    const expiredNotice = {
      entityType: ENTITY_TYPES.DOCUMENT,
      documentType: DOCUMENT_TYPES.PUBLIC_ACCESS_NOTICE,
      effectivePeriod: { startDate: '2026-06-01', endDate: '2026-11-30' },
      provenance: {
        sourceUrl: 'https://bbmp.gov.in/lakes/expired',
        reviewDate: '2026-12-20',
        documentVersion: '1.0.0',
        retrievalStatus: 'verified',
      },
    };
    const res = assessRecordHealth(expiredNotice, { referenceDate: CATALOG_REFERENCE_DATE });
    expect(res.state).toBe(HEALTH_STATES.STALE);
  });

  it('segregates user observations, flags sensitive/legal items, and guards editorial transitions', () => {
    const obsSensitive = createUserObservation({
      programmeId: 'prog-halasuru',
      summary: 'Resident: Meera Nair phone 9876543210 noted missing sign board.',
      referenceUrl: 'https://unofficial.example.com/post',
    });
    expect(obsSensitive.dataLayer).toBe(DATA_LAYERS.USER_OBSERVATION);
    expect(obsSensitive.verifiedOfficial).toBe(false);
    expect(obsSensitive.sensitiveRedacted).toBe(true);
    expect(obsSensitive.reviewStatus).toBe(REVIEW_STATUSES.HELD_SENSITIVE);
    expect(obsSensitive.referenceUrl).toBe('');
    expect(obsSensitive.rejectedNonOfficialUrl).toBe(true);

    const obsLegal = createUserObservation(
      {
        programmeId: 'prog-pashan',
        summary: 'Posted board mentions court stay order on west buffer path.',
      },
      [obsSensitive],
    );
    expect(obsLegal.flaggedLegalAmbiguity).toBe(true);
    expect(obsLegal.reviewCategory).toBe(REVIEW_CATEGORIES.LEGAL_AMBIGUITY);
    expect(obsLegal.reviewStatus).toBe(REVIEW_STATUSES.LEGAL_REVIEW_REQUIRED);

    const queue = buildEditorialReviewQueue(
      createInitialLakeDataset(),
      [obsSensitive, obsLegal],
      CATALOG_REFERENCE_DATE,
    );
    const legalItem = queue.find((item) => item.recordId === obsLegal.id);
    expect(legalItem).toBeDefined();
    expect(() =>
      transitionEditorialReviewItem(legalItem, REVIEW_STATUSES.UNDER_REVIEW, {
        role: ROLES.PUBLIC_VIEWER,
      }),
    ).toThrow(/Permission denied/);

    const moved = transitionEditorialReviewItem(legalItem, REVIEW_STATUSES.UNDER_REVIEW, {
      role: ROLES.REVIEWER,
      note: 'Escalated with reporter phone 9876543210',
    });
    expect(moved.item.reviewStatus).toBe(REVIEW_STATUSES.UNDER_REVIEW);
    expect(moved.auditEntry.noteRedacted).toBe(true);
    expect(moved.auditEntry.notePreview).not.toContain('9876543210');
  });
});
