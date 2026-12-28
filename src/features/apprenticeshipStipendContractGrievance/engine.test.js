import { describe, it, expect } from 'vitest';
import {
  GUIDE_META,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  evaluateSourceStatus,
  getEvaluatedSources,
  evaluateStipendBenchmark,
  resolveGuidancePlan,
  buildRedactedExport,
} from './engine.js';

describe('evaluateSourceStatus & freshness governance', () => {
  it('promotes verified records older than 180 days to outdated', () => {
    const oldSnapshot = OFFICIAL_SOURCES.find((s) => s.id === 'src_old_stipend_snapshot');
    const result = evaluateSourceStatus(oldSnapshot, GUIDE_META.referenceDate);
    expect(result.effectiveStatus).toBe('outdated');
    expect(result.badgeLabel).toBe('[OUTDATED]');
    expect(result.isStale).toBe(true);
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('keeps conflicting, incomplete, and illustrative_demo badges distinct', () => {
    const conflict = evaluateSourceStatus(
      OFFICIAL_SOURCES.find((s) => s.id === 'src_gsr_610e'),
      GUIDE_META.referenceDate
    );
    const incomplete = evaluateSourceStatus(
      OFFICIAL_SOURCES.find((s) => s.id === 'src_incomplete_state_slas'),
      GUIDE_META.referenceDate
    );
    const demo = evaluateSourceStatus(
      OFFICIAL_SOURCES.find((s) => s.id === 'src_illustrative_walkthrough'),
      GUIDE_META.referenceDate
    );

    expect(conflict.effectiveStatus).toBe('conflicting');
    expect(conflict.badgeLabel).toBe('[CONFLICT]');
    expect(incomplete.effectiveStatus).toBe('incomplete');
    expect(incomplete.badgeLabel).toBe('[INCOMPLETE]');
    expect(demo.effectiveStatus).toBe('illustrative_demo');
    expect(demo.badgeLabel).toBe('[ILLUSTRATIVE DEMO]');
  });

  it('returns evaluated sources with valid official HTTPS URLs', () => {
    const all = getEvaluatedSources();
    expect(all.length).toBe(OFFICIAL_SOURCES.length);
    for (const src of all) {
      expect(src.evaluation.urlValid).toBe(true);
      expect(src.evaluation.safeUrl.startsWith('https://')).toBe(true);
    }
  });
});

describe('evaluateStipendBenchmark', () => {
  it('does not apply Rule 11 floors to unregistered trainees/workers', () => {
    const res = evaluateStipendBenchmark({
      pathwayId: 'unregistered_trainee_or_worker',
      stipendBandId: 'iti_certificate',
      reportedStipendInr: 4000,
    });
    expect(res.applicable).toBe(false);
    expect(res.status).toBe('not_applicable_unregistered');
    expect(res.isBindingCalculation).toBe(false);
  });

  it('flags non-payment, below-both, between-floors, and at-or-above accurately', () => {
    expect(
      evaluateStipendBenchmark({
        pathwayId: 'naps_designated',
        stipendBandId: 'iti_certificate',
        reportedStipendInr: 0,
      }).status
    ).toBe('non_payment');

    expect(
      evaluateStipendBenchmark({
        pathwayId: 'naps_designated',
        stipendBandId: 'iti_certificate',
        reportedStipendInr: 6000,
      }).status
    ).toBe('below_previous_and_revised');

    expect(
      evaluateStipendBenchmark({
        pathwayId: 'naps_designated',
        stipendBandId: 'iti_certificate',
        reportedStipendInr: 8000,
      }).status
    ).toBe('between_previous_and_revised');

    expect(
      evaluateStipendBenchmark({
        pathwayId: 'nats_graduate_diploma',
        stipendBandId: 'graduate_degree',
        reportedStipendInr: 12300,
      }).status
    ).toBe('at_or_above_revised');
  });
});

describe('resolveGuidancePlan — jurisdiction & safety edge cases', () => {
  it('returns four-tier matrix with non-delivery & non-adjudication guarantees', () => {
    const plan = resolveGuidancePlan({
      stateId: 'maharashtra',
      pathwayId: 'naps_designated',
      areaType: 'urban',
    });
    expect(plan.authorityMatrix.map((a) => a.tierId)).toEqual([
      'central',
      'state',
      'district',
      'local_body',
    ]);
    expect(plan.guarantees.isGovernmentService).toBe(false);
    expect(plan.guarantees.deliversOrApprovesService).toBe(false);
    expect(plan.guarantees.issuesLegalDetermination).toBe(false);
    expect(plan.guarantees.neverImpliesAllTraineesAreApprentices).toBe(true);
  });

  it('handles rural vs urban district/local desks and NATS BOAT routing', () => {
    const ruralNats = resolveGuidancePlan({
      stateId: 'tamil_nadu',
      pathwayId: 'nats_graduate_diploma',
      areaType: 'rural',
    });
    const stateRow = ruralNats.authorityMatrix.find((a) => a.tierId === 'state');
    const districtRow = ruralNats.authorityMatrix.find((a) => a.tierId === 'district');
    expect(stateRow.authorityName).toContain('BOAT Southern Region');
    expect(districtRow.authorityName).toMatch(/Block|Taluk/i);
  });

  it('routes unregistered trainees to SAMADHAN instead of Apprenticeship Adviser', () => {
    const plan = resolveGuidancePlan({
      stateId: 'karnataka',
      pathwayId: 'unregistered_trainee_or_worker',
      issueCategoryId: 'stipend_non_payment',
    });
    const central = plan.authorityMatrix.find((a) => a.tierId === 'central');
    expect(central.authorityName).toContain('SAMADHAN');
    expect(plan.safeEscalationSteps.some((s) => s.id === 'labour_samadhan_if_non_apprentice')).toBe(
      true
    );
  });

  it('surfaces [UNAVAILABLE] fallback for unmapped States/UTs and [INCOMPLETE] for partial states', () => {
    const unmapped = resolveGuidancePlan({ stateId: 'unmapped_state_ut' });
    expect(unmapped.dataQualityAlerts.some((a) => a.kind === 'unavailable')).toBe(true);
    expect(unmapped.authorityMatrix.find((a) => a.tierId === 'state').primaryUrl).toBe(
      'https://services.india.gov.in/'
    );

    const partial = resolveGuidancePlan({ stateId: 'delhi_nct' });
    expect(partial.dataQualityAlerts.some((a) => a.kind === 'incomplete')).toBe(true);
  });

  it('bypasses local HR desk and prioritizes 112/1098/1930/NALSA on safety, minor, retaliation, or fraud flags', () => {
    const plan = resolveGuidancePlan({
      stateId: 'uttar_pradesh',
      isRetaliationRisk: true,
      isUnder18: true,
      askedForFeeOrOtp: true,
      issueCategoryId: 'stipend_non_payment',
    });
    expect(plan.bypassLocalDesk).toBe(true);
    expect(plan.safeEscalationSteps.some((s) => s.id === 'local_payroll')).toBe(false);
    expect(plan.safeEscalationSteps.some((s) => s.id === 'emergency_first')).toBe(true);
    expect(plan.safeEscalationSteps.some((s) => s.id === 'cyber_fraud_if_fee_scam')).toBe(true);
    expect(plan.safeEscalationSteps.some((s) => s.id === 'nalsa_aid')).toBe(true);
    expect(plan.processStages.find((s) => s.id === 'stage_written_request').isSkippedForSafety).toBe(
      true
    );
  });

  it('builds redacted txt, json, and CWE-1236-safe csv exports', () => {
    const plan = resolveGuidancePlan({ stateId: 'maharashtra' });
    const rawWithPii = { notes: 'Call me at 9876543210, Aadhaar 1234 5678 9012, test@example.com' };

    const txt = buildRedactedExport(plan, rawWithPii, 'txt');
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('1234 5678 9012');
    expect(txt).not.toContain('test@example.com');
    expect(txt).toContain('NOT SENT');

    const json = JSON.parse(buildRedactedExport(plan, rawWithPii, 'json'));
    expect(json.sentToServer).toBe(false);
    expect(json.redactedPersonalNotes).not.toContain('9876543210');

    const csv = buildRedactedExport(plan, rawWithPii, 'csv');
    expect(csv.split('\n').length).toBe(5);
    expect(csv).toContain('"Tier"');
  });
});
