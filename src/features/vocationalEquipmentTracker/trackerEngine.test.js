import { describe, expect, it } from 'vitest';
import {
  REFERENCE_AUDIT_DATE,
  SEED_AUTHORITIES,
  SEED_DOCUMENTS,
  SEED_LOCATIONS,
  SEED_PROJECTS,
  SEED_PROJECT_HISTORY,
  SEED_PUBLIC_SUBMISSIONS,
  SEED_SERVICES,
  SEED_STATUSES,
} from './catalog.js';
import {
  buildEnrichedProjects,
  buildProjectTimeline,
  buildVersionHistoryDiffs,
  computeSummaryMetrics,
  filterProjects,
  runTraceabilityAudit,
} from './trackerEngine.js';

function getEnriched() {
  return buildEnrichedProjects({
    authorities: SEED_AUTHORITIES,
    services: SEED_SERVICES,
    locations: SEED_LOCATIONS,
    projects: SEED_PROJECTS,
    documents: SEED_DOCUMENTS,
    statuses: SEED_STATUSES,
    referenceDate: REFERENCE_AUDIT_DATE,
  });
}

describe('vocationalEquipmentTracker/trackerEngine', () => {
  it('keeps procurement status distinct from operational availability and flags gap packages', () => {
    const enriched = getEnriched();
    const nashik = enriched.find((p) => p.id === 'proj-ev-nashik-01');
    expect(nashik.procurementStatus).toBe('delivered');
    expect(nashik.operationalStatus).toBe('installation_pending_cert');
    expect(nashik.isProcuredNotOperational).toBe(true);

    const pune = enriched.find((p) => p.id === 'proj-cnc-pune-01');
    expect(pune.procurementStatus).toBe('delivered');
    expect(pune.operationalStatus).toBe('commissioned_available');
    expect(pune.isProcuredNotOperational).toBe(false);
  });

  it('filters across search text, state, source health, and procured-not-operational gap', () => {
    const enriched = getEnriched();
    expect(filterProjects(enriched, { state: 'Tamil Nadu' })).toHaveLength(2);
    expect(filterProjects(enriched, { sourceHealth: 'stale' }).map((p) => p.id)).toEqual(['proj-weld-hubballi-01']);
    expect(filterProjects(enriched, { sourceHealth: 'conflicting' }).map((p) => p.id)).toEqual(['proj-solar-guindy-01']);
    expect(filterProjects(enriched, { onlyGap: true }).map((p) => p.id).sort()).toEqual([
      'proj-cnc-pune-02',
      'proj-ev-nashik-01',
    ]);
    expect(filterProjects(enriched, { query: 'ITI-GUINDY/LAB/2026/44' }).map((p) => p.id)).toEqual([
      'proj-solar-guindy-01',
    ]);
  });

  it('builds chronological linked timelines and revision diffs', () => {
    const enriched = getEnriched();
    const pune = enriched.find((p) => p.id === 'proj-cnc-pune-01');
    const timeline = buildProjectTimeline(pune);
    expect(timeline.length).toBe(6);
    expect(timeline[0].documentType).toBe('procurement_award');
    expect(timeline[timeline.length - 1].documentType).toBe('lab_availability_notice');

    const diffs = buildVersionHistoryDiffs(pune, SEED_PROJECT_HISTORY['proj-cnc-pune-01']);
    expect(diffs).toHaveLength(1);
    expect(diffs[0].fromRevision).toBe('1.0.0');
    expect(diffs[0].toRevision).toBe('1.1.0');
    expect(diffs[0].changes.some((c) => c.field === 'operationalStatus')).toBe(true);
  });

  it('computes summary counts and verifies 100% traceability for seed official packages', () => {
    const enriched = getEnriched();
    const summary = computeSummaryMetrics(enriched, SEED_PUBLIC_SUBMISSIONS);
    expect(summary.totalPackages).toBe(7);
    expect(summary.procuredNotOperationalCount).toBe(2);
    expect(summary.conflictingCount).toBe(1);
    expect(summary.staleCount).toBe(1);
    expect(summary.unavailableCount).toBe(1);
    expect(summary.reviewWarningCount).toBe(1);

    const audit = runTraceabilityAudit(enriched);
    expect(audit.traceableCount).toBe(enriched.length);
    expect(audit.gapCount).toBe(0);
  });
});
