import { describe, expect, it } from 'vitest';
import { HOSTEL_RECORDS } from './dataset.js';
import {
  HOSTEL_TYPE_IDS,
  LIVE_VACANCY_STATUSES,
  ROLLOVER_STATUSES,
  assertNoRankOrSelectionPrediction,
  assertPublishedVsLiveDistinction,
  computeDisclosureFreshness,
  isValidAcademicYear,
  validateSourceMetadata,
} from './models.js';

describe('hostelAllocationExplorer models & invariant guards (#5510)', () => {
  it('validates source authority, academic year, effective date, and verification timestamp across all records', () => {
    expect(HOSTEL_RECORDS.length).toBeGreaterThanOrEqual(5);
    for (const record of HOSTEL_RECORDS) {
      expect(HOSTEL_TYPE_IDS).toContain(record.hostelType);
      expect(validateSourceMetadata(record)).toEqual([]);
      expect(assertPublishedVsLiveDistinction(record)).toEqual([]);
      expect(assertNoRankOrSelectionPrediction(record)).toBe(true);
    }
  });

  it('rejects missing or invalid source metadata fields', () => {
    const issues = validateSourceMetadata({
      sourceAuthority: { name: '', department: '', portalUrl: 'http://insecure.example.com' },
      academicYear: '2026-29',
      effectiveDate: '2026-02-30',
      verificationTimestamp: 'not-a-timestamp',
    });
    expect(issues.length).toBeGreaterThanOrEqual(5);
    expect(isValidAcademicYear('2026-27')).toBe(true);
    expect(isValidAcademicYear('2025-26')).toBe(true);
    expect(isValidAcademicYear('1999-00')).toBe(true);
    expect(isValidAcademicYear('2026-28')).toBe(false);
  });

  it('blocks any estimated rank or selection prediction keys and phrases', () => {
    expect(() =>
      assertNoRankOrSelectionPrediction({ estimatedRank: 14 })
    ).toThrow(/Forbidden prediction\/rank-estimation key/);

    expect(() =>
      assertNoRankOrSelectionPrediction({ selectionProbability: 0.72 })
    ).toThrow(/Forbidden prediction\/rank-estimation key/);

    expect(() =>
      assertNoRankOrSelectionPrediction({
        note: 'Applicant has a high chance of selection in Round 2.',
      })
    ).toThrow(/Forbidden prediction or rank-estimation phrase/);
  });

  it('enforces explicit separation between published seat totals and live vacancy status', () => {
    const badIssues = assertPublishedVsLiveDistinction({
      publishedSeatSummary: { publishedTotalSeats: 100 },
      liveVacancyDisclosure: {
        status: LIVE_VACANCY_STATUSES.NOT_AVAILABLE_LIVE,
        isRealTimeLiveFeed: true,
      },
    });
    expect(badIssues.some((msg) => msg.includes('isRealTimeLiveFeed'))).toBe(true);
  });

  it('classifies current, stale, and rollover-pending disclosure freshness accurately', () => {
    const current = computeDisclosureFreshness(
      {
        verificationTimestamp: '2026-12-20T10:00:00Z',
        rolloverStatus: ROLLOVER_STATUSES.ACTIVE_CYCLE,
      },
      { referenceDate: '2026-12-26', staleAfterDays: 60 }
    );
    expect(current.status).toBe('current');

    const stale = computeDisclosureFreshness(
      {
        verificationTimestamp: '2026-08-01T10:00:00Z',
        rolloverStatus: ROLLOVER_STATUSES.ACTIVE_CYCLE,
      },
      { referenceDate: '2026-12-26', staleAfterDays: 60 }
    );
    expect(stale.status).toBe('stale');

    const pending = computeDisclosureFreshness({
      verificationTimestamp: '2025-11-15T10:00:00Z',
      rolloverStatus: ROLLOVER_STATUSES.NEW_CYCLE_PENDING_NOTICE,
    });
    expect(pending.status).toBe('rollover_pending');
  });
});
