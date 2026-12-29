import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  addDaysIso,
  addMonthsIso,
  addYearsIso,
  buildCorrectionDraft,
  buildRedactedExportJson,
  buildRedactedSummaryText,
  calculateRule7Fee,
  determineCommissionTier,
  evaluateSourceStatus,
  evaluateStatutoryTimelines,
  filterSources,
  getSourceHealthSummary,
  resolveConsumerFilingPlan,
} from './engine.js';

describe('determineCommissionTier & calculateRule7Fee', () => {
  it('routes ordinary disputes accurately across 2021 pecuniary boundaries', () => {
    expect(determineCommissionTier({ considerationPaid: 0 }).tierId).toBe('district');
    expect(determineCommissionTier({ considerationPaid: 5_000_000 }).tierId).toBe('district');
    expect(determineCommissionTier({ considerationPaid: 5_000_001 }).tierId).toBe('state');
    expect(determineCommissionTier({ considerationPaid: 20_000_000 }).tierId).toBe('state');
    expect(determineCommissionTier({ considerationPaid: 20_000_001 }).tierId).toBe('national');
  });

  it('routes unfair contract claims to State (<=10Cr) or National (>10Cr)', () => {
    expect(
      determineCommissionTier({ considerationPaid: 100_000, disputeType: 'unfair_contract' }).tierId,
    ).toBe('state');
    expect(
      determineCommissionTier({ considerationPaid: 100_000_000, disputeType: 'unfair_contract' }).tierId,
    ).toBe('state');
    expect(
      determineCommissionTier({ considerationPaid: 100_000_001, disputeType: 'unfair_contract' }).tierId,
    ).toBe('national');
  });

  it('matches every official Rule 7 fee slab boundary', () => {
    expect(calculateRule7Fee(0).feeInr).toBe(0);
    expect(calculateRule7Fee(500_000).feeInr).toBe(0);
    expect(calculateRule7Fee(500_001).feeInr).toBe(200);
    expect(calculateRule7Fee(1_000_000).feeInr).toBe(200);
    expect(calculateRule7Fee(1_000_001).feeInr).toBe(400);
    expect(calculateRule7Fee(2_000_000).feeInr).toBe(400);
    expect(calculateRule7Fee(2_000_001).feeInr).toBe(1_000);
    expect(calculateRule7Fee(5_000_000).feeInr).toBe(1_000);
    expect(calculateRule7Fee(5_000_001).feeInr).toBe(2_000);
    expect(calculateRule7Fee(10_000_000).feeInr).toBe(2_000);
    expect(calculateRule7Fee(10_000_001).feeInr).toBe(2_500);
    expect(calculateRule7Fee(20_000_000).feeInr).toBe(2_500);
    expect(calculateRule7Fee(20_000_001).feeInr).toBe(3_000);
    expect(calculateRule7Fee(40_000_001).feeInr).toBe(4_000);
    expect(calculateRule7Fee(60_000_001).feeInr).toBe(5_000);
    expect(calculateRule7Fee(80_000_001).feeInr).toBe(6_000);
    expect(calculateRule7Fee(100_000_001).feeInr).toBe(7_500);
    expect(calculateRule7Fee(-1)).toBeNull();
  });
});

describe('resolveConsumerFilingPlan', () => {
  it('propagates state freshness health and warns when compensation exceeds consideration', () => {
    const planUp = resolveConsumerFilingPlan({
      stateId: 'UP',
      disputeType: 'ecommerce_unfair_trade',
      territorialBasisId: 'multiple_op_one_office',
      considerationPaid: '400000',
      compensationClaimed: '7500000',
      referenceDate: '2026-12-29',
    });
    expect(planUp.jurisdictionHealth).toBe('conflicting');
    expect(planUp.jurisdictionHealthBadge).toBe('[CONFLICT]');
    expect(planUp.routingResult.tierId).toBe('district');
    expect(planUp.feeSlab.feeInr).toBe(0);
    expect(planUp.cautions.some((c) => /Compensation claimed/i.test(c))).toBe(true);
    expect(planUp.cautions.some((c) => /Section 34\(2\)\(b\)/i.test(c))).toBe(true);
    expect(planUp.checklist.some((i) => i.id === 'ev-ecom-screenshots')).toBe(true);

    const planGa = resolveConsumerFilingPlan({ stateId: 'GA', referenceDate: '2026-12-29' });
    expect(planGa.jurisdictionHealth).toBe('outdated');

    const planOther = resolveConsumerFilingPlan({ stateId: 'OTHER', referenceDate: '2026-12-29' });
    expect(planOther.jurisdictionHealth).toBe('incomplete');
  });

  it('adds unfair-contract starting-tier warning for claims <= ₹50 lakh', () => {
    const plan = resolveConsumerFilingPlan({
      disputeType: 'unfair_contract',
      considerationPaid: '250000',
    });
    expect(plan.routingResult.tierId).toBe('state');
    expect(plan.cautions.some((c) => /Unfair contract claims start directly/i.test(c))).toBe(true);
  });

  it('returns validation failure on negative or malformed rupee amounts', () => {
    const plan = resolveConsumerFilingPlan({ considerationPaid: '-500' });
    expect(plan.amountValidation.valid).toBe(false);
    expect(plan.routingResult).toBeNull();
  });
});

