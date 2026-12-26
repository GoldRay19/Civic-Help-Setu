import { describe, expect, it } from 'vitest';
import { HOSTEL_RECORDS } from './dataset.js';
import {
  assessAcademicYearRollover,
  buildClarificationChecklist,
  buildEligibilityRuleDiff,
  buildMeritListRevisionDiff,
  compareSeatCategoriesAndWaitlist,
  computeExplorerMetrics,
  filterHostelRecords,
} from './explorerEngine.js';
import { ROLLOVER_STATUSES, WAITLIST_DISCLOSURE_STATUSES } from './models.js';

describe('hostelAllocationExplorer engine scenarios (#5510)', () => {
  it('filters across multiple hostel types (Social Welfare, Tribal, University, Working Women, Accessible)', () => {
    const types = [
      'post_matric_social_welfare',
      'tribal_welfare',
      'university_campus',
      'working_women',
      'disability_accessible',
    ];
    for (const hostelType of types) {
      const results = filterHostelRecords(HOSTEL_RECORDS, { hostelType });
      expect(results.length).toBeGreaterThanOrEqual(1);
      expect(results.every((r) => r.hostelType === hostelType)).toBe(true);
    }
  });

  it('detects and diffs revised merit lists / corrigenda accurately', () => {
    const mh = HOSTEL_RECORDS.find((r) => r.id === 'mh-social-welfare-post-matric-2026');
    const mhDiff = buildMeritListRevisionDiff(mh);
    expect(mhDiff.hasRevision).toBe(true);
    expect(mhDiff.priorNotice.noticeId).toBe('SW-MH-2026-ML1');
    expect(mhDiff.activeNotice.noticeId).toBe('SW-MH-2026-ML1-REV1');
    expect(mhDiff.seatDelta).toBe(4);

    const univ = HOSTEL_RECORDS.find((r) => r.id === 'ka-public-university-campus-2026');
    const univDiff = buildMeritListRevisionDiff(univ);
    expect(univDiff.hasRevision).toBe(true);
    expect(univDiff.seatDelta).toBe(7);

    const tribal = HOSTEL_RECORDS.find((r) => r.id === 'od-tribal-welfare-ashram-2026');
    const tribalDiff = buildMeritListRevisionDiff(tribal);
    expect(tribalDiff.hasRevision).toBe(false);
  });

  it('compares published seat categories and waitlist updates only when official data is available and surfaces waitlist publication gaps', () => {
    const comparison = compareSeatCategoriesAndWaitlist(HOSTEL_RECORDS);
    expect(comparison.predictionAllowed).toBe(false);

    // Waitlist rows must only come from records with published official waitlists
    const waitlistHostelIds = new Set(comparison.comparableWaitlistRows.map((r) => r.hostelId));
    expect(waitlistHostelIds.has('mh-social-welfare-post-matric-2026')).toBe(true);
    expect(waitlistHostelIds.has('rj-sakhi-niwas-working-women-2026')).toBe(true);
    expect(waitlistHostelIds.has('od-tribal-welfare-ashram-2026')).toBe(false);
    expect(waitlistHostelIds.has('ka-public-university-campus-2026')).toBe(false);
    expect(waitlistHostelIds.has('central-depwd-accessible-hostel-2026')).toBe(false);
    expect(waitlistHostelIds.has('up-social-welfare-rollover-prior-2025')).toBe(false);

    // Publication gaps & unavailable records must be clearly surfaced with reasons
    const gapById = new Map(comparison.unavailableOrGapRecords.map((g) => [g.hostelId, g]));
    expect(gapById.get('od-tribal-welfare-ashram-2026').waitlistDisclosureStatus).toBe(
      WAITLIST_DISCLOSURE_STATUSES.PARTIAL_GAP
    );
    expect(gapById.get('ka-public-university-campus-2026').waitlistDisclosureStatus).toBe(
      WAITLIST_DISCLOSURE_STATUSES.NOT_PUBLISHED
    );
    expect(gapById.get('central-depwd-accessible-hostel-2026').waitlistDisclosureStatus).toBe(
      WAITLIST_DISCLOSURE_STATUSES.SUSPENDED_PENDING_REVISION
    );
    expect(gapById.get('up-social-welfare-rollover-prior-2025').seatMatrixComparable).toBe(false);

    // Published seat rows never masquerade as live vacancies
    expect(comparison.comparableSeatRows.every((row) => row.isLiveVacancy === false)).toBe(true);
  });

  it('handles academic-year rollover transitions and pending new-cycle notices', () => {
    const assessments = assessAcademicYearRollover(HOSTEL_RECORDS, '2026-27');
    const byId = new Map(assessments.map((a) => [a.hostelId, a]));

    expect(byId.get('rj-sakhi-niwas-working-women-2026').rolloverStatus).toBe(
      ROLLOVER_STATUSES.ROLLOVER_TRANSITION
    );
    expect(byId.get('rj-sakhi-niwas-working-women-2026').requiresRolloverCaution).toBe(true);
    expect(byId.get('rj-sakhi-niwas-working-women-2026').blocksActiveComparison).toBe(false);

    const priorRollover = byId.get('up-social-welfare-rollover-prior-2025');
    expect(priorRollover.rolloverStatus).toBe(ROLLOVER_STATUSES.NEW_CYCLE_PENDING_NOTICE);
    expect(priorRollover.requiresRolloverCaution).toBe(true);
    expect(priorRollover.blocksActiveComparison).toBe(true);

    const filtered2025 = filterHostelRecords(HOSTEL_RECORDS, { academicYear: '2025-26' });
    expect(filtered2025.map((r) => r.id)).toEqual(['up-social-welfare-rollover-prior-2025']);
  });

  it('identifies changed eligibility rules across cycles and circulars', () => {
    const withRuleChanges = filterHostelRecords(HOSTEL_RECORDS, { onlyRuleChanges: true });
    expect(withRuleChanges.length).toBeGreaterThanOrEqual(3);

    const univ = HOSTEL_RECORDS.find((r) => r.id === 'ka-public-university-campus-2026');
    const ruleDiff = buildEligibilityRuleDiff(univ);
    expect(ruleDiff.hasRuleChanges).toBe(true);
    expect(ruleDiff.changes[0].priorRule).toContain('25 km');
    expect(ruleDiff.changes[0].currentRule).toContain('35 km');

    const tribal = HOSTEL_RECORDS.find((r) => r.id === 'od-tribal-welfare-ashram-2026');
    expect(buildEligibilityRuleDiff(tribal).hasRuleChanges).toBe(false);
  });

  it('builds competent-office clarification checklist with PII redaction and computes neutral metrics', () => {
    const tribal = HOSTEL_RECORDS.find((r) => r.id === 'od-tribal-welfare-ashram-2026');
    const checklist = buildClarificationChecklist({
      record: tribal,
      scenarioId: 'waitlist_gap',
      checkedStepIndices: [0, 2],
      userQuestionNote: 'When will Round 2 publish? Contact me at user@example.org',
    });

    expect(checklist.completedCount).toBe(2);
    expect(checklist.totalCount).toBeGreaterThanOrEqual(4);
    expect(checklist.hadSensitiveData).toBe(true);
    expect(checklist.memoText).toContain('[REDACTED-EMAIL]');
    expect(checklist.memoText).not.toContain('user@example.org');

    const metrics = computeExplorerMetrics(HOSTEL_RECORDS);
    expect(metrics.totalPrograms).toBe(HOSTEL_RECORDS.length);
    expect(metrics.publishedWaitlistCount).toBe(2);
    expect(metrics.waitlistGapOrUnpublishedCount).toBe(4);
    expect(metrics.revisedMeritListCount).toBe(2);
    expect(metrics.changedEligibilityCount).toBe(3);
  });
});
