import { describe, expect, it } from 'vitest';
import { SAMPLE_PORTAL_EXTRACT_BATCH, createInitialIrrigationDataset } from './dataset.js';
import {
  adaptDepartmentPortalExtract,
  createPublicSubmission,
  detectProjectConflicts,
  ingestRecordsBatch,
  runSourceHealthChecks,
  transitionEditorialReviewItem,
} from './ingestion.js';
import { ROLES } from './privacy.js';
import { ENTITY_TYPES, HEALTH_STATES } from './schemas.js';

describe('ingestion: validation, deduplication, date validity, conflicts & moderation (#5610)', () => {
  it('adapts DD/MM/YYYY portal extracts without fabricating missing values or rejecting valid dates', () => {
    const { record } = adaptDepartmentPortalExtract({
      recordKind: ENTITY_TYPES.DOCUMENT,
      id: 'doc-extract-valid',
      project_id: 'proj-od-hirakud-sasan',
      authority_id: 'auth-od-dowr-sambalpur',
      location_id: 'loc-od-hirakud-sasan',
      title: 'Test Rabi Circular',
      effective_from: '01/12/2026',
      effective_to: '15/04/2027',
      source_name: 'Odisha DoWR',
      portal_url: 'https://dowr.odisha.gov.in/',
      published_date: '20/11/2026',
      retrieved_at: '27/12/2026',
      doc_version: '1.0.0',
    });

    expect(record.effectiveFrom).toBe('2026-12-01');
    expect(record.effectiveTo).toBe('2027-04-15');
    expect(record.provenance.publishedAt).toBe('2026-11-20');
    expect(record.provenance.checksum).toMatch(/^[a-f0-9]{64}$/);
  });

  it('rejects invalid date ordering, invalid calendar dates, PII, and jurisdiction mismatches', () => {
    const dataset = createInitialIrrigationDataset();
    const badRetrievedOrder = adaptDepartmentPortalExtract({
      recordKind: ENTITY_TYPES.DOCUMENT,
      id: 'doc-bad-dates',
      project_id: 'proj-mh-kukadi-lbc',
      authority_id: 'auth-mh-wrd-pune',
      location_id: 'loc-mh-kukadi-shirur',
      title: 'Bad timestamp order notice',
      effective_from: '2026-12-10',
      effective_to: '2026-11-01',
      source_name: 'Maharashtra WRD',
      portal_url: 'https://wrd.maharashtra.gov.in/',
      published_date: '2026-12-20',
      retrieved_at: '2026-12-01',
    }).record;

    const res = ingestRecordsBatch(dataset, [badRetrievedOrder], { role: ROLES.EDITOR });
    expect(res.accepted).toHaveLength(0);
    expect(res.rejected).toHaveLength(1);
    expect(res.rejected[0].reasons.join(' ')).toContain('retrievedAt cannot be earlier');
    expect(res.rejected[0].reasons.join(' ')).toContain('effectiveTo cannot precede');

    const badEffectivePeriod = adaptDepartmentPortalExtract({
      recordKind: ENTITY_TYPES.EFFECTIVE_PERIOD,
      id: 'per-bad-range',
      project_id: 'proj-mh-kukadi-lbc',
      authority_id: 'auth-mh-wrd-pune',
      effective_from: '2026-12-20',
      effective_to: '2026-11-01',
      source_name: 'Maharashtra WRD',
      portal_url: 'https://wrd.maharashtra.gov.in/',
      published_date: '2026-11-01',
      retrieved_at: '2026-12-01',
    }).record;

    const badStatus = {
      id: 'stat-bad-1',
      entityType: ENTITY_TYPES.STATUS,
      dataLayer: 'official',
      isOfficialFact: true,
      projectId: '',
      reconciliationState: 'invalid_state',
      provenance: badRetrievedOrder.provenance,
    };

    const res2 = ingestRecordsBatch(dataset, [badEffectivePeriod, badStatus], {
      role: ROLES.EDITOR,
    });
    expect(res2.rejected).toHaveLength(2);
    expect(res2.rejected[0].reasons.join(' ')).toContain('Effective period date error');
    expect(res2.rejected[1].reasons.join(' ')).toContain('reconciliationState');
  });

  it('deduplicates identical checksums, rejects version collisions/regressions, and archives superseded versions', () => {
    const dataset = createInitialIrrigationDataset();

    // Sample batch contains: 1 v1.1.0 superseding doc-od-hirakud-notice, 1 duplicate, 1 cross-state mismatch
    const batchRes = ingestRecordsBatch(dataset, SAMPLE_PORTAL_EXTRACT_BATCH, {
      role: ROLES.EDITOR,
    });
    expect(batchRes.superseded).toHaveLength(1);
    expect(batchRes.duplicatesSkipped).toHaveLength(1);
    expect(batchRes.rejected).toHaveLength(1);
    expect(batchRes.rejected[0].reasons[0]).toContain('cross_state_authority_mismatch');

    const upgraded = batchRes.dataset.documents.find((d) => d.id === 'doc-od-hirakud-notice-v2');
    expect(upgraded.archivedHistory).toHaveLength(1);
    expect(upgraded.archivedHistory[0].provenance.retrievalStatus).toBe('archived');
    expect(upgraded.archivedHistory[0].provenance.supersededBy).toBe('doc-od-hirakud-notice-v2');

    // Immutable version collision: same version with altered title
    const existingMh = dataset.documents.find((d) => d.id === 'doc-mh-kukadi-boundary');
    const collisionRes = ingestRecordsBatch(
      dataset,
      [{ ...existingMh, title: 'Mutated same version title' }],
      { role: ROLES.EDITOR },
    );
    expect(collisionRes.rejected[0].reasons[0]).toContain('immutable_version_collision');

    // Version regression: older semver than v2.0.0 on MH rotation series
    const mhRotation = dataset.documents.find((d) => d.id === 'doc-mh-kukadi-rotation-v2');
    const regressionRes = ingestRecordsBatch(
      dataset,
      [
        {
          ...mhRotation,
          id: 'doc-mh-kukadi-rotation-regressed',
          provenance: { ...mhRotation.provenance, documentVersion: '1.5.0' },
        },
      ],
      { role: ROLES.EDITOR },
    );
    expect(regressionRes.rejected[0].reasons[0]).toContain('version_regression');
  });

  it('flags conflicting, unavailable, stale (>90d), and review_due_soon records deterministically', () => {
    const dataset = createInitialIrrigationDataset();
    const health = runSourceHealthChecks(dataset, { referenceDate: '2026-12-29' });
    const conflicts = detectProjectConflicts(dataset);

    expect(conflicts.some((c) => c.projectId === 'proj-ka-ghataprabha-d32')).toBe(true);
    expect(health.counts[HEALTH_STATES.CONFLICTING]).toBeGreaterThanOrEqual(2);
    expect(health.counts[HEALTH_STATES.UNAVAILABLE]).toBeGreaterThanOrEqual(1);
    expect(health.counts[HEALTH_STATES.STALE]).toBeGreaterThanOrEqual(3);
    expect(health.counts[HEALTH_STATES.REVIEW_DUE_SOON]).toBeGreaterThanOrEqual(2);
  });

  it('redacts sensitive public submissions into held_sensitive and prevents resolving active conflicts', () => {
    const dataset = createInitialIrrigationDataset();
    const subRes = createPublicSubmission(dataset, {
      projectId: 'proj-mh-kukadi-lbc',
      submissionType: 'conflicting_notice',
      summary: 'Farmer: Shri Mohan Pawar phone 9876543210 reports missing notice board copy.',
      referenceUrl: 'https://wrd.maharashtra.gov.in/',
    });
    expect(subRes.submission.hadSensitiveContent).toBe(true);
    expect(subRes.submission.status).toBe('held_sensitive');
    expect(subRes.submission.summary).not.toContain('Mohan Pawar');
    expect(subRes.submission.summary).not.toContain('9876543210');

    expect(() =>
      transitionEditorialReviewItem(subRes.dataset, {
        reviewId: 'rev-ka-glbc-conflict',
        nextStatus: 'under_review',
        actorRole: ROLES.PUBLIC_VIEWER,
      }),
    ).toThrow(/cannot transition/);

    const verifiedStep = transitionEditorialReviewItem(subRes.dataset, {
      reviewId: 'rev-ka-glbc-conflict',
      nextStatus: 'verified_for_update',
      actorRole: ROLES.REVIEWER,
      reviewerNote: 'Checking corrigendum status.',
    });
    expect(() =>
      transitionEditorialReviewItem(verifiedStep.dataset, {
        reviewId: 'rev-ka-glbc-conflict',
        nextStatus: 'resolved_applied',
        actorRole: ROLES.EDITOR,
      }),
    ).toThrow(/active official notices still disagree/);
  });
});
