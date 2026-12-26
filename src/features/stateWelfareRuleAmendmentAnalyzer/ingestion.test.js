import { describe, expect, it } from 'vitest';
import { createInitialAnalyzerDataset } from './dataset.js';
import {
  createCommunitySubmission,
  detectRuleConflicts,
  ingestRuleRecords,
  runIngestionAdapter,
  runSourceHealthChecks,
  transitionEditorialReview,
} from './ingestion.js';
import { HEALTH_STATES, RECORD_STATUS_CODES, REVIEW_STATUSES } from './schemas.js';
import { ROLES } from './privacy.js';

describe('stateWelfareRuleAmendmentAnalyzer ingestion & source health (#5600)', () => {
  it('detects stale (>180d), conflicting, and unavailable source records in health monitor', () => {
    const dataset = createInitialAnalyzerDataset();
    const health = runSourceHealthChecks(dataset);

    const tnDoc = health.checks.find((c) => c.documentId === 'doc-tn-go-v2');
    expect(tnDoc.healthState).toBe(HEALTH_STATES.STALE);
    expect(tnDoc.ageDays).toBeGreaterThan(180);

    const kaCirc = health.checks.find((c) => c.documentId === 'doc-ka-circ-2026');
    expect(kaCirc.healthState).toBe(HEALTH_STATES.CONFLICTING);

    const upAnnex = health.checks.find((c) => c.documentId === 'doc-up-annex-2026');
    expect(upAnnex.healthState).toBe(HEALTH_STATES.UNAVAILABLE);

    const conflicts = detectRuleConflicts(dataset);
    expect(conflicts.some((c) => c.amendmentId === 'amend-ka-gruha-2026')).toBe(true);
  });

  it('normalizes gazette & portal payloads, rejects PII/unofficial URLs, and deduplicates repeat imports', () => {
    const dataset = createInitialAnalyzerDataset();
    const gazetteBatch = [
      {
        id: 'doc-mh-corr-test',
        orderNumber: 'GR-SGY-2026/CORR-999',
        title: 'MH Grace Extension Notice',
        authorityId: 'auth-mh-sjsa',
        jurisdictionId: 'jur-mh-state',
        gazetteDate: '2026-12-20',
        portalUrl: 'https://sjsa.maharashtra.gov.in/orders',
        version: '2.1.0',
      },
      {
        id: 'doc-bad-pii',
        orderNumber: 'BAD-1',
        title: 'Bad',
        authorityId: 'auth-mh-sjsa',
        jurisdictionId: 'jur-mh-state',
        gazetteDate: '2026-12-20',
        portalUrl: 'https://example.org/bad',
        aadhaarNumber: '1234-1234-1234',
      },
    ];

    const first = ingestRuleRecords(dataset, gazetteBatch, {
      actorRole: ROLES.EDITOR,
      adapterType: 'gazette_notice',
    });
    expect(first.report.acceptedIds).toEqual(['doc-mh-corr-test']);
    expect(first.report.rejectedRecords).toHaveLength(1);

    // Repeat ingestion with different ID but same deduplication key / content must be skipped
    const duplicate = ingestRuleRecords(
      first.nextState,
      [{ ...gazetteBatch[0], id: 'doc-mh-corr-duplicate-id' }],
      { actorRole: ROLES.EDITOR, adapterType: 'gazette_notice' },
    );
    expect(duplicate.report.acceptedIds).toEqual([]);
    expect(duplicate.report.duplicates).toHaveLength(1);
  });

  it('preserves immutable version history when ingesting a superseding rule_version', () => {
    const dataset = createInitialAnalyzerDataset();
    const portalRule = {
      id: 'rv-mh-sjsa-v3',
      schemeId: 'scheme-mh-niradhar',
      seriesId: 'series-mh-sjsa-niradhar',
      versionNumber: 3,
      versionCode: 'v2.1.0 (2026 Extension)',
      documentId: 'doc-mh-go-v2',
      authorityId: 'auth-mh-sjsa',
      jurisdictionId: 'jur-mh-state',
      effectiveDate: '2026-12-21',
      publishedAt: '2026-12-20',
      supersedesVersionId: 'rv-mh-sjsa-v2',
      eligibilityCriteria: ['Annual family income <= Rs. 50,000'],
      requiredDocuments: ['Income Certificate'],
      sourceUrl: 'https://sjsa.maharashtra.gov.in/en/scheme-category/special-assistance',
    };

    const res = ingestRuleRecords(dataset, [portalRule], {
      actorRole: ROLES.EDITOR,
      adapterType: 'portal_rule',
    });

    expect(res.report.acceptedIds).toEqual(['rv-mh-sjsa-v3']);
    const priorV2 = res.nextState.ruleVersions.find((r) => r.id === 'rv-mh-sjsa-v2');
    expect(priorV2.statusCode).toBe(RECORD_STATUS_CODES.SUPERSEDED);
    expect(priorV2.supersededByVersionId).toBe('rv-mh-sjsa-v3');
    expect(priorV2.changeHistory.some((ch) => ch.action === 'superseded_by_ingestion')).toBe(true);
    // Original seed object remained unmutated
    expect(dataset.ruleVersions.find((r) => r.id === 'rv-mh-sjsa-v2').statusCode).toBe(
      RECORD_STATUS_CODES.ACTIVE,
    );
  });

  it('rejects community data injected into official ingestion adapter and redacts PII in community intake', () => {
    const adapterRes = runIngestionAdapter('normalized', [
      {
        id: 'comm-sneak',
        entityType: 'document',
        schemaVersion: '1.0.0',
        dataLayer: 'community',
      },
    ]);
    expect(adapterRes.validRecords).toHaveLength(0);
    expect(adapterRes.rejectedRecords).toHaveLength(1);

    const comm = createCommunitySubmission({
      targetAmendmentId: 'amend-mh-niradhar-2026',
      stateCode: 'MH',
      summary: 'Mr. Ramesh Kulkarni phone 9876543210 reported counter delay at Pune office.',
      citedOfficialUrl: 'https://sjsa.maharashtra.gov.in/',
    });
    expect(comm.ok).toBe(true);
    expect(comm.submission.verifiedOfficial).toBe(false);
    expect(comm.submission.dataLayer).toBe('community');
    expect(comm.submission.summary).not.toContain('9876543210');
    expect(comm.submission.summary).not.toContain('Ramesh Kulkarni');
    expect(comm.submission.status).toBe(REVIEW_STATUSES.UNDER_REVIEW);
  });

  it('enforces editorial review queue transitions with append-only audit trail', () => {
    const dataset = createInitialAnalyzerDataset();
    const staleReview = dataset.editorialReviews.find((r) => r.id === 'rev-tn-stale-1');

    const moved = transitionEditorialReview(staleReview, REVIEW_STATUSES.UNDER_REVIEW, {
      actorRole: ROLES.REVIEWER,
      note: 'Checking TN portal for 2026 extension order.',
    });
    expect(moved.status).toBe(REVIEW_STATUSES.UNDER_REVIEW);
    expect(moved.auditTrail).toHaveLength(staleReview.auditTrail.length + 1);

    expect(() =>
      transitionEditorialReview(staleReview, REVIEW_STATUSES.VERIFIED_UPDATE, {
        actorRole: ROLES.REVIEWER,
      }),
    ).toThrow(/Invalid editorial transition/);
  });
});
