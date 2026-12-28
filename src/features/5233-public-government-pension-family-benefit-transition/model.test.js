import { describe, expect, it } from 'vitest';
import { BASELINE_RECORDS, RECORD_STATUSES } from './catalog.js';
import {
  COLLAPSED_CLOSURE_BENEFIT_RECORD,
  CONFLICTING_RECORDS,
  CROSS_JURISDICTION_MISMATCH_RECORD,
  DUPLICATE_RECORDS,
  FUTURE_DATE_RECORD,
  INVALID_CALENDAR_DATE_RECORD,
  MISSING_FIELDS_RECORD,
  STALE_SOURCE_RECORD,
} from './fixtures.js';
import {
  addCommunityObservation,
  appendFollowUpEvent,
  assessLegalHeirshipBoundary,
  assessWorkflowSeparation,
  buildRedactedExportSummary,
  computeMissingFields,
  createTransitionRecord,
  detectRecordConflicts,
  filterAndSearchRecords,
  getFreshnessSummary,
  isValidCalendarDate,
  linkDuplicateObservation,
  supersedeTransitionRecord,
  transitionRecordStatus,
  validateCatalogue,
  validateRecord,
} from './model.js';

const NOW = '2026-12-28';

describe('Pension Family Transition domain model (#5233)', () => {
  it('validates baseline catalogue and rejects duplicate record identifiers', () => {
    expect(validateCatalogue(BASELINE_RECORDS, NOW)).toHaveLength(BASELINE_RECORDS.length);
    expect(() => validateCatalogue(DUPLICATE_RECORDS, NOW)).toThrow(/Duplicate/);
    const { record: created, validation } = createTransitionRecord({
      title: 'Synthesized Central Civil Record',
      jurisdiction: 'IN',
      authority: 'IN_CPAO_DOPPW',
      officialClaim: 'Form 14 applies for non-co-authorised claimants.',
      publicationDate: NOW,
    });
    expect(validation.valid).toBe(true);
    expect(created.sourceUrl).toBe('https://cpao.nic.in/');
  });

  it('validates real calendar dates, leap years, future dates, and freshness windows', () => {
    expect(isValidCalendarDate('2024-02-29')).toBe(true);
    expect(isValidCalendarDate('2025-02-29')).toBe(false);
    expect(isValidCalendarDate('2026-02-30')).toBe(false);

    expect(getFreshnessSummary(STALE_SOURCE_RECORD, NOW).isStale).toBe(true);
    expect(getFreshnessSummary(BASELINE_RECORDS[0], '2027-03-19').isStale).toBe(false); // 89d < 90d
    expect(getFreshnessSummary(BASELINE_RECORDS[0], '2027-03-20').isStale).toBe(true); // 90d >= 90d

    const futureCheck = validateRecord(FUTURE_DATE_RECORD, NOW);
    expect(futureCheck.valid).toBe(false);
    expect(futureCheck.errors.join(' ')).toMatch(/future/i);

    const invalidDateCheck = validateRecord(INVALID_CALENDAR_DATE_RECORD, NOW);
    expect(invalidDateCheck.valid).toBe(false);
  });

  it('detects missing fields, cross-jurisdiction mismatch, and workflow separation violations', () => {
    const missingCheck = validateRecord(MISSING_FIELDS_RECORD, NOW);
    expect(missingCheck.valid).toBe(false);
    expect(computeMissingFields(MISSING_FIELDS_RECORD)).toEqual(
      expect.arrayContaining(['locality', 'sourceTitle', 'sourceUrl', 'lastVerifiedDate', 'separatedWorkflowSteps'])
    );

    const crossCheck = validateRecord(CROSS_JURISDICTION_MISMATCH_RECORD, NOW);
    expect(crossCheck.valid).toBe(false);
    expect(crossCheck.errors.join(' ')).toMatch(/Cross-jurisdiction mismatch/);

    const sep = assessWorkflowSeparation(COLLAPSED_CLOSURE_BENEFIT_RECORD);
    expect(sep.separated).toBe(false);
    expect(sep.issues.join(' ')).toMatch(/combine bank account closure|Missing separated bank account closure/i);
  });

  it('never determines legal heirship or eligibility and routes to competent authorities', () => {
    const boundary = assessLegalHeirshipBoundary('Who is the legal heir eligible for family pension share?');
    expect(boundary.determinesLegalHeirship).toBe(false);
    expect(boundary.determinesEligibility).toBe(false);
    expect(boundary.matchedBoundaryTrigger).toBe(true);
    expect(boundary.notice).toMatch(/does NOT determine legal heirship/i);
    expect(boundary.recommendedAuthorities.some((a) => /NALSA/i.test(a.label))).toBe(true);
  });

  it('supports plain/official search, combined jurisdiction/authority filters, deterministic sorting, and match reasons', () => {
    const mhResults = filterAndSearchRecords(
      BASELINE_RECORDS,
      { jurisdiction: 'MH', query: 'Form 14' },
      NOW
    );
    expect(mhResults.map((x) => x.record.stableId)).toEqual(['PFT-IN-CPAO-2026-001']);
    expect(mhResults[0].matchReasons.some((r) => r.includes('India-wide'))).toBe(true);

    const closureResults = filterAndSearchRecords(
      BASELINE_RECORDS,
      { query: 'either or survivor', sortBy: 'id_asc' },
      NOW
    );
    expect(closureResults[0].record.stableId).toBe('PFT-IN-RBI-BANK-2026-010');
    expect(closureResults[0].matchReasons.join(' ')).toMatch(/Matched term/);

    const tnResults = filterAndSearchRecords(
      BASELINE_RECORDS,
      { jurisdiction: 'TN', schemeControl: 'state_treasury' },
      NOW
    );
    expect(tnResults.map((x) => x.record.stableId)).toEqual(['PFT-TN-TREASURY-2026-008']);
  });

  it('preserves history on status transitions, superseding, duplicate linking, and conflict detection', () => {
    const base = BASELINE_RECORDS[0];
    const reviewed = transitionRecordStatus(base, RECORD_STATUSES.UNDER_REVIEW, {
      actorRole: 'reviewer',
      reason: 'Checking updated CPAO circular date',
      now: '2026-12-28T00:00:00Z',
    });
    expect(reviewed.version).toBe(base.version + 1);
    expect(reviewed.history.at(-1).action).toContain('official_published->under_review');

    expect(() =>
      transitionRecordStatus(base, RECORD_STATUSES.ARCHIVED, { now: '2026-12-28T00:00:00Z' })
    ).not.toThrow();
    expect(() =>
      transitionRecordStatus({ ...base, status: RECORD_STATUSES.ARCHIVED }, RECORD_STATUSES.OFFICIAL_PUBLISHED)
    ).toThrow(/Invalid status transition/);

    const { supersededRecord, replacementRecord } = supersedeTransitionRecord(
      base,
      {
        stableId: 'PFT-IN-CPAO-2027-001',
        title: 'Updated Central Civil Family Pension Guidance',
        publicationDate: '2026-12-28',
      },
      '2026-12-28T00:00:00Z'
    );
    expect(supersededRecord.status).toBe(RECORD_STATUSES.SUPERSEDED);
    expect(supersededRecord.relationships.supersededById).toBe('PFT-IN-CPAO-2027-001');
    expect(replacementRecord.relationships.supersedesId).toBe(base.stableId);
    expect(supersededRecord.history.length).toBe(base.history.length + 1);

    const withObs = addCommunityObservation(base, {
      id: 'OBS-1',
      summary: 'Bank CPPC requested death certificate original verification.',
      observedDate: '2026-12-26',
    }).record;
    const withObs2 = addCommunityObservation(withObs, {
      id: 'OBS-2',
      summary: 'Bank CPPC asked to inspect original death certificate.',
      observedDate: '2026-12-27',
    }).record;

    expect(() => linkDuplicateObservation(withObs2, 'OBS-1', 'OBS-1')).toThrow(/itself/);
    const linked = linkDuplicateObservation(withObs2, 'OBS-1', 'OBS-2', { now: '2026-12-28T00:00:00Z' });
    expect(linked.relationships.linkedDuplicates).toHaveLength(1);
    expect(() => linkDuplicateObservation(linked, 'OBS-2', 'OBS-1')).toThrow(/Circular/);

    const conflicts = detectRecordConflicts(CONFLICTING_RECORDS[0], CONFLICTING_RECORDS, NOW);
    expect(conflicts.some((c) => c.type === 'conflicting_notice')).toBe(true);
    expect(conflicts.some((c) => c.type === 'unverified_community_report')).toBe(true);
  });

  it('validates follow-up chronology and redacts identifiers in exported summaries', () => {
    const h1 = appendFollowUpEvent([], 'Death reported to PDA/bank', '2026-12-10', NOW);
    expect(() => appendFollowUpEvent(h1, 'Family claim submitted', '2026-12-09', NOW)).toThrow(/precede/);
    expect(() => appendFollowUpEvent(h1, 'Family claim submitted', '2026-12-29', NOW)).toThrow(/future/);
    expect(() => appendFollowUpEvent(h1, 'Closed by family', '2026-12-11', NOW)).toThrow(/available next/);

    const h2 = appendFollowUpEvent(h1, 'Family claim submitted', '2026-12-15', NOW);
    const summary = buildRedactedExportSummary({
      record: BASELINE_RECORDS[0],
      checkedDocs: [BASELINE_RECORDS[0].documentChecklist[0]],
      followUpHistory: h2,
      reminder: { date: '2027-01-10', note: 'Follow up with Aadhaar 1234 5678 9012 and 9876543210' },
      nowDate: NOW,
    });

    expect(summary).toContain('SEPARATED WORKFLOW — DEATH NOTIFICATION');
    expect(summary).toContain('SEPARATED WORKFLOW — FAMILY PENSION');
    expect(summary).toContain('SEPARATED WORKFLOW — BANK ACCOUNT CLOSURE');
    expect(summary).toContain('[x]');
    expect(summary).toContain('does NOT determine legal heirship');
    expect(summary).not.toContain('1234 5678 9012');
    expect(summary).not.toContain('9876543210');
  });
});
