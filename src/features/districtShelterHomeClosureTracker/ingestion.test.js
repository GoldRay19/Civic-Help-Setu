import { describe, expect, it } from 'vitest';
import {
  createInitialShelterClosureDataset,
  createSampleIngestionBatch,
} from './dataset.js';
import {
  adaptInspectionPortalExtract,
  assessRecordHealth,
  createPublicSubmission,
  diffRecordVersions,
  ingestShelterClosureBatch,
  normalizePortalDate,
  runSourceHealthChecks,
  transitionEditorialReviewItem,
  validateRecordLinkage,
} from './ingestion.js';
import { ROLES } from './privacy.js';
import {
  DOCUMENT_TYPES,
  ENTITY_TYPES,
  HEALTH_STATES,
  SCHEMA_VERSION,
  TRACKING_STATES,
  createProvenance,
  sealRecord,
} from './schemas.js';

describe('districtShelterHomeClosureTracker ingestion, linkage & source health (#5614)', () => {
  it('validates record linkage, document-type closure separation, chronology, and district boundaries', () => {
    const dataset = createInitialShelterClosureDataset();

    // 1. Broken foreign keys
    const brokenStatus = sealRecord({
      id: 'status-broken-link',
      logicalSeriesId: 'series-broken-link',
      entityType: ENTITY_TYPES.STATUS,
      recommendationId: 'rec-nonexistent',
      authorityId: 'auth-mh-pune-wcd',
      locationId: 'loc-mh-pun-shelter',
      effectivePeriodId: 'ep-nonexistent',
      trackingState: TRACKING_STATES.RECOMMENDATION_PUBLISHED,
      verifiedClosureRecorded: false,
      recommendationDocumentId: 'doc-missing-id',
      supportingDocumentIds: ['doc-missing-supporting'],
      provenance: createProvenance({
        sourceName: 'Pune Portal',
        sourceUrl: 'https://pune.gov.in/',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-21T09:00:00Z',
        lastVerifiedDate: '2026-12-21',
        documentVersion: '1.0.0',
      }),
    });
    const brokenLinkage = validateRecordLinkage(brokenStatus, dataset);
    expect(brokenLinkage.valid).toBe(false);
    expect(brokenLinkage.errors.join(' ')).toContain('recommendationId');
    expect(brokenLinkage.errors.join(' ')).toContain('effectivePeriodId');
    expect(brokenLinkage.errors.join(' ')).toContain('recommendationDocumentId');
    expect(brokenLinkage.errors.join(' ')).toContain('supportingDocumentId');

    // 2. Attempting to pass an authority_action_response as followUpInspectionDocumentId
    const atrMasqueradingAsFollowUp = sealRecord({
      id: 'status-atr-masquerade',
      logicalSeriesId: 'series-atr-masquerade',
      entityType: ENTITY_TYPES.STATUS,
      recommendationId: 'rec-mh-pun-water-washroom',
      authorityId: 'auth-mh-pune-wcd',
      locationId: 'loc-mh-pun-shelter',
      effectivePeriodId: 'ep-fy-2026-27',
      trackingState: TRACKING_STATES.VERIFIED_CLOSURE,
      verifiedClosureRecorded: true,
      recommendationDocumentId: 'doc-mh-pun-insp-init',
      authorityResponseDocumentId: 'doc-mh-pun-atr',
      authorityActionDate: '2026-12-02',
      followUpInspectionDocumentId: 'doc-mh-pun-atr',
      followUpInspectionDate: '2026-12-03',
      supportingDocumentIds: ['doc-mh-pun-insp-init', 'doc-mh-pun-atr'],
      provenance: createProvenance({
        sourceName: 'Pune Portal',
        sourceUrl: 'https://pune.gov.in/',
        publishedAt: '2026-12-04',
        retrievedAt: '2026-12-05T09:00:00Z',
        lastVerifiedDate: '2026-12-05',
        documentVersion: '1.0.0',
      }),
    });
    const separationCheck = validateRecordLinkage(atrMasqueradingAsFollowUp, dataset);
    expect(separationCheck.valid).toBe(false);
    expect(separationCheck.errors.join(' ')).toContain('Closure separation error');

    // 3. Action date preceding recommendation issuedDate
    const preIssuedAction = sealRecord({
      id: 'status-pre-issued',
      logicalSeriesId: 'series-pre-issued',
      entityType: ENTITY_TYPES.STATUS,
      recommendationId: 'rec-mh-pun-water-washroom', // issued 2026-10-28
      authorityId: 'auth-mh-pune-wcd',
      locationId: 'loc-mh-pun-shelter',
      effectivePeriodId: 'ep-fy-2026-27',
      trackingState: TRACKING_STATES.AUTHORITY_RESPONSE_RECORDED,
      verifiedClosureRecorded: false,
      recommendationDocumentId: 'doc-mh-pun-insp-init',
      authorityResponseDocumentId: 'doc-mh-pun-atr',
      authorityActionDate: '2026-10-01',
      supportingDocumentIds: ['doc-mh-pun-insp-init', 'doc-mh-pun-atr'],
      provenance: createProvenance({
        sourceName: 'Pune Portal',
        sourceUrl: 'https://pune.gov.in/',
        publishedAt: '2026-12-04',
        retrievedAt: '2026-12-05T09:00:00Z',
        lastVerifiedDate: '2026-12-05',
        documentVersion: '1.0.0',
      }),
    });
    const chronoCheck = validateRecordLinkage(preIssuedAction, dataset);
    expect(chronoCheck.valid).toBe(false);
    expect(chronoCheck.errors.join(' ')).toContain('Chronology error');

    // 4. Cross-state/district boundary mismatch
    const crossDistrict = sealRecord({
      id: 'status-cross-district',
      logicalSeriesId: 'series-cross-district',
      entityType: ENTITY_TYPES.STATUS,
      recommendationId: 'rec-mh-pun-water-washroom',
      authorityId: 'auth-tn-chennai-sd',
      locationId: 'loc-mh-pun-shelter',
      effectivePeriodId: 'ep-fy-2026-27',
      trackingState: TRACKING_STATES.RECOMMENDATION_PUBLISHED,
      verifiedClosureRecorded: false,
      recommendationDocumentId: 'doc-mh-pun-insp-init',
      supportingDocumentIds: ['doc-mh-pun-insp-init'],
      provenance: createProvenance({
        sourceName: 'Chennai Portal',
        sourceUrl: 'https://chennai.nic.in/',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-21T09:00:00Z',
        lastVerifiedDate: '2026-12-21',
        documentVersion: '1.0.0',
      }),
    });
    const crossCheck = validateRecordLinkage(crossDistrict, dataset);
    expect(crossCheck.valid).toBe(false);
    expect(crossCheck.errors.join(' ')).toContain('State mismatch');
  });

  it('normalizes portal dates without guessing invalid calendar dates and handles 60/90-day staleness', () => {
    expect(normalizePortalDate('20/12/2026')).toBe('2026-12-20');
    expect(normalizePortalDate('30/02/2026')).toBe('');
    expect(normalizePortalDate('invalid-date')).toBe('');

    const mkStatus = (lastVerifiedDate) => ({
      id: 'st-age',
      provenance: createProvenance({
        sourceName: 'District Portal',
        sourceUrl: 'https://pune.gov.in/',
        publishedAt: '2026-01-01',
        retrievedAt: '2026-12-29T00:00:00Z',
        lastVerifiedDate,
        documentVersion: '1.0.0',
        retrievalStatus: 'verified',
      }),
    });

    expect(
      assessRecordHealth(mkStatus('2026-10-30'), { referenceDate: '2026-12-29' }).healthState,
    ).toBe(HEALTH_STATES.HEALTHY); // 60 days
    expect(
      assessRecordHealth(mkStatus('2026-10-29'), { referenceDate: '2026-12-29' }).healthState,
    ).toBe(HEALTH_STATES.REVIEW_DUE_SOON); // 61 days
    expect(
      assessRecordHealth(mkStatus('2026-09-30'), { referenceDate: '2026-12-29' }).healthState,
    ).toBe(HEALTH_STATES.REVIEW_DUE_SOON); // 90 days
    expect(
      assessRecordHealth(mkStatus('2026-09-29'), { referenceDate: '2026-12-29' }).healthState,
    ).toBe(HEALTH_STATES.STALE); // 91 days
    expect(
      assessRecordHealth(mkStatus('2027-01-05'), { referenceDate: '2026-12-29' }).healthState,
    ).toBe(HEALTH_STATES.REVIEW_DUE_SOON); // negative clock skew
  });

  it('deduplicates, enforces RBAC on ingestion, archives higher semver upgrades, and rejects collisions/regressions', () => {
    const dataset = createInitialShelterClosureDataset();

    expect(() =>
      ingestShelterClosureBatch(dataset, [], { role: ROLES.REVIEWER }),
    ).toThrow(/Permission denied/);

    const batch = createSampleIngestionBatch('2026-12-29');
    const result = ingestShelterClosureBatch(dataset, batch, {
      role: ROLES.EDITOR,
      referenceDate: '2026-12-29',
    });

    expect(result.accepted).toHaveLength(1);
    expect(result.accepted[0].id).toBe('doc-mh-pun-followup-closure');
    expect(result.superseded).toHaveLength(1);
    expect(result.superseded[0].previousId).toBe('status-mh-pun-water-v10');
    expect(result.superseded[0].nextId).toBe('status-mh-pun-water-v11');
    expect(result.duplicatesSkipped).toHaveLength(1);
    expect(result.rejected).toHaveLength(2);

    const upgradedPune = result.dataset.statuses.find((s) => s.id === 'status-mh-pun-water-v11');
    expect(upgradedPune.archivedHistory).toHaveLength(1);
    expect(upgradedPune.archivedHistory[0].provenance.retrievalStatus).toBe('archived');
    expect(upgradedPune.archivedHistory[0].provenance.supersededBy).toBe('status-mh-pun-water-v11');
    expect(upgradedPune.verifiedClosureRecorded).toBe(true);

    const diffs = diffRecordVersions(upgradedPune.archivedHistory[0], upgradedPune);
    expect(diffs.some((d) => d.field === 'trackingState')).toBe(true);
    expect(diffs.some((d) => d.field === 'verifiedClosureRecorded')).toBe(true);

    // Collision at same semver with altered payload + regression to lower semver
    const sameVersionAltered = sealRecord({
      ...upgradedPune,
      id: 'status-mh-pun-collision',
      statusSummary: 'Altered summary at same v1.1.0.',
    });
    const regressionVersion = sealRecord({
      ...upgradedPune,
      id: 'status-mh-pun-regression',
      provenance: {
        ...upgradedPune.provenance,
        documentVersion: '1.0.0',
      },
    });
    const collisionRes = ingestShelterClosureBatch(
      result.dataset,
      [sameVersionAltered, regressionVersion],
      { role: ROLES.MAINTAINER },
    );
    expect(collisionRes.rejected).toHaveLength(2);
    expect(collisionRes.rejected[0].reason).toContain('immutable_version_collision');
    expect(collisionRes.rejected[1].reason).toContain('version_regression');
  });

  it('detects side-by-side conflicts, redacts resident PII in public submissions, and audits moderation', () => {
    const dataset = createInitialShelterClosureDataset();
    const health = runSourceHealthChecks(dataset, { referenceDate: '2026-12-29' });

    expect(health.conflicts).toHaveLength(1);
    expect(health.conflicts[0].recommendationId).toBe('rec-up-lko-roof-earthing');
    expect(health.conflicts[0].claims).toHaveLength(2);
    expect(health.counts[HEALTH_STATES.STALE]).toBeGreaterThanOrEqual(1);
    expect(health.counts[HEALTH_STATES.UNAVAILABLE]).toBeGreaterThanOrEqual(1);
    expect(health.counts[HEALTH_STATES.MISSING_PROVENANCE]).toBeGreaterThanOrEqual(1);

    const sensitiveSub = createPublicSubmission({
      recommendationId: 'rec-tn-chn-backup-power',
      summary: 'Resident: Kavita Rao INMATE-204 phone 9876543210 noticed inverter battery dead.',
      referenceUrl: 'https://chennai.nic.in/',
      submittedAt: '2026-12-22',
    });
    expect(sensitiveSub.verifiedOfficial).toBe(false);
    expect(sensitiveSub.status).toBe('held_sensitive');
    expect(sensitiveSub.hadSensitiveContent).toBe(true);
    expect(sensitiveSub.summary).not.toContain('Kavita Rao');
    expect(sensitiveSub.summary).not.toContain('204');
    expect(sensitiveSub.summary).not.toContain('9876543210');

    expect(() =>
      createPublicSubmission({
        recommendationId: 'rec-tn-chn-backup-power',
        summary: 'Please certify shelter safety for this building immediately.',
      }),
    ).toThrow(/cannot certify shelter facility safety/i);

    const extractedDoc = adaptInspectionPortalExtract({
      recordKind: ENTITY_TYPES.DOCUMENT,
      id: 'doc-extract-test',
      document_type: DOCUMENT_TYPES.FOLLOW_UP_INSPECTION_REPORT,
      title: 'Extract Follow-Up Report',
      ref_no: 'CHN/DSWO/FU/2026/100',
      authority_id: 'auth-tn-chennai-sd',
      location_id: 'loc-tn-chn-shelter',
      recommendation_id: 'rec-tn-chn-backup-power',
      effective_period_id: 'ep-fy-2026-27',
      follow_up_inspection_date: '24/12/2026',
      source_name: 'Chennai Portal',
      portal_url: 'https://chennai.nic.in/',
      published_date: '25/12/2026',
      retrieved_at: '2026-12-26T10:00:00Z',
    });
    expect(extractedDoc.record.schemaVersion).toBe(SCHEMA_VERSION);
    expect(extractedDoc.record.followUpInspectionDate).toBe('2026-12-24');

    const queue = [
      {
        id: 'rev-1',
        category: 'public_submission',
        recommendationId: 'rec-tn-chn-backup-power',
        targetRecordId: sensitiveSub.id,
        summary: sensitiveSub.summary,
        status: 'held_sensitive',
      },
    ];
    expect(() =>
      transitionEditorialReviewItem({
        reviewItems: queue,
        auditTrail: [],
        itemId: 'rev-1',
        nextStatus: 'under_review',
        role: ROLES.PUBLIC_VIEWER,
      }),
    ).toThrow(/Permission denied/);

    const step1 = transitionEditorialReviewItem({
      reviewItems: queue,
      auditTrail: [],
      itemId: 'rev-1',
      nextStatus: 'under_review',
      role: ROLES.REVIEWER,
      reviewerNote: 'Verified redaction complete; checking with Resident: Dummy Test.',
      timestamp: '2026-12-29T12:00:00Z',
    });
    expect(step1.reviewItems[0].status).toBe('under_review');
    expect(step1.auditTrail[0].note).not.toContain('Dummy Test');
  });
});
