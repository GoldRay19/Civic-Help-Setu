import { describe, expect, it } from 'vitest';
import { DISTRICT_HEALTH_REFERRAL_SEED } from './dataset.js';
import {
  buildDiagnosticComparisonRows,
  buildDirectoryTimeline,
  buildEnrichedDirectory,
  buildSummaryMetrics,
  getFilterOptions,
  searchAndFilterDirectory,
} from './networkEngine.js';
import { HEALTH_STATUSES, PROVENANCE_TYPES } from './models.js';

describe('districtHealthReferralNetwork networkEngine', () => {
  it('enriches records with provenance, health status, and ordered pathway steps', () => {
    const enriched = buildEnrichedDirectory(DISTRICT_HEALTH_REFERRAL_SEED);
    expect(enriched.derivedProvenance).toBe(PROVENANCE_TYPES.DERIVED);
    expect(enriched.conflicts.length).toBeGreaterThan(0);

    const mchRoute = enriched.referralRoutes.find((r) => r.id === 'route-mh-mch-01');
    expect(mchRoute.resolvedSteps.map((s) => s.order)).toEqual([1, 2, 3]);
    expect(mchRoute.sourceDocument.sourceUrl).toMatch(/^https:\/\//);
    expect(mchRoute.health.status).toBe(HEALTH_STATUSES.HEALTHY);
  });

  it('filters by state, district, search text, role, and health status', () => {
    const enriched = buildEnrichedDirectory(DISTRICT_HEALTH_REFERRAL_SEED);
    const opts = getFilterOptions(DISTRICT_HEALTH_REFERRAL_SEED);
    expect(opts.states).toEqual(['Karnataka', 'Maharashtra']);

    const kaOnly = searchAndFilterDirectory(enriched, { state: 'Karnataka' });
    expect(kaOnly.referralRoutes.length).toBe(1);
    expect(kaOnly.referralRoutes[0].id).toBe('route-ka-ncd-01');

    const staleOnly = searchAndFilterDirectory(enriched, { healthStatus: HEALTH_STATUSES.STALE });
    expect(staleOnly.diagnosticServices.some((d) => d.id === 'diag-mh-maval-usg')).toBe(true);

    const byQuery = searchAndFilterDirectory(enriched, { query: 'CBNAAT' });
    expect(byQuery.diagnosticServices.some((d) => d.id === 'diag-mh-cbnaat')).toBe(true);
  });

  it('builds reverse-chronological timelines, comparison rows, and summary metrics', () => {
    const enriched = buildEnrichedDirectory(DISTRICT_HEALTH_REFERRAL_SEED);
    const timeline = buildDirectoryTimeline(DISTRICT_HEALTH_REFERRAL_SEED);
    expect(timeline.length).toBeGreaterThan(5);
    for (let i = 1; i < timeline.length; i += 1) {
      expect(new Date(timeline[i - 1].timestamp).getTime()).toBeGreaterThanOrEqual(
        new Date(timeline[i].timestamp).getTime(),
      );
    }

    const rows = buildDiagnosticComparisonRows(enriched.diagnosticServices, [
      'diag-mh-cbnaat',
      'diag-mh-maval-usg',
    ]);
    expect(rows).toHaveLength(2);
    expect(rows[0].sourceUrl).toMatch(/^https:\/\//);

    const metrics = buildSummaryMetrics(DISTRICT_HEALTH_REFERRAL_SEED, enriched);
    expect(metrics.openConflicts).toBeGreaterThanOrEqual(1);
    expect(metrics.staleCount).toBeGreaterThanOrEqual(1);
    expect(metrics.missingProvenanceCount).toBeGreaterThanOrEqual(1);
  });
});
