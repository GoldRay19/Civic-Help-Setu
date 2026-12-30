import { describe, it, expect, beforeEach } from 'vitest';
import {
  DIRECTORY_META,
  DISTRIBUTION_POINTS,
  OFFICIAL_SOURCES,
  SEED_REVIEW_REPORTS,
} from './catalog.js';
import {
  buildDatasetAudit,
  buildLowBandwidthCsv,
  buildLowBandwidthJson,
  buildLowBandwidthText,
  evaluatePointFreshness,
  filterPoints,
  getPointFreshness,
  inspectScheduleChanges,
  resolveAuthority,
  resolvePublicAvailability,
  sortPoints,
  validateQueueTransition,
} from './engine.js';
import {
  clearLocalReviewData,
  loadLocalReports,
  saveLocalReport,
} from './storage.js';

describe('freshness and source staleness', () => {
  it('evaluates hour-level distribution point freshness and stale linked-source propagation', () => {
    const fresh = evaluatePointFreshness('2026-12-30T09:15:00+05:30', {
      referenceTimestamp: '2026-12-30T11:30:00+05:30',
    });
    expect(fresh.state).toBe('fresh');

    const aging = evaluatePointFreshness('2026-12-29T07:00:00+05:30', {
      referenceTimestamp: '2026-12-30T11:30:00+05:30',
    });
    expect(aging.state).toBe('aging');

    const stale = evaluatePointFreshness('2026-12-26T10:00:00+05:30', {
      referenceTimestamp: '2026-12-30T11:30:00+05:30',
    });
    expect(stale.state).toBe('stale');

    const missing = evaluatePointFreshness('', {
      referenceTimestamp: '2026-12-30T11:30:00+05:30',
    });
    expect(missing.state).toBe('unknown');

    const staleLinkedPoint = DISTRIBUTION_POINTS.find((p) => p.id === 'pt-kmr-food-04');
    const combined = getPointFreshness(staleLinkedPoint);
    expect(combined.staleSourceCount).toBeGreaterThanOrEqual(1);
    expect(combined.needsAttention).toBe(true);
  });
});

describe('changed timings and conflicting reports', () => {
  it('detects official changed timings, filters changed points, and sorts them first', () => {
    const kitchen = DISTRIBUTION_POINTS.find((p) => p.id === 'pt-bls-kitchen-01');
    const info = inspectScheduleChanges(kitchen);
    expect(info.hasChangedTiming).toBe(true);
    expect(info.latestChange.previousWindow).toContain('08:00–10:00');
    expect(info.latestChange.updatedWindow).toContain('07:30–10:30');

    const changed = filterPoints(
      DISTRIBUTION_POINTS,
      { onlyChangedTimings: true },
      SEED_REVIEW_REPORTS,
    );
    expect(changed.map((p) => p.id)).toContain('pt-bls-kitchen-01');
    expect(changed.map((p) => p.id)).toContain('pt-wyd-hub-03');

    const sorted = sortPoints(DISTRIBUTION_POINTS, 'changed_timings_first', SEED_REVIEW_REPORTS);
    expect(inspectScheduleChanges(sorted[0]).hasChangedTiming).toBe(true);
  });

  it('never shows unverified reports or opposing reopened claims as confirmed availability', () => {
    const kitchen = DISTRIBUTION_POINTS.find((p) => p.id === 'pt-bls-kitchen-01');
    // Without reports, kitchen is fresh + verified -> confirmedAvailable = true
    const cleanView = resolvePublicAvailability(kitchen, []);
    expect(cleanView.confirmedAvailable).toBe(true);

    // With seed reports (closed + opposing reopened_claim) -> downgraded & unconfirmed
    const conflictedView = resolvePublicAvailability(kitchen, SEED_REVIEW_REPORTS);
    expect(conflictedView.confirmedAvailable).toBe(false);
    expect(conflictedView.reportInfo.hasOpposingReports).toBe(true);
    expect(conflictedView.effectiveBadge).toMatch(/Conflicting unverified reports/i);
    expect(conflictedView.unverifiedReportsNeverPromoted).toBe(true);

    // Even a reopened_claim report on a stale or unavailable point NEVER confirms availability
    const unavailablePoint = DISTRIBUTION_POINTS.find((p) => p.id === 'pt-ekm-kitchen-06');
    const reopenedAttempt = [
      {
        id: 'rev-open-claim',
        pointId: 'pt-ekm-kitchen-06',
        reportType: 'reopened_claim',
        queueStatus: 'pending_review',
        observedAt: '2026-12-30T11:00:00+05:30',
        summary: 'Heard it might reopen soon.',
        verifiedByAuthority: false,
      },
    ];
    const unavailableView = resolvePublicAvailability(unavailablePoint, reopenedAttempt);
    expect(unavailableView.confirmedAvailable).toBe(false);
    expect(unavailableView.reasons.join(' ')).toMatch(/NOT treated as confirmed availability/i);

    // Dismissing all disruption reports restores clean view from official notice
    const dismissedReports = SEED_REVIEW_REPORTS.map((r) =>
      r.pointId === kitchen.id ? { ...r, queueStatus: 'dismissed' } : r,
    );
    expect(resolvePublicAvailability(kitchen, dismissedReports).confirmedAvailable).toBe(true);
  });

  it('handles unverified timing-change reports without overwriting official serviceWindow', () => {
    const waterPoint = DISTRIBUTION_POINTS.find((p) => p.id === 'pt-bls-water-02');
    const originalWindow = waterPoint.serviceWindow;
    const timingReport = [
      {
        id: 'rev-time-1',
        pointId: waterPoint.id,
        reportType: 'timing_changed',
        queueStatus: 'pending_review',
        observedAt: '2026-12-30T10:30:00+05:30',
        summary: 'Notice board says tanker now arrives at 07:00 instead of 06:30.',
        verifiedByAuthority: false,
      },
    ];
    const av = resolvePublicAvailability(waterPoint, timingReport);
    expect(av.confirmedAvailable).toBe(false);
    expect(av.reportInfo.hasUnverifiedTimingReport).toBe(true);
    expect(waterPoint.serviceWindow).toBe(originalWindow);
  });

  it('blocks queue transitions that try to mark unverified reports as verified', () => {
    expect(validateQueueTransition('verified').allowed).toBe(false);
    expect(validateQueueTransition('confirmed_open').allowed).toBe(false);
    expect(validateQueueTransition('needs_field_check').allowed).toBe(true);
  });
});

