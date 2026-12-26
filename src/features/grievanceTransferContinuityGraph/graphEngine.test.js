import { describe, expect, it } from 'vitest';
import { INITIAL_DATASET } from './dataset.js';
import {
  analyzeCaseContinuity,
  computeGraphSummary,
  createUserMaintainedHandoff,
  filterCaseGraphs,
} from './graphEngine.js';

describe('grievanceTransferContinuityGraph engine (#5598)', () => {
  it('computes ownership continuity, duplicate evidence alerts, and inspectable material claims', () => {
    const puneCase = INITIAL_DATASET.caseGraphs.find((c) => c.id === 'case-mh-pune-drain-road');
    const analyzed = analyzeCaseContinuity(puneCase, INITIAL_DATASET);

    expect(analyzed.currentOwnerDepartment.id).toBe('dept-pmc-roads');
    expect(analyzed.duplicateEvidenceAlerts.length).toBe(2);
    expect(analyzed.duplicateEvidenceAlerts.map((a) => a.evidenceId)).toEqual([
      'ev-site-photo',
      'ev-ward-receipt',
    ]);
    expect(analyzed.blockingDependenciesCount).toBe(1);
    expect(analyzed.materialClaims.some((c) => c.claimType.startsWith('Escalation Step'))).toBe(true);
    expect(analyzed.materialClaims.every((c) => Boolean(c.lastVerifiedDate) && Boolean(c.sourceReferenceCode))).toBe(
      true
    );
  });

  it('detects ping-pong transfer loops and cross-jurisdiction boundaries', () => {
    const delhiCase = INITIAL_DATASET.caseGraphs.find((c) => c.id === 'case-dl-mcd-pwd-cross');
    const analyzed = analyzeCaseContinuity(delhiCase, INITIAL_DATASET);

    expect(analyzed.hasPingPongLoop).toBe(true);
    expect(analyzed.hasCrossJurisdictionHandoff).toBe(true);
    expect(analyzed.handoffs[0].boundary.status).toBe('cross_jurisdiction');
  });

  it('surfaces conflicting, stale, and unavailable source states accurately', () => {
    const all = filterCaseGraphs(INITIAL_DATASET, {});
    const conflict = all.find((c) => c.id === 'case-ka-blr-boundary-conflict');
    const stale = all.find((c) => c.id === 'case-up-lko-pension-stale');
    const unavailable = all.find((c) => c.id === 'case-tn-che-water-unavailable');

    expect(conflict.effectiveDataState).toBe('conflicting');
    expect(stale.effectiveDataState).toBe('stale');
    expect(unavailable.effectiveDataState).toBe('unavailable');

    const onlyStale = filterCaseGraphs(INITIAL_DATASET, { dataState: 'stale' });
    expect(onlyStale.map((c) => c.id)).toEqual(['case-up-lko-pension-stale']);
  });

  it('enforces user confirmation, timestamp, PII protection, and duplicate detection when logging handoffs', () => {
    const puneCase = INITIAL_DATASET.caseGraphs.find((c) => c.id === 'case-mh-pune-drain-road');

    const rejectedUnconfirmed = createUserMaintainedHandoff(
      puneCase,
      {
        fromDepartmentId: 'dept-pmc-roads',
        toDepartmentId: 'dept-pmc-drainage',
        transferredAt: '2026-12-26T15:30:00+05:30',
        confirmedByUser: false,
        transferReason: 'Re-check joint trench line',
        acknowledgedRefAlias: 'PMC-DRAIN-990',
        requestedEvidenceIds: ['ev-site-photo'],
      },
      INITIAL_DATASET
    );
    expect(rejectedUnconfirmed.ok).toBe(false);

    const rejectedPiiAlias = createUserMaintainedHandoff(
      puneCase,
      {
        fromDepartmentId: 'dept-pmc-roads',
        toDepartmentId: 'dept-pmc-drainage',
        transferredAt: '2026-12-26T15:30:00+05:30',
        confirmedByUser: true,
        transferReason: 'Re-check joint trench line',
        acknowledgedRefAlias: '9876543210',
        requestedEvidenceIds: ['ev-site-photo'],
      },
      INITIAL_DATASET
    );
    expect(rejectedPiiAlias.ok).toBe(false);

    const valid = createUserMaintainedHandoff(
      puneCase,
      {
        fromDepartmentId: 'dept-pmc-roads',
        toDepartmentId: 'dept-pmc-drainage',
        transferredAt: '2026-12-26T15:30:00+05:30',
        confirmedByUser: true,
        transferReason: 'Contacted desk, phone 9876543210 asked for joint slab sign-off.',
        acknowledgedRefAlias: 'PMC-DRAIN-990',
        requestedEvidenceIds: ['ev-site-photo'],
      },
      INITIAL_DATASET
    );

    expect(valid.ok).toBe(true);
    expect(valid.redactionApplied).toBe(true);
    expect(valid.newEdge.transferReason).toContain('[REDACTED-PHONE]');
    expect(valid.newEdge.transferReason).not.toContain('9876543210');
    expect(valid.duplicateEvidenceFound.length).toBe(1);
    expect(valid.updatedCase.version).toBe('1.3');
  });

  it('computes neutral graph summary KPIs and honors referenceDate options', () => {
    const summary = computeGraphSummary(INITIAL_DATASET);
    expect(summary.totalCases).toBe(5);
    expect(summary.conflictingCases).toBe(1);
    expect(summary.staleCases).toBe(1);
    expect(summary.unavailableSourceCases).toBe(1);

    const tighterThreshold = computeGraphSummary(INITIAL_DATASET, {
      referenceDate: '2026-12-26',
      staleAfterDays: 5,
    });
    expect(tighterThreshold.staleCases).toBeGreaterThan(summary.staleCases);
  });
});
