import { describe, expect, it } from 'vitest';
import { INITIAL_RECORDS } from './dataset.js';
import {
  buildDisposalTimeline,
  buildRetentionExplorerGraph,
  buildScheduleVersionComparisons,
  filterRecordChains,
  resolveJurisdictionBoundary,
} from './explorerEngine.js';

describe('explorerEngine traceability, disposal distinction, unknown schedules & jurisdiction boundaries (#5597)', () => {
  const graph = buildRetentionExplorerGraph(INITIAL_RECORDS, '2026-12-25T12:00:00Z');

  it('traces each known retention rule to official schedules, authority orders, and last-verified dates', () => {
    const darpg = graph.chains.find((c) => c.recordClass.id === 'rc-darpg-establishment');
    expect(darpg.schedule.id).toBe('sched-darpg-catc');
    expect(darpg.authorityOrders[0].orderNumber).toBe('O.M. No. 11013/04/2026-AR&PG');
    expect(darpg.archivalRule.id).toBe('atr-nai-25yr');
    expect(darpg.materialClaims.length).toBeGreaterThanOrEqual(4);
    darpg.materialClaims.forEach((claim) => {
      expect(claim.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(claim.sourceUrl).toMatch(/^https:\/\//);
    });
  });

  it('keeps proposed and completed disposal notices distinct even for the same record class', () => {
    const upTreasury = graph.chains.find((c) => c.recordClass.id === 'rc-up-treasury-vouchers');
    expect(upTreasury.proposedNotices).toHaveLength(1);
    expect(upTreasury.completedNotices).toHaveLength(1);
    expect(upTreasury.proposedNotices[0].disposalStage).toBe('proposed');
    expect(upTreasury.proposedNotices[0].completedDate).toBeNull();
    expect(upTreasury.completedNotices[0].disposalStage).toBe('completed');
    expect(upTreasury.completedNotices[0].completedDate).toBe('2025-11-10');
  });

  it('marks missing schedules explicitly as unknown without inventing retention rules', () => {
    const unknownChain = graph.chains.find((c) => c.recordClass.id === 'rc-pmc-sanitation-logs');
    expect(unknownChain.recordClass.scheduleStatus).toBe('unknown');
    expect(unknownChain.schedule).toBeNull();
    expect(unknownChain.disposalSummaryStage).toBe('unknown');
    expect(unknownChain.materialClaims[0].statement).toMatch(/UNKNOWN/i);
  });

  it('enforces jurisdiction boundaries and withholds out-of-boundary schedules', () => {
    const kaResult = resolveJurisdictionBoundary({ stateCode: 'KA', district: 'Bengaluru' }, graph);
    expect(kaResult.status).toBe('matched_within_boundary');
    expect(kaResult.matchedChains.every((c) => c.jurisdiction.stateCode === 'KA')).toBe(true);
    expect(kaResult.excludedOutOfBoundaryCount).toBe(graph.chains.length - 1);

    const missingState = resolveJurisdictionBoundary({ stateCode: 'KL' }, graph);
    expect(missingState.status).toBe('boundary_not_indexed');
    expect(missingState.matchedChains).toHaveLength(0);
    expect(missingState.excludedOutOfBoundaryCount).toBe(graph.chains.length);
  });

  it('filters across departments, disposal stages, health states, and builds version diffs & timelines', () => {
    const completedOnly = filterRecordChains(graph.chains, { disposalStage: 'completed' });
    expect(completedOnly.map((c) => c.recordClass.id)).toEqual([
      'rc-pmc-building-sanctions',
      'rc-up-treasury-vouchers',
    ]);

    const darpg = graph.chains.find((c) => c.recordClass.id === 'rc-darpg-establishment');
    const diffs = buildScheduleVersionComparisons(darpg.schedule);
    expect(diffs).toHaveLength(2);
    expect(diffs[0].fromVersion).toBe('1.0.0');
    expect(diffs[0].toVersion).toBe('2.0.0');

    const timeline = buildDisposalTimeline(darpg);
    expect(timeline.length).toBeGreaterThanOrEqual(5);
  });
});