describe('low-bandwidth exports, authority routing, and storage fallback', () => {
  beforeEach(() => {
    clearLocalReviewData();
  });

  it('generates compact CSV/TXT/JSON lists and excludes unconfirmed/flagged records when confirmedOnly=true', () => {
    const cleanPoint = {
      ...DISTRIBUTION_POINTS[0],
      id: 'pt-clean-formula-test',
      name: '=SUM(1,2) Safe Kitchen',
    };
    const points = [cleanPoint, ...DISTRIBUTION_POINTS];

    const fullCsv = buildLowBandwidthCsv(points, SEED_REVIEW_REPORTS);
    expect(fullCsv.content).toContain('"\'=SUM(1,2) Safe Kitchen"');
    expect(fullCsv.rowCount).toBe(points.length);
    expect(fullCsv.bytes).toBeGreaterThan(100);
    expect(fullCsv.checksum).toMatch(/^[0-9a-f]{8}$/);

    const confirmedCsv = buildLowBandwidthCsv(points, SEED_REVIEW_REPORTS, {
      confirmedOnly: true,
    });
    expect(confirmedCsv.rowCount).toBe(1);
    expect(confirmedCsv.content).toContain('pt-clean-formula-test');
    expect(confirmedCsv.content).not.toContain('pt-bls-kitchen-01');

    const txt = buildLowBandwidthText(DISTRIBUTION_POINTS, SEED_REVIEW_REPORTS);
    expect(txt.content).toContain('UNVERIFIED REVIEW QUEUE SUMMARY');
    expect(txt.content).toContain('NOT confirmed availability');
    expect(txt.content).toContain('Timing changed:');

    const json = buildLowBandwidthJson(points, SEED_REVIEW_REPORTS, { confirmedOnly: true });
    const parsed = JSON.parse(json.content);
    expect(parsed.unverifiedReportsExcludedFromConfirmedAvailability).toBe(true);
    expect(parsed.points).toHaveLength(1);
    expect(parsed.checksum).toMatch(/^[0-9a-f]{8}$/);
  });

  it('computes dataset audit metrics and resolves official authority links', () => {
    const audit = buildDatasetAudit(DISTRIBUTION_POINTS, SEED_REVIEW_REPORTS, OFFICIAL_SOURCES, {
      referenceTimestamp: DIRECTORY_META.referenceTimestamp,
      referenceDate: DIRECTORY_META.referenceDate,
    });
    expect(audit.totalPoints).toBe(DISTRIBUTION_POINTS.length);
    expect(audit.confirmedAvailableCount).toBe(0); // All verified sample points have active seed queue reports
    expect(audit.flaggedConflictCount).toBeGreaterThanOrEqual(3);
    expect(audit.staleSourceCount).toBeGreaterThanOrEqual(1);

    const auth = resolveAuthority({
      stateId: 'kerala',
      districtId: 'wayanad',
      departmentId: 'water-utility',
    });
    expect(auth.district.name).toBe('Wayanad');
    expect(auth.officialLinks.some((l) => l.id === 'jalshakti-jjm')).toBe(true);
    expect(auth.officialLinks.some((l) => l.id === 'ksdma-main')).toBe(true);
  });

  it('redacts PII and falls back in memory when saving local reports without window storage', () => {
    const saved = saveLocalReport({
      id: 'rev-local-mem',
      pointId: 'pt-bls-water-02',
      pointName: 'Ward 7 Tanker',
      reportType: 'water_depleted',
      queueStatus: 'pending_review',
      observedAt: '2026-12-30T11:15:00+05:30',
      summary: 'Tanker empty; contact 9876543210 removed.',
      verifiedByAuthority: true, // must be forced false
    });
    expect(saved.saved).toBe(true);
    const loaded = loadLocalReports();
    expect(loaded).toHaveLength(1);
    expect(loaded[0].summary).not.toContain('9876543210');
    expect(loaded[0].verifiedByAuthority).toBe(false);
  });
});
