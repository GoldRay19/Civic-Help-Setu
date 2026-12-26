import { describe, expect, it } from 'vitest';
import {
  REFERENCE_AS_OF,
  getInitialCorrectionQueue,
  getInitialNotices,
  getInitialStations,
} from './catalog.js';
import {
  buildDerivedExplorerView,
  buildPrintableComparisonSummary,
  filterEnrichedStations,
  resolveStationAvailability,
} from './explorerEngine.js';
import { AVAILABILITY_STATUSES, FRESHNESS_STATUSES } from './schemas.js';

describe('evChargingStationExplorer engine (#5508)', () => {
  const stations = getInitialStations();
  const notices = getInitialNotices();
  const corrections = getInitialCorrectionQueue();
  const derived = buildDerivedExplorerView(stations, notices, corrections, {
    asOf: REFERENCE_AS_OF,
  });

  it('covers tariff revisions with effective dates, prior rates, and upcoming scheduled revisions', () => {
    const cp = derived.stations.find((s) => s.id === 'st_delhi_cp_eesl_01');
    expect(cp.tariffEffectiveDate).toBe('2026-10-01');
    expect(cp.tariff.previousRatePerKwh).toBe(13.2);
    expect(cp.activeTariffRevisions.length).toBe(1);

    const hyd = derived.stations.find((s) => s.id === 'st_hyd_hitec_01');
    expect(hyd.upcomingNotices.some((n) => n.noticeType === 'tariff_revision')).toBe(true);
  });

  it('supports filtering across multiple connector standards and minimum power ratings', () => {
    const chademo = filterEnrichedStations(derived.stations, { connector: 'CHAdeMO' });
    expect(chademo.map((s) => s.id)).toEqual(['st_blr_indiranagar_01']);

    const leccs = filterEnrichedStations(derived.stations, { connector: 'LECCS' });
    expect(leccs.map((s) => s.id)).toEqual(['st_blr_indiranagar_01', 'st_hyd_hitec_01']);

    const ultraFast = filterEnrichedStations(derived.stations, { minPowerKw: 100 });
    expect(ultraFast.map((s) => s.id)).toEqual(['st_mum_bkc_01', 'st_hyd_hitec_01']);
  });

  it('flags temporary outages and feed conflicts during active temporary_closure or maintenance notices', () => {
    const mumbai = derived.stations.find((s) => s.id === 'st_mum_bkc_01');
    expect(mumbai.availability.status).toBe(AVAILABILITY_STATUSES.FEED_CONFLICT);
    expect(mumbai.availability.canShowLiveCounts).toBe(false);
    expect(mumbai.freshness.status).toBe(FRESHNESS_STATUSES.CONFLICTING);

    // Without conflicting feed, active closure shows TEMPORARY_CLOSURE
    const closedOnly = resolveStationAvailability(
      { ...mumbai, operatorFeed: null },
      mumbai.notices,
      new Date(REFERENCE_AS_OF).getTime()
    );
    expect(closedOnly.status).toBe(AVAILABILITY_STATUSES.TEMPORARY_CLOSURE);
    expect(closedOnly.canShowLiveCounts).toBe(false);

    const pune = derived.stations.find((s) => s.id === 'st_pune_shivaji_01');
    expect(pune.availability.status).toBe(AVAILABILITY_STATUSES.MAINTENANCE_LIMITED);
    expect(pune.availability.canShowLiveCounts).toBe(false);
  });

  it('handles stations with full, partial, and unlisted accessibility data without assuming unknown fields', () => {
    const cp = derived.stations.find((s) => s.id === 'st_delhi_cp_eesl_01');
    expect(cp.accessibility.coverageStatus).toBe('full');
    expect(cp.accessibility.confirmedCount).toBe(5);

    const blr = derived.stations.find((s) => s.id === 'st_blr_indiranagar_01');
    expect(blr.accessibility.coverageStatus).toBe('partial');
    expect(blr.accessibility.confirmedCount).toBe(2);
    expect(blr.accessibility.staleCount).toBe(1);
    expect(blr.accessibility.missingCount).toBe(2);
    expect(
      blr.accessibility.details.find((d) => d.key === 'tactileOrAudioGuidance').text
    ).toBe('Not known');

    const hyd = derived.stations.find((s) => s.id === 'st_hyd_hitec_01');
    expect(hyd.accessibility.coverageStatus).toBe('unlisted');
    expect(hyd.accessibility.missingCount).toBe(5);
  });

  it('flags duplicate station names both within same locality and across distinct jurisdictions', () => {
    const cpMain = derived.stations.find((s) => s.id === 'st_delhi_cp_eesl_01');
    const cpDup = derived.stations.find((s) => s.id === 'st_delhi_cp_ndmc_dup_02');
    expect(cpMain.duplicateFlags.isCoLocatedDuplicate).toBe(true);
    expect(cpDup.duplicateFlags.isCoLocatedDuplicate).toBe(true);
    expect(cpDup.freshness.status).toBe(FRESHNESS_STATUSES.CONFLICTING);

    const blr = derived.stations.find((s) => s.id === 'st_blr_indiranagar_01');
    const mum = derived.stations.find((s) => s.id === 'st_mum_bkc_01');
    expect(blr.duplicateFlags.hasDuplicateName).toBe(true);
    expect(blr.duplicateFlags.isCoLocatedDuplicate).toBe(false);
    expect(mum.duplicateFlags.hasDuplicateName).toBe(true);
  });

  it('refuses to imply real-time availability for stale, future, or missing operator feeds and keeps community reports separate', () => {
    const cp = derived.stations.find((s) => s.id === 'st_delhi_cp_eesl_01');
    expect(cp.availability.status).toBe(AVAILABILITY_STATUSES.LIVE_CONFIRMED);
    expect(cp.availability.canShowLiveCounts).toBe(true);
    expect(cp.availability.available).toBe(3);
    expect(cp.observations.reports).toBe(2);
    expect(cp.observations.label).toContain('not confirmed by the operator');

    const blr = derived.stations.find((s) => s.id === 'st_blr_indiranagar_01');
    expect(blr.availability.status).toBe(AVAILABILITY_STATUSES.STALE_FEED);
    expect(blr.availability.canShowLiveCounts).toBe(false);
    expect(blr.availability).not.toHaveProperty('available');
    expect(blr.freshness.status).toBe(FRESHNESS_STATUSES.STALE);

    // Future feed timestamp must also be rejected
    const futureFeedResult = resolveStationAvailability(
      {
        ...cp,
        operatorFeed: { updatedAt: '2026-12-26T10:30:00Z', available: 5, total: 5 },
      },
      [],
      new Date(REFERENCE_AS_OF).getTime()
    );
    expect(futureFeedResult.canShowLiveCounts).toBe(false);
    expect(futureFeedResult.status).toBe(AVAILABILITY_STATUSES.STALE_FEED);
  });

  it('builds printable comparison summary with operator, jurisdiction, source URL, tariff effective date, last verification, and billing disclaimer', () => {
    const selected = derived.stations.slice(0, 2);
    const summary = buildPrintableComparisonSummary(selected, { asOf: REFERENCE_AS_OF });

    expect(summary).toContain('GST/taxes, parking charges');
    expect(summary).toContain('Real-time charger availability is never inferred');
    expect(summary).toContain('does not collect payment credentials, vehicle registration numbers');
    expect(summary).toContain('EESL Public Charge');
    expect(summary).toContain('https://evyatra.beeindia.gov.in/');
    expect(summary).toContain('2026-10-01');
    expect(summary).toContain('2026-12-20');
  });
});
