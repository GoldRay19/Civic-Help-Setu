import { describe, expect, it } from 'vitest';
import { SAMPLE_PORTAL_EXTRACT_BATCH, createInitialBuildingPlanDataset } from './dataset.js';
import {
  adaptMunicipalPortalExtract,
  createPublicSubmission,
  ingestPlanBatch,
  normalizePortalDate,
  runSourceHealthChecks,
  transitionEditorialReviewItem,
  validateIngestedRecord,
} from './ingestion.js';
import { ROLES } from './privacy.js';
import { HEALTH_STATES } from './schemas.js';

describe('ingestion: validation, linkage, deduplication, archival & health checks (#5611)', () => {
  it('validates record linkage, date validity, chronological order, and publication restrictions', () => {
    const dataset = createInitialBuildingPlanDataset();

    expect(normalizePortalDate('20/12/2026')).toBe('2026-12-20');
    expect(normalizePortalDate('31/02/2026')).toBe('');

    const badLink = adaptMunicipalPortalExtract({
      id: 'doc-bad-link',
      planCaseId: 'case-pmc-0184',
      authorityId: 'auth-unknown',
      locationId: 'loc-pmc-kothrud',
      title: 'Unlinked Authority Plan',
      approvalNumber: 'UNK/2026/01',
      sourceName: 'Unknown',
      sourceUrl: 'https://pmc.gov.in/',
      publishedAt: '2026-11-01',
      retrievedAt: '2026-12-01T10:00:00Z',
      lastVerifiedDate: '2026-12-01',
      documentVersion: '1.0.0',
    });
    expect(validateIngestedRecord(badLink, dataset).valid).toBe(false);

    const crossJurisdiction = adaptMunicipalPortalExtract({
      id: 'doc-cross-jur',
      planCaseId: 'case-pmc-0184',
      authorityId: 'auth-bbmp',
      locationId: 'loc-pmc-kothrud',
      title: 'Cross Jurisdiction Mismatch',
      approvalNumber: 'BBMP/PMC/01',
      sourceName: 'BBMP',
      sourceUrl: 'https://bbmp.gov.in/',
      publishedAt: '2026-11-01',
      retrievedAt: '2026-12-01T10:00:00Z',
      lastVerifiedDate: '2026-12-01',
      documentVersion: '1.0.0',
    });
    const crossRes = validateIngestedRecord(crossJurisdiction, dataset);
    expect(crossRes.valid).toBe(false);
    expect(crossRes.errors.join(' ')).toContain('State mismatch');

    const badDateOrder = adaptMunicipalPortalExtract({
      id: 'doc-bad-order',
      planCaseId: 'case-pmc-0184',
      authorityId: 'auth-pmc',
      locationId: 'loc-pmc-kothrud',
      title: 'Inverted Retrieval Timestamp',
      approvalNumber: 'PMC/BP/2026/BAD',
      sourceName: 'PMC',
      sourceUrl: 'https://pmc.gov.in/',
      publishedAt: '2026-12-15',
      retrievedAt: '2026-12-01T09:00:00Z',
      lastVerifiedDate: '2026-12-20',
      documentVersion: '1.0.0',
    });
    expect(validateIngestedRecord(badDateOrder, dataset).valid).toBe(false);

    const restrictedLeak = adaptMunicipalPortalExtract({
      id: 'doc-restr-leak',
      planCaseId: 'case-ghmc-0730',
      authorityId: 'auth-ghmc',
      locationId: 'loc-ghmc-serilingampally',
      publicationPermitted: false,
      rawDrawingBytes: 'leaked-bytes',
      title: 'Restricted Drawing',
      approvalNumber: 'GHMC/2026/R',
      sourceName: 'GHMC',
      sourceUrl: 'https://www.ghmc.gov.in/',
      publishedAt: '2026-11-01',
      retrievedAt: '2026-12-01T09:00:00Z',
      lastVerifiedDate: '2026-12-01',
      documentVersion: '1.0.0',
    });
    expect(validateIngestedRecord(restrictedLeak, dataset).valid).toBe(false);
  });

  it('enforces RBAC on batch ingestion, deduplicates identical SHA-256 records, quarantines collisions, and archives bumps', () => {
    const dataset = createInitialBuildingPlanDataset();

    expect(() =>
      ingestPlanBatch(dataset, SAMPLE_PORTAL_EXTRACT_BATCH, {
        actorRole: ROLES.REVIEWER,
        sourceAdapter: 'portal_extract',
      }),
    ).toThrow(/Permission denied/);

    const { dataset: afterBatch, report } = ingestPlanBatch(
      dataset,
      SAMPLE_PORTAL_EXTRACT_BATCH,
      { actorRole: ROLES.EDITOR, sourceAdapter: 'portal_extract' },
    );

    expect(report.skippedDuplicates).toHaveLength(1);
    expect(report.archivedUpdates).toHaveLength(1);
    const updatedDoc = afterBatch.documents.find((d) => d.id === 'doc-amc-0219-r0');
    expect(updatedDoc.provenance.documentVersion).toBe('1.1.0');
    expect(updatedDoc.archivedHistory).toHaveLength(1);
    expect(updatedDoc.provenance.previousChecksum).toMatch(/^[a-f0-9]{64}$/);

    // Immutable version collision on v1.1.0 with altered content -> quarantined
    const alteredSameVer = {
      ...SAMPLE_PORTAL_EXTRACT_BATCH[1],
      sanctionedScaleSummary: 'Altered Floors Summary Without Version Bump',
    };
    const collisionRes = ingestPlanBatch(afterBatch, [alteredSameVer], {
      actorRole: ROLES.EDITOR,
      sourceAdapter: 'portal_extract',
    });
    expect(collisionRes.report.quarantinedCollisions).toHaveLength(1);
    expect(collisionRes.report.reviewQueueAdditions[0].status).toBe('conflict_unresolved');

    // Version regression -> rejected
    const regressionRes = ingestPlanBatch(
      afterBatch,
      [{ ...SAMPLE_PORTAL_EXTRACT_BATCH[1], documentVersion: '1.0.0' }],
      { actorRole: ROLES.EDITOR, sourceAdapter: 'portal_extract' },
    );
    expect(regressionRes.report.rejectedRegressions).toHaveLength(1);
  });

  it('surfaces conflicting, unavailable, stale, and review_due_soon source health states', () => {
    const dataset = createInitialBuildingPlanDataset();
    const health = runSourceHealthChecks(dataset);

    expect(health.counts[HEALTH_STATES.HEALTHY]).toBeGreaterThan(0);
    expect(health.counts[HEALTH_STATES.CONFLICTING]).toBe(2);
    expect(health.counts[HEALTH_STATES.UNAVAILABLE]).toBe(1);
    expect(health.counts[HEALTH_STATES.STALE]).toBe(1);
    expect(health.counts[HEALTH_STATES.REVIEW_DUE_SOON]).toBe(2);
    expect(health.expiredPeriodIds).toContain('per-mcgm-expired');
  });

  it('places sensitive public submissions on hold and enforces redaction confirmation & transition RBAC', () => {
    const dataset = createInitialBuildingPlanDataset();
    const { submission, reviewItem } = createPublicSubmission(
      {
        planCaseId: 'case-pmc-0184',
        authorityId: 'auth-pmc',
        summary: 'Applicant: Shri Mohan Joshi phone 9876501234 board missing floor count',
        actorRole: ROLES.PUBLIC_VIEWER,
      },
      dataset,
    );

    expect(submission.hadSensitiveContent).toBe(true);
    expect(submission.status).toBe('held_sensitive');
    expect(submission.summary).not.toContain('Mohan Joshi');
    expect(submission.summary).not.toContain('9876501234');

    expect(() =>
      transitionEditorialReviewItem({
        reviewItem,
        toStatus: 'verified_for_update',
        actorRole: ROLES.REVIEWER,
        redactionConfirmed: false,
      }),
    ).toThrow(/redaction confirmation/);

    const verified = transitionEditorialReviewItem({
      reviewItem,
      toStatus: 'verified_for_update',
      actorRole: ROLES.REVIEWER,
      redactionConfirmed: true,
    });
    expect(verified.status).toBe('verified_for_update');

    expect(() =>
      transitionEditorialReviewItem({
        reviewItem: verified,
        toStatus: 'resolved_applied',
        actorRole: ROLES.REVIEWER,
      }),
    ).toThrow(/cannot transition/);

    const resolved = transitionEditorialReviewItem({
      reviewItem: verified,
      toStatus: 'resolved_applied',
      actorRole: ROLES.EDITOR,
    });
    expect(resolved.status).toBe('resolved_applied');
    expect(resolved.auditTrail.length).toBe(3);
  });
});
