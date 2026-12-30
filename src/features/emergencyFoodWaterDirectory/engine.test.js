import { describe, it, expect } from 'vitest';
import {
  DIRECTORY_META,
  DISTRIBUTION_POINTS,
  OFFICIAL_SOURCES,
  SEED_REVIEW_REPORTS,
} from './catalog.js';
import {
  analyzeTimingChanges,
  buildDirectoryAudit,
  buildLocalReportPacket,
  buildLowBandwidthCsvExport,
  buildLowBandwidthJsonExport,
  buildLowBandwidthTextExport,
  detectReportConflicts,
  evaluateConfirmationFreshness,
  evaluateSourceFreshness,
  filterPoints,
  getPointFreshness,
  sortPoints,
} from './engine.js';

describe('emergencyFoodWaterDirectory engine', () => {
  it('evaluates confirmation freshness across fresh, aging, stale, and missing timestamps', () => {
    const ref = '2026-12-30T11:30:00Z';
    expect(evaluateConfirmationFreshness('2026-12-30T09:30:00Z', { referenceDateTime: ref }).state).toBe('fresh');
    expect(evaluateConfirmationFreshness('2026-12-29T20:00:00Z', { referenceDateTime: ref }).state).toBe('aging');
    expect(evaluateConfirmationFreshness('2026-12-28T06:00:00Z', { referenceDateTime: ref }).state).toBe('stale');
    expect(evaluateConfirmationFreshness('', { referenceDateTime: ref }).state).toBe('unknown');
  });

  it('propagates stale and unavailable linked official source status to points', () => {
    const stalePoint = DISTRIBUTION_POINTS.find((p) => p.id === 'pt-pur-food-01');
    const staleFreshness = getPointFreshness(stalePoint, {
      sources: OFFICIAL_SOURCES,
      referenceDate: DIRECTORY_META.referenceDate,
      referenceDateTime: DIRECTORY_META.referenceDateTime,
    });
    expect(staleFreshness.effectiveState).toBe('stale');
    expect(staleFreshness.staleSourceTitles.length).toBeGreaterThanOrEqual(1);

    const unavailPoint = DISTRIBUTION_POINTS.find((p) => p.id === 'pt-kam-wtr-02');
    const unavailFreshness = getPointFreshness(unavailPoint, {
      sources: OFFICIAL_SOURCES,
      referenceDate: DIRECTORY_META.referenceDate,
      referenceDateTime: DIRECTORY_META.referenceDateTime,
    });
    expect(unavailFreshness.effectiveState).toBe('unavailable');
    expect(unavailFreshness.unavailableSourceTitles.length).toBeGreaterThanOrEqual(1);

    const unavailSrc = OFFICIAL_SOURCES.find((s) => s.id === 'regional-water-feed');
    expect(evaluateSourceFreshness(unavailSrc, { referenceDate: DIRECTORY_META.referenceDate }).state).toBe('unavailable');
  });

  it('tracks changed timings without exposing superseded hours as the active window', () => {
    const point = DISTRIBUTION_POINTS.find((p) => p.id === 'pt-bal-food-01');
    const timing = analyzeTimingChanges(point);
    expect(timing.hasTimingChange).toBe(true);
    expect(timing.changeCount).toBe(1);
    expect(timing.activeWindow).toBe('07:30–11:30 and 16:30–19:30 daily');
    expect(timing.latestChange.previousWindow).toBe('08:00–12:00 daily');
    expect(timing.activeWindow).not.toBe(timing.latestChange.previousWindow);

    const changedOnly = filterPoints(DISTRIBUTION_POINTS, {
      onlyChangedTimings: true,
      hideSuperseded: true,
    });
    expect(changedOnly.map((p) => p.id)).toEqual(['pt-bal-food-01', 'pt-bal-wtr-01', 'pt-kam-wtr-01']);

    const csv = buildLowBandwidthCsvExport([point], { verifiedOnly: true });
    expect(csv).toContain('07:30–11:30 and 16:30–19:30 daily');
    expect(csv).toContain(',yes,');
  });

  it('detects conflicting reports and window mismatches without changing confirmed counts', () => {
    const baselineAudit = buildDirectoryAudit(DISTRIBUTION_POINTS, OFFICIAL_SOURCES, []);
    const withReportsAudit = buildDirectoryAudit(
      DISTRIBUTION_POINTS,
      OFFICIAL_SOURCES,
      SEED_REVIEW_REPORTS,
    );

    // CRITICAL INVARIANT: unverified reports never alter confirmed availability counts
    expect(withReportsAudit.confirmedActiveCount).toBe(baselineAudit.confirmedActiveCount);
    expect(withReportsAudit.confirmedActiveCount).toBe(3);
    expect(withReportsAudit.pendingReviewReports).toBe(3);
    expect(withReportsAudit.conflictingReportPoints).toBe(1);

    const conflicts = detectReportConflicts(SEED_REVIEW_REPORTS, DISTRIBUTION_POINTS);
    const balFood = conflicts.byPoint.get('pt-bal-food-01');
    expect(balFood.isConflicting).toBe(true);
    expect(balFood.hasWindowMismatch).toBe(true);
    expect(balFood.reasons.some((r) => r.includes('closed combined with'))).toBe(true);
    expect(balFood.reasons.some((r) => r.includes('differs from the published official window'))).toBe(true);

    // Two distinct reported windows on the same point also trigger conflict
    const twoWindowConflict = detectReportConflicts(
      [
        { id: 'r1', pointId: 'pt-way-kit-01', reportType: 'timing_changed', observedWindow: '07:00-09:00', reviewState: 'pending_review' },
        { id: 'r2', pointId: 'pt-way-kit-01', reportType: 'timing_changed', observedWindow: '10:00-12:00', reviewState: 'pending_review' },
      ],
      DISTRIBUTION_POINTS,
    );
    expect(twoWindowConflict.byPoint.get('pt-way-kit-01').isConflicting).toBe(true);
    expect(twoWindowConflict.byPoint.get('pt-way-kit-01').reasons.join(' ')).toContain('different observed service windows');
  });

  it('filters and sorts points deterministically across service type, access, and eligibility', () => {
    const waterNoId = filterPoints(DISTRIBUTION_POINTS, {
      serviceType: 'drinking_water',
      requireNoId: true,
      requireStepFree: true,
    });
    expect(waterNoId.map((p) => p.id)).toEqual(['pt-bal-wtr-01']);

    const sorted = sortPoints(DISTRIBUTION_POINTS, 'newest_confirmation');
    expect(sorted[0].id).toBe('pt-bal-wtr-01');
  });

  it('builds redacted local report packets that can never claim confirmed availability', () => {
    const packet = buildLocalReportPacket(
      {
        pointId: 'pt-bal-food-01',
        reportType: 'closed',
        reporterRole: 'Community member',
        observedDate: '2026-12-30',
        referenceId: 'DDMA-2026-9911',
        summary: 'Call 9876543210 or mail staff@example.org for gate status.',
      },
      DISTRIBUTION_POINTS[0],
    );
    expect(packet.confirmedAvailability).toBe(false);
    expect(packet.dataKind).toBe('unverified_report');
    expect(packet.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(packet.referenceIdMasked).toBe('••••9911');
    expect(packet.summary).not.toContain('9876543210');
    expect(packet.summary).not.toContain('staff@example.org');
  });

  it('produces low-bandwidth TXT, CSV, and JSON exports excluding unverified reports', () => {
    const mixedInput = [...DISTRIBUTION_POINTS, ...SEED_REVIEW_REPORTS];

    const txt = buildLowBandwidthTextExport(mixedInput, { verifiedOnly: true });
    expect(txt).toContain('Ward 4 School Courtyard Food Distribution Point');
    expect(txt).toContain('Unverified review-queue reports are NOT included');
    expect(txt).not.toContain('Gate appeared closed at 10:10');
    expect(txt).not.toContain('Old Market Yard Relief Counter');
    expect(txt).not.toContain('Zone B Riverbank Emergency Water Point');

    const csv = buildLowBandwidthCsvExport(mixedInput, { verifiedOnly: true });
    const csvLines = csv.trim().split('\n');
    expect(csvLines.length).toBe(4); // header + 3 confirmed points

    const json = JSON.parse(buildLowBandwidthJsonExport(mixedInput, { verifiedOnly: true }));
    expect(json.unverifiedReportsExcluded).toBe(true);
    expect(json.records).toHaveLength(3);
    expect(json.records.every((r) => r.status === 'verified')).toBe(true);
  });
});
