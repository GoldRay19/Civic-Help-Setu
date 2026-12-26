import { describe, expect, it } from 'vitest';
import { DEFAULT_AS_OF, INITIAL_RECORDS } from './catalog.js';
import {
  addCalendarMonthsIso,
  buildLowBandwidthProjectBrief,
  buildProjectDisclosureGraph,
  buildProjectTimeline,
  filterWorkOrderNodes,
} from './explorerEngine.js';

describe('explorerEngine: contract facts vs derived timelines, missing CC neutrality, and filtering', () => {
  it('adds calendar months deterministically for derived DLP end dates', () => {
    expect(addCalendarMonthsIso('2025-03-01', 18)).toBe('2026-09-01');
    expect(addCalendarMonthsIso('2026-01-31', 1)).toBe('2026-02-28');
  });

  it('keeps contract facts separate from derived timelines and never treats missing CCs as irregularity', () => {
    const graph = buildProjectDisclosureGraph(INITIAL_RECORDS, DEFAULT_AS_OF);

    // Case 1: PMC Ward 12 has contractualDlpEndDate = null, so derived engine computes 2029-03-10
    const pmcNode = graph.nodes.find((n) => n.workOrder.id === 'wo-pmc-ward12-road');
    expect(pmcNode.derivedTimeline.isOfficialFact).toBe(false);
    expect(pmcNode.derivedTimeline.computedDlpEndDate).toBe('2029-03-10');
    expect(pmcNode.derivedTimeline.daysRemainingInDlp).toBeGreaterThan(0);

    // Case 3: JDA Zone 4 has missing CC; derived DLP must stay null with explicit neutral notice
    const jdaNode = graph.nodes.find((n) => n.workOrder.id === 'wo-jda-zone4-culvert');
    expect(jdaNode.workOrder.completionCertificateStatus).toBe('not_issued');
    expect(jdaNode.derivedTimeline.computedDlpEndDate).toBeNull();
    expect(jdaNode.derivedTimeline.missingCertificateNeutralNote).toMatch(
      /not proof of irregularity/i
    );

    // Case 2: BBMP Ward 85 has conflicting DLP clauses; derived calculation is withheld
    const bbmpNode = graph.nodes.find((n) => n.workOrder.id === 'wo-bbmp-ward85-drain');
    expect(bbmpNode.derivedTimeline.derivedDlpState).toBe('conflicting_inputs');
    expect(bbmpNode.derivedTimeline.computedDlpEndDate).toBeNull();

    // Case 5: LMC Ward 19 source unavailable; derived calculation is withheld
    const lmcNode = graph.nodes.find((n) => n.workOrder.id === 'wo-lmc-ward19-building');
    expect(lmcNode.derivedTimeline.derivedDlpState).toBe('source_unavailable');
    expect(lmcNode.derivedTimeline.computedDlpEndDate).toBeNull();
  });

  it('flags cross-jurisdiction handover mismatches while allowing verified PWD-to-ULB handovers', () => {
    const graph = buildProjectDisclosureGraph(INITIAL_RECORDS, DEFAULT_AS_OF);

    const pwdNode = graph.nodes.find((n) => n.workOrder.id === 'wo-pwd-pmc-corridor-handover');
    expect(pwdNode.jurisdictionCheck.hasMismatch).toBe(false);
    expect(pwdNode.jurisdictionCheck.handoverBoundaries[0].boundaryStatus).toBe(
      'inter_agency_handover'
    );

    const bbmpNode = graph.nodes.find((n) => n.workOrder.id === 'wo-bbmp-ward85-drain');
    expect(bbmpNode.jurisdictionCheck.hasMismatch).toBe(true);
  });

  it('builds chronological provenance-aware project timelines and low-bandwidth briefs', () => {
    const graph = buildProjectDisclosureGraph(INITIAL_RECORDS, DEFAULT_AS_OF);
    const pmcNode = graph.nodes.find((n) => n.workOrder.id === 'wo-pmc-ward12-road');
    const timeline = buildProjectTimeline(pmcNode);

    expect(timeline.some((e) => e.kind === 'work_order_award')).toBe(true);
    expect(timeline.some((e) => e.kind === 'completion_certificate')).toBe(true);
    expect(timeline.some((e) => e.kind === 'inspection_record')).toBe(true);
    expect(timeline.some((e) => e.kind === 'defect_liability_clause')).toBe(true);
    expect(timeline.some((e) => e.kind === 'maintenance_handover')).toBe(true);
    expect(timeline.some((e) => e.kind === 'derived_dlp_window' && e.isOfficialFact === false)).toBe(
      true
    );
    expect(timeline.some((e) => e.kind === 'archived_revision')).toBe(true);

    const brief = buildLowBandwidthProjectBrief(pmcNode);
    expect(brief).toContain('PMC/RD/2025/114');
    expect(brief).toContain('DERIVED DLP ESTIMATE (NON-OFFICIAL)');
    expect(brief).toContain('no legal determination');
  });

  it('filters work orders by query, state, CC status, and source health', () => {
    const graph = buildProjectDisclosureGraph(INITIAL_RECORDS, DEFAULT_AS_OF);
    expect(filterWorkOrderNodes(graph.nodes, { state: 'Rajasthan' })).toHaveLength(1);
    expect(filterWorkOrderNodes(graph.nodes, { healthStatus: 'stale' })).toHaveLength(1);
    expect(filterWorkOrderNodes(graph.nodes, { ccStatus: 'not_issued' })).toHaveLength(1);
    expect(filterWorkOrderNodes(graph.nodes, { query: 'Doddanekundi' })).toHaveLength(1);
  });
});
