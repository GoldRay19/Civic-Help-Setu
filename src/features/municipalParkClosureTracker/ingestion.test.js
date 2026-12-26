import { describe, expect, it } from 'vitest';
import {
  INITIAL_PARK_RECORDS,
  REFERENCE_CLOCK,
  SAMPLE_INGESTION_PRESETS,
} from './catalog.js';
import {
  compareMilestonesAndCompletions,
  createCitizenObservation,
  createOutdatedRecordReport,
  detectConflictingReopeningNotices,
  extractContractorChanges,
  ingestParkBatch,
  transitionOutdatedReportStatus,
  validateRecord,
} from './ingestion.js';

describe('municipalParkClosureTracker ingestion & accountability logic (#5511)', () => {
  it('validates all seeded official and citizen records cleanly', () => {
    for (const record of INITIAL_PARK_RECORDS) {
      const check = validateRecord(record);
      expect(check.valid, `${record.id}: ${check.errors.join('; ')}`).toBe(true);
    }
  });

  it('detects conflicting reopening notices side-by-side without guessing', () => {
    const notices = INITIAL_PARK_RECORDS.filter((r) => r.entityType === 'closure_notice');
    const conflicts = detectConflictingReopeningNotices(notices);

    expect(conflicts).toHaveLength(1);
    expect(conflicts[0].parkId).toBe('park-semmozhi-chennai');
    expect(conflicts[0].notices.map((n) => n.noticeRef)).toEqual([
      'GCC-PRK-2026-41A',
      'GCC-ENG-2026-41B',
    ]);
    expect(conflicts[0].notices.map((n) => n.expectedReopeningDate)).toEqual([
      '2026-12-20',
      '2027-01-18',
    ]);
  });

  it('tracks contractor changes and compares milestones vs completions without inferring breach', () => {
    const contracts = INITIAL_PARK_RECORDS.filter((r) => r.entityType === 'contract');
    const workOrders = INITIAL_PARK_RECORDS.filter((r) => r.entityType === 'work_order');
    const completions = INITIAL_PARK_RECORDS.filter((r) => r.entityType === 'completion_notice');

    const contractorChanges = extractContractorChanges(contracts);
    expect(contractorChanges).toHaveLength(1);
    expect(contractorChanges[0].parkId).toBe('park-kamala-nehru-pune');
    expect(contractorChanges[0].initialContractor).toBe('Deccan Civic Works Pvt. Ltd.');
    expect(contractorChanges[0].currentContractor).toBe('Sahyadri Urban Infra Co-op');

    const comparisons = compareMilestonesAndCompletions({
      contracts,
      workOrders,
      completionNotices: completions,
      referenceDate: '2026-12-26',
    });

    expect(comparisons.length).toBeGreaterThanOrEqual(8);
    for (const row of comparisons) {
      expect(row.breachInferred).toBe(false);
      expect(row.inferencePolicyNote).toMatch(/contractor breach or misappropriation is never inferred/i);
    }

    const joggersSubbase = comparisons.find((m) => m.milestoneId === 'ms-joggers-subbase');
    expect(joggersSubbase.comparisonStatus).toBe('completed_after_revision');
    expect(joggersSubbase.varianceDays).toBe(24);

    const joggersTactile = comparisons.find((m) => m.milestoneId === 'ms-joggers-tactile');
    expect(joggersTactile.comparisonStatus).toBe('schedule_revised_pending');
    expect(joggersTactile.revisedTargetDate).toBe('2027-01-08');
  });

  it('keeps citizen observations isolated and verifies outdated reports with official HTTPS links', () => {
    const obsRes = createCitizenObservation(
      {
        parkId: 'park-nehru-central',
        amenity: 'walking_track',
        observedDate: '2026-12-26',
        safeLocationNote: 'Niti Marg Gate Entrance',
        summary: 'Temporary safety barricade clearly marked around culvert.',
      },
      { now: REFERENCE_CLOCK },
    );
    expect(obsRes.ok).toBe(true);
    expect(obsRes.observation.dataLayer).toBe('citizen_observation');
    expect(obsRes.observation.verifiedOfficial).toBe(false);

    const repRes = createOutdatedRecordReport(
      {
        parkId: 'park-joggers-bandra',
        category: 'reopening_date_revised',
        summary: 'Gate notice displays updated reopening date',
        details: 'Municipal board at Carter Road mentions 2027-01-15.',
        officialNoticeUrl: 'https://portal.mcgm.gov.in/gardens/h-west/corr-19c',
      },
      { now: REFERENCE_CLOCK },
    );
    expect(repRes.ok).toBe(true);

    const inReview = transitionOutdatedReportStatus(repRes.report, 'under_review', {
      actorRole: 'reviewer',
      now: REFERENCE_CLOCK,
    }).report;
    const verified = transitionOutdatedReportStatus(inReview, 'verified_update_queued', {
      actorRole: 'reviewer',
      note: 'Checked against BMC circular.',
      now: REFERENCE_CLOCK,
    }).report;
    expect(verified.status).toBe('verified_update_queued');
  });

  it('accepts valid emergency notice, migrates 0.9.0 records, and rejects unsafe inference batches', () => {
    const validRes = ingestParkBatch(
      INITIAL_PARK_RECORDS,
      [
        ...SAMPLE_INGESTION_PRESETS.validEmergencyNotice.payload,
        ...SAMPLE_INGESTION_PRESETS.legacyMigration.payload,
        ...SAMPLE_INGESTION_PRESETS.rejectedPolicyViolation.payload,
      ],
      { actorRole: 'editor', now: REFERENCE_CLOCK },
    );

    expect(validRes.report.acceptedCount).toBe(2);
    expect(validRes.report.migratedCount).toBe(1);
    expect(validRes.report.rejectedCount).toBe(1);
    expect(validRes.report.rejected[0].id).toBe('not-unsafe-sample');
  });
});
