import { describe, expect, it } from 'vitest';
import { createInitialEthicsDataset } from './dataset.js';
import {
  adaptUniversityNoticeExtract,
  assessRecordHealth,
  createPublicSubmission,
  diffRecordVersions,
  ingestEthicsBatch,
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
  PROCESS_STATES,
  RECOGNITION_STATUSES,
  createProvenance,
  sealRecord,
} from './schemas.js';

describe('publicUniversityEthicsDirectory ingestion, linkage & source health (#5612)', () => {
  it('validates record linkage and rejects broken foreign keys or cross-state campus mismatches', () => {
    const dataset = createInitialEthicsDataset();

    const brokenStatus = sealRecord({
      id: 'status-broken-link',
      logicalSeriesId: 'series-broken-link',
      entityType: ENTITY_TYPES.STATUS,
      committeeId: 'comm-nonexistent',
      authorityId: 'auth-sppu',
      locationId: 'loc-sppu-main',
      effectivePeriodId: 'ep-nonexistent',
      processState: PROCESS_STATES.ACCEPTING_SUBMISSIONS,
      recognitionStatus: RECOGNITION_STATUSES.ACTIVE_REGISTERED,
      supportingDocumentIds: ['doc-missing-id'],
      provenance: createProvenance({
        sourceName: 'SPPU Portal',
        sourceUrl: 'https://www.unipune.ac.in/',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-21T09:00:00Z',
        lastVerifiedDate: '2026-12-21',
        documentVersion: '1.0.0',
      }),
    });

    const brokenLinkage = validateRecordLinkage(brokenStatus, dataset);
    expect(brokenLinkage.valid).toBe(false);
    expect(brokenLinkage.errors.join(' ')).toContain('committeeId');
    expect(brokenLinkage.errors.join(' ')).toContain('effectivePeriodId');
    expect(brokenLinkage.errors.join(' ')).toContain('supportingDocumentId');

    const crossCampusStatus = sealRecord({
      id: 'status-cross-campus',
      logicalSeriesId: 'series-cross-campus',
      entityType: ENTITY_TYPES.STATUS,
      committeeId: 'comm-sppu-iec',
      authorityId: 'auth-du',
      locationId: 'loc-sppu-main',
      effectivePeriodId: 'ep-ay-2026-27',
      processState: PROCESS_STATES.ACCEPTING_SUBMISSIONS,
      recognitionStatus: RECOGNITION_STATUSES.ACTIVE_REGISTERED,
      supportingDocumentIds: [],
      provenance: createProvenance({
        sourceName: 'DU Portal',
        sourceUrl: 'https://www.du.ac.in/',
        publishedAt: '2026-12-20',
        retrievedAt: '2026-12-21T09:00:00Z',
        lastVerifiedDate: '2026-12-21',
        documentVersion: '1.0.0',
      }),
    });
    const crossBoundary = validateRecordLinkage(crossCampusStatus, dataset);
    expect(crossBoundary.valid).toBe(false);
    expect(crossBoundary.errors.join(' ')).toContain('State mismatch');
  });

  it('normalizes portal dates without guessing invalid calendar dates and handles 60/90-day staleness thresholds', () => {
    expect(normalizePortalDate('20/12/2026')).toBe('2026-12-20');
    expect(normalizePortalDate('30/02/2026')).toBe('');
    expect(normalizePortalDate('not-a-date')).toBe('');

    const mkStatus = (lastVerifiedDate) => ({
      id: 'st-age',
      provenance: createProvenance({
        sourceName: 'University Portal',
        sourceUrl: 'https://www.du.ac.in/',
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
    ).toBe(HEALTH_STATES.REVIEW_DUE_SOON); // clock skew
  });

  it('deduplicates, rejects collisions/regressions/participant-leaks, and archives higher semver upgrades', () => {
    const dataset = createInitialEthicsDataset();

    expect(() =>
      ingestEthicsBatch(dataset, [], { role: ROLES.REVIEWER }),
    ).toThrow(/Permission denied/);

    const duplicate = adaptUniversityNoticeExtract({
      recordKind: ENTITY_TYPES.STATUS,
      id: 'status-sppu-iec-v1',
      logicalSeriesId: 'series-status-sppu-iec',
      committee_id: 'comm-sppu-iec',
      location_id: 'loc-sppu-main',
      authority_id: 'auth-sppu',
      effective_period_id: 'ep-ay-2026-27',
      process_state: PROCESS_STATES.ACCEPTING_SUBMISSIONS,
      recognition_status: RECOGNITION_STATUSES.ACTIVE_REGISTERED,
      state_summary:
        'Active DHR-NECRBHR registered committee accepting study packets under revised SOP v1.1.0.',
      next_meeting_date: '2027-01-22',
      supporting_document_ids: ['doc-sppu-iec-sop-v11', 'doc-sppu-iec-meeting-q1'],
      effective_from: '2026-10-15',
      effective_to: '2027-06-30',
      source_name: 'SPPU Institutional Ethics Committee Portal',
      portal_url: 'https://www.unipune.ac.in/university_files/ethics_committee.htm',
      ref_no: 'SPPU/IEC/MTG/2027-01',
      published_date: '2026-12-15',
      retrieved_at: '2026-12-20T09:20:00Z',
      last_verified_date: '2026-12-20',
      doc_version: '1.0.0',
    }).record;

    const collision = adaptUniversityNoticeExtract({
      ...duplicate,
      recordKind: ENTITY_TYPES.STATUS,
      state_summary: 'Mutated payload at same v1.0.0 semver.',
      process_state: PROCESS_STATES.RECONSTITUTION_OR_PAUSED,
      portal_url: duplicate.provenance.sourceUrl,
      source_name: duplicate.provenance.sourceName,
      ref_no: duplicate.provenance.referenceNumber,
      published_date: duplicate.provenance.publishedAt,
      retrieved_at: duplicate.provenance.retrievedAt,
      last_verified_date: duplicate.provenance.lastVerifiedDate,
      doc_version: '1.0.0',
    }).record;

    const regression = adaptUniversityNoticeExtract({
      recordKind: ENTITY_TYPES.STATUS,
      id: 'status-bhu-regressed',
      logicalSeriesId: 'series-status-bhu-ibsc',
      committee_id: 'comm-bhu-ibsc',
      location_id: 'loc-bhu-main',
      authority_id: 'auth-bhu',
      effective_period_id: 'ep-ay-2026-27',
      process_state: PROCESS_STATES.RECONSTITUTION_OR_PAUSED,
      recognition_status: RECOGNITION_STATUSES.RENEWAL_PENDING,
      supporting_document_id: 'doc-bhu-ibsc-sop',
      source_name: 'BHU Portal',
      portal_url: 'https://www.bhu.ac.in/Site/UnitHome/1_2_16_Main-Site-Research',
      published_date: '2026-12-01',
      retrieved_at: '2026-12-25T09:00:00Z',
      last_verified_date: '2026-12-25',
      doc_version: '1.0.0',
    }).record;

    const naturalDocCollision = adaptUniversityNoticeExtract({
      recordKind: ENTITY_TYPES.DOCUMENT,
      id: 'doc-sppu-nat-dup',
      logicalSeriesId: 'series-different-id',
      document_type: DOCUMENT_TYPES.MEETING_NOTICE,
      title: 'Duplicate Ref Number Under Different Series',
      ref_no: 'SPPU/IEC/MTG/2027-01',
      authority_id: 'auth-sppu',
      location_id: 'loc-sppu-main',
      committee_id: 'comm-sppu-iec',
      effective_period_id: 'ep-q1-2027',
      source_name: 'SPPU Portal',
      portal_url: 'https://www.unipune.ac.in/university_files/ethics_committee.htm',
      published_date: '2026-12-16',
      retrieved_at: '2026-12-21T09:00:00Z',
      last_verified_date: '2026-12-21',
      doc_version: '1.0.0',
    }).record;

    const validUpgrade = adaptUniversityNoticeExtract({
      recordKind: ENTITY_TYPES.STATUS,
      id: 'status-ou-iaec-v11',
      logicalSeriesId: 'series-status-ou-iaec',
      committee_id: 'comm-ou-iaec',
      location_id: 'loc-ou-tarnaka',
      authority_id: 'auth-ou',
      effective_period_id: 'ep-ay-2026-27',
      process_state: PROCESS_STATES.SCHEDULED_REVIEW_CYCLE,
      recognition_status: RECOGNITION_STATUSES.ACTIVE_REGISTERED,
      state_summary: 'OU IAEC re-verified for winter cycle.',
      supporting_document_id: 'doc-ou-iaec-sop',
      effective_from: '2026-12-22',
      source_name: 'Osmania University Research Portal',
      portal_url: 'https://www.osmania.ac.in/academics.php',
      published_date: '2026-12-22',
      retrieved_at: '2026-12-29T08:00:00Z',
      last_verified_date: '2026-12-29',
      doc_version: '1.1.0',
    }).record;

    const result = ingestEthicsBatch(
      dataset,
      [duplicate, collision, regression, naturalDocCollision, validUpgrade],
      { role: ROLES.EDITOR, referenceDate: '2026-12-29' },
    );

    expect(result.duplicatesSkipped).toHaveLength(1);
    expect(result.duplicatesSkipped[0].reason).toBe('duplicate_identical_hash');
    expect(result.rejected).toHaveLength(3);
    expect(result.superseded).toHaveLength(1);

    const upgraded = result.dataset.statuses.find((s) => s.id === 'status-ou-iaec-v11');
    expect(upgraded.archivedHistory).toHaveLength(1);
    expect(upgraded.archivedHistory[0].provenance.retrievalStatus).toBe('archived');
    expect(upgraded.archivedHistory[0].effectiveTo).toBe('2026-12-21');
    expect(upgraded.provenance.previousContentHash).toBeTruthy();

    const diffs = diffRecordVersions(upgraded.archivedHistory[0], upgraded);
    expect(diffs.some((d) => d.field === 'processState')).toBe(true);
    expect(diffs.some((d) => d.field === 'provenance.documentVersion')).toBe(true);
  });

  it('detects stale, unavailable, missing-provenance & conflicting states and enforces moderation RBAC', () => {
    const dataset = createInitialEthicsDataset();
    const health = runSourceHealthChecks(dataset, { referenceDate: '2026-12-29' });

    expect(health.counts[HEALTH_STATES.STALE]).toBeGreaterThan(0);
    expect(health.counts[HEALTH_STATES.UNAVAILABLE]).toBeGreaterThan(0);
    expect(health.counts[HEALTH_STATES.MISSING_PROVENANCE]).toBeGreaterThan(0);
    expect(health.conflicts).toHaveLength(1);
    expect(health.conflicts[0].committeeId).toBe('comm-pu-iec');

    const held = createPublicSubmission({
      committeeId: 'comm-sppu-iec',
      locationId: 'loc-sppu-main',
      summary: 'Participant: Asha Kulkarni MRN-1122 reported broken PDF link; phone 9876543210.',
      submittedAt: '2026-12-29',
    });
    expect(held.status).toBe('held_sensitive');
    expect(held.verifiedOfficial).toBe(false);
    expect(held.summary).not.toContain('Asha Kulkarni');
    expect(held.summary).not.toContain('MRN-1122');
    expect(held.summary).not.toContain('9876543210');

    const queue = [{ id: 'rev-1', status: 'queued' }];
    expect(() =>
      transitionEditorialReviewItem({
        reviewItems: queue,
        itemId: 'rev-1',
        nextStatus: 'under_review',
        role: ROLES.PUBLIC_VIEWER,
      }),
    ).toThrow(/Permission denied/);

    const triaged = transitionEditorialReviewItem({
      reviewItems: queue,
      itemId: 'rev-1',
      nextStatus: 'under_review',
      role: ROLES.REVIEWER,
      reviewerNote: 'Checking note mentioning Participant: Kabir Rao.',
      timestamp: '2026-12-29T10:00:00Z',
    });
    expect(triaged.reviewItems[0].status).toBe('under_review');
    expect(triaged.auditTrail[0].note).not.toContain('Kabir Rao');
  });
});
