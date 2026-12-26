import { describe, expect, it } from 'vitest';
import { INITIAL_RECORDS, REFERENCE_CLOCK_ISO } from './catalog.js';
import {
  buildAccessibleSummaryText,
  buildComparisonRows,
  buildProjectDossiers,
  computeFundingReconciliation,
  computeKpiRollups,
  filterDossiers,
} from './reconciliationEngine.js';

describe('reconciliationEngine', () => {
  it('keeps allocated, released, and utilized distinct and leaves missing stages null', () => {
    const partial = computeFundingReconciliation({
      allocatedAmountLakhs: 180,
      releasedAmountLakhs: 120,
      utilizedAmountLakhs: 86.4,
    });
    expect(partial.unreleasedGapLakhs).toBe(60);
    expect(partial.unutilizedGapLakhs).toBe(33.6);
    expect(partial.releaseRatioPct).toBe(66.67);
    expect(partial.utilizationRatioPct).toBe(72);
    expect(partial.gapInterpretation).toBe('pending_verification_or_timing_lag_not_proof_of_misuse');

    const missing = computeFundingReconciliation({
      allocatedAmountLakhs: 95,
      releasedAmountLakhs: 48,
      utilizedAmountLakhs: null,
    });
    expect(missing.utilizedAmountLakhs).toBeNull();
    expect(missing.unutilizedGapLakhs).toBeNull();
    expect(missing.missingStages).toEqual(['utilized']);
  });

  it('builds chronologically ordered timelines linking all entities', () => {
    const dossiers = buildProjectDossiers(INITIAL_RECORDS, { now: REFERENCE_CLOCK_ISO });
    expect(dossiers.length).toBe(6);

    const pune = dossiers.find((d) => d.programme.id === 'prog-mh-pune-senior-hub');
    expect(pune.sanctioningAuthority.shortCode).toBe('MH-PWD');
    expect(pune.implementingAgency.shortCode).toBe('PUNE-PWD');
    expect(pune.jurisdictionCheck.allMatched).toBe(true);
    expect(pune.timeline[0].stage).toBe('sanction_order');
    expect(pune.timeline[pune.timeline.length - 1].stage).toBe('outcome_claim');
  });

  it('filters, sorts, compares, computes KPIs, and emits accessible summary text', () => {
    const dossiers = buildProjectDossiers(INITIAL_RECORDS, { now: REFERENCE_CLOCK_ISO });
    const mhOnly = filterDossiers(dossiers, { state: 'Maharashtra' });
    expect(mhOnly.length).toBe(1);

    const searchByRef = filterDossiers(dossiers, { query: 'CAG/OBS/2026' });
    expect(searchByRef.length).toBe(1);
    expect(searchByRef[0].programme.id).toBe('prog-up-varanasi-geriatric-clinic');

    const prioritySorted = filterDossiers(dossiers, { sortBy: 'health_priority' });
    expect(prioritySorted[0].health.status).toBe('missing_provenance');

    const rows = buildComparisonRows(dossiers);
    expect(rows.length).toBe(6);

    const kpis = computeKpiRollups(dossiers);
    expect(kpis.totalProgrammes).toBe(6);
    expect(kpis.utilizedReportedCount).toBe(4);
    expect(kpis.openContradictions).toBeGreaterThanOrEqual(2);

    const summary = buildAccessibleSummaryText(mhOnly);
    expect(summary).toContain('NOT proof of misuse');
    expect(summary).toContain('Pune Senior Pensioners Wellness & Service Hub');
  });
});