describe('freshness & source registry helpers', () => {
  it('promotes verified records older than 180 days to outdated', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'src-goa-outdated-notice');
    const ev = evaluateSourceStatus(src, '2026-12-29');
    expect(ev.effectiveState).toBe('outdated');
    expect(ev.badge).toBe('[OUTDATED]');
    expect(ev.ageDays).toBeGreaterThan(180);
  });

  it('summarizes and filters official vs illustrative records accurately', () => {
    const summary = getSourceHealthSummary(OFFICIAL_SOURCES, '2026-12-29');
    expect(summary.total).toBe(OFFICIAL_SOURCES.length);
    expect(summary.conflicting).toBeGreaterThanOrEqual(1);
    expect(summary.incomplete).toBeGreaterThanOrEqual(1);
    expect(summary.unavailable).toBeGreaterThanOrEqual(1);
    expect(summary.illustrative).toBeGreaterThanOrEqual(1);

    const demos = filterSources({ kind: 'illustrative_demo', referenceDate: '2026-12-29' });
    expect(demos.length).toBeGreaterThanOrEqual(1);
    expect(demos.every((d) => d.evaluation.isDemo)).toBe(true);
    expect(filterSources({ query: 'zzz-does-not-exist' })).toHaveLength(0);
  });
});

describe('statutory timeline estimator & date helpers', () => {
  it('handles leap-year clamping and computes exact Section 38, 41, 51, 69 milestones', () => {
    expect(addYearsIso('2024-02-29', 2)).toBe('2026-02-28');
    expect(addMonthsIso('2026-01-31', 3)).toBe('2026-04-30');
    expect(addDaysIso('2026-10-01', 21)).toBe('2026-10-22');

    const resDistrict = evaluateStatutoryTimelines({
      causeOfActionDate: '2024-01-01',
      admissionDate: '2026-10-01',
      noticeReceivedDate: '2026-10-15',
      orderDate: '2026-12-01',
      commissionTier: 'district',
      requiresTesting: true,
      referenceDate: '2026-12-29',
    });
    expect(resDistrict.ok).toBe(true);
    const limitation = resDistrict.milestones.find((m) => m.id === 'ms-limitation');
    expect(limitation.status).toBe('expired');
    const dispatch = resDistrict.milestones.find((m) => m.id === 'ms-notice-dispatch');
    expect(dispatch.date).toBe('2026-10-22');
    const reply45 = resDistrict.milestones.find((m) => m.id === 'ms-written-version-45');
    expect(reply45.date).toBe('2026-11-29');
    const disposal = resDistrict.milestones.find((m) => m.id === 'ms-disposal-target');
    expect(disposal.label).toContain('5 months');
    const appealDistrict = resDistrict.milestones.find((m) => m.id === 'ms-appeal');
    expect(appealDistrict.date).toBe('2027-01-15');

    const resState = evaluateStatutoryTimelines({
      orderDate: '2026-12-01',
      commissionTier: 'state',
      referenceDate: '2026-12-29',
    });
    expect(resState.milestones[0].date).toBe('2026-12-31');
    expect(resState.milestones[0].status).toBe('soon');
  });

  it('rejects empty dates, invalid dates, and notice earlier than admission', () => {
    expect(evaluateStatutoryTimelines({}).ok).toBe(false);
    expect(evaluateStatutoryTimelines({ causeOfActionDate: '2025-13-40' }).ok).toBe(false);
    expect(
      evaluateStatutoryTimelines({ admissionDate: '2026-11-10', noticeReceivedDate: '2026-11-01' }).ok,
    ).toBe(false);
  });
});

describe('correction drafts & redacted exports', () => {
  it('blocks PII in correction drafts and produces clean redacted exports', () => {
    const blocked = buildCorrectionDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      summary: 'My phone is 9876543210 and my case is CC-2026-12345.',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.sensitiveCategories.length).toBeGreaterThanOrEqual(1);

    const allowed = buildCorrectionDraft(
      {
        issueType: 'fee_schedule_change',
        geography: 'Delhi SCDRC',
        officialUrl: 'https://e-jagriti.gov.in/?token=abc',
        summary: 'Updated official e-Jagriti payment instruction link published in registry circular.',
      },
      '2026-12-29',
    );
    expect(allowed.ok).toBe(true);
    expect(allowed.draft.officialUrl).toBe('https://e-jagriti.gov.in/');

    const plan = resolveConsumerFilingPlan({ considerationPaid: '300000' });
    const txt = buildRedactedSummaryText(plan, ['ev-payment-proof'], 'Call 9876543210');
    expect(txt).toContain('[REDACTED_PHONE]');
    expect(txt).not.toContain('9876543210');

    const json = JSON.parse(
      buildRedactedExportJson(
        {
          stateId: 'IN',
          disputeType: 'defective_goods',
          considerationPaid: '300000',
          checkedIds: ['ev-payment-proof'],
          personalNote: 'Case CC-2026-99999 with john@example.com',
          invoicePdf: 'should-be-dropped',
        },
        plan,
      ),
    );
    expect(json.selection.personalNote).toContain('[REDACTED_EMAIL]');
    expect(json.selection.personalNote).toContain('[REDACTED_CASE_REF]');
    expect(json.selection.invoicePdf).toBeUndefined();
  });
});
