import { describe, expect, it } from 'vitest';
import {
  CATALOG_METADATA,
  RECEIPT_CHECKLIST_ITEMS,
  STATE_CONFIGS,
} from './catalog.js';
import {
  buildSafeSummaryExport,
  daysBetween,
  evaluatePortalAvailability,
  evaluateQualityRecord,
  evaluateTokenStatus,
  reconcilePayment,
  resolveProcurementPlan,
} from './engine.js';

const REF_DATE = '2026-12-30';

describe('crop procurement tracker engine', () => {
  it('never claims real-time procurement status across metadata and catalog portals', () => {
    expect(CATALOG_METADATA.liveIntegrationAvailable).toBe(false);
    expect(CATALOG_METADATA.claimsRealTimeStatus).toBe(false);
    for (const state of STATE_CONFIGS) {
      expect(state.liveIntegration).toBe(false);
      expect(state.manualVerificationOnly).toBe(true);
    }
  });

  it('configures state, season, and crop and flags season mismatch', () => {
    const plan = resolveProcurementPlan({
      stateCode: 'MP',
      seasonId: 'rabi',
      cropId: 'paddy',
      referenceDate: REF_DATE,
    });
    expect(plan.stateConfig.name).toBe('Madhya Pradesh');
    expect(plan.stateConfig.portalName).toBe('MP e-Uparjan');
    expect(plan.seasonConfig.id).toBe('rabi');
    expect(plan.cropMatchesSeason).toBe(false);
    expect(plan.receiptChecklist.length).toBe(RECEIPT_CHECKLIST_ITEMS.length);
  });

  it('calculates date difference deterministically', () => {
    expect(daysBetween('2026-12-20', '2026-12-30')).toBe(10);
    expect(daysBetween('invalid', '2026-12-30')).toBeNull();
  });

  describe('cancelled tokens', () => {
    it('flags centre-cancelled tokens for re-booking and escalation with evidence', () => {
      const result = evaluateTokenStatus({
        tokenStatus: 'cancelled_by_centre',
        slotDate: '2026-12-28',
        referenceDate: REF_DATE,
        cancellationReason: 'Warehouse full',
      });
      expect(result.isCancelled).toBe(true);
      expect(result.requiresRebooking).toBe(true);
      expect(result.escalationRecommended).toBe(true);
      expect(result.reasonRecorded).toBe('Warehouse full');
      expect(result.requiredEvidence.length).toBeGreaterThanOrEqual(2);
    });

    it('flags portal-cancelled tokens with district escalation guidance', () => {
      const result = evaluateTokenStatus({
        tokenStatus: 'cancelled_by_portal',
        referenceDate: REF_DATE,
        portalStatus: 'unavailable',
      });
      expect(result.isCancelled).toBe(true);
      expect(result.escalationRecommended).toBe(true);
      expect(result.nextSteps.some((s) => s.toLowerCase().includes('district nodal'))).toBe(true);
    });

    it('treats voluntary farmer cancellation as re-bookable without forced escalation', () => {
      const result = evaluateTokenStatus({
        tokenStatus: 'cancelled_by_farmer',
        referenceDate: REF_DATE,
      });
      expect(result.isCancelled).toBe(true);
      expect(result.requiresRebooking).toBe(true);
      expect(result.escalationRecommended).toBe(false);
    });

    it('escalates expired token when portal service is unavailable', () => {
      const result = evaluateTokenStatus({
        tokenStatus: 'expired',
        slotDate: '2026-12-25',
        referenceDate: REF_DATE,
        portalStatus: 'unavailable',
      });
      expect(result.isExpired).toBe(true);
      expect(result.escalationRecommended).toBe(true);
      expect(result.requiredEvidence.some((e) => e.toLowerCase().includes('outage'))).toBe(true);
    });

    it('flags overdue active token when slot date is before reference date', () => {
      const result = evaluateTokenStatus({
        tokenStatus: 'active',
        slotDate: '2026-12-24',
        referenceDate: REF_DATE,
      });
      expect(result.overdueActiveSlot).toBe(true);
      expect(result.requiresRebooking).toBe(true);
    });
  });

  describe('quality assessment records', () => {
    it('flags verbal-only deductions and missing slips as dispute triggers', () => {
      const result = evaluateQualityRecord({
        qualityStatus: 'deduction_verbal_only',
        hasWeighmentSlip: false,
        hasQualitySlip: false,
        hasSignedBill: false,
      });
      expect(result.disputeRecommended).toBe(true);
      expect(result.issues.length).toBeGreaterThanOrEqual(3);
    });

    it('reports complete record when all quality and weighment flags are checked', () => {
      const result = evaluateQualityRecord({
        qualityStatus: 'accepted_faq',
        hasWeighmentSlip: true,
        hasQualitySlip: true,
        hasSignedBill: true,
      });
      expect(result.disputeRecommended).toBe(false);
      expect(result.issues).toEqual([]);
    });
  });

  describe('payment mismatch and delays', () => {
    const haryana = STATE_CONFIGS.find((s) => s.code === 'HR');

    it('detects short payment mismatch and computes exact shortfall', () => {
      const result = reconcilePayment(
        {
          paymentStatus: 'partially_paid',
          procurementDate: '2026-12-20',
          acceptedQuintals: '20',
          ratePerQuintal: '2500',
          authorizedDeductions: '500',
          receivedAmount: '45000',
        },
        haryana,
        REF_DATE,
      );
      expect(result.code).toBe('short_paid');
      expect(result.hasMismatch).toBe(true);
      expect(result.isDelayed).toBe(true);
      expect(result.grossExpected).toBe(50000);
      expect(result.netExpected).toBe(49500);
      expect(result.shortfallAmount).toBe(4500);
      expect(result.escalationRecommended).toBe(true);
      expect(result.liveIntegrationAvailable).toBe(false);
    });

    it('detects short payment even when user selected paid_in_full', () => {
      const result = reconcilePayment(
        {
          paymentStatus: 'paid_in_full',
          procurementDate: '2026-12-28',
          acceptedQuintals: '10',
          ratePerQuintal: '2400',
          authorizedDeductions: '0',
          receivedAmount: '22000',
        },
        haryana,
        REF_DATE,
      );
      expect(result.code).toBe('short_paid');
      expect(result.hasMismatch).toBe(true);
      expect(result.shortfallAmount).toBe(2000);
    });

    it('confirms exact match within rounding tolerance without mismatch flag', () => {
      const result = reconcilePayment(
        {
          paymentStatus: 'paid_in_full',
          procurementDate: '2026-12-28',
          acceptedQuintals: '10',
          ratePerQuintal: '2400',
          authorizedDeductions: '200',
          receivedAmount: '23800',
        },
        haryana,
        REF_DATE,
      );
      expect(result.code).toBe('exact_match');
      expect(result.hasMismatch).toBe(false);
      expect(result.isDelayed).toBe(false);
    });

    it('flags overpayment variance for verification', () => {
      const result = reconcilePayment(
        {
          paymentStatus: 'paid_in_full',
          procurementDate: '2026-12-28',
          acceptedQuintals: '10',
          ratePerQuintal: '2000',
          authorizedDeductions: '0',
          receivedAmount: '21500',
        },
        haryana,
        REF_DATE,
      );
      expect(result.code).toBe('over_paid_verify');
      expect(result.hasMismatch).toBe(true);
      expect(result.overpaymentAmount).toBe(1500);
    });

    it('flags dbt_failed_bounced and account_mismatch as payment mismatch requiring escalation', () => {
      const bounced = reconcilePayment(
        {
          paymentStatus: 'dbt_failed_bounced',
          procurementDate: '2026-12-20',
          acceptedQuintals: '10',
          ratePerQuintal: '2000',
          receivedAmount: '0',
        },
        haryana,
        REF_DATE,
      );
      expect(bounced.code).toBe('dbt_failed_bounced');
      expect(bounced.hasMismatch).toBe(true);
      expect(bounced.shortfallAmount).toBe(20000);
      expect(bounced.escalationRecommended).toBe(true);

      const acctMismatch = reconcilePayment(
        {
          paymentStatus: 'account_mismatch',
          procurementDate: '2026-12-20',
          acceptedQuintals: '5',
          ratePerQuintal: '2000',
          receivedAmount: '0',
        },
        haryana,
        REF_DATE,
      );
      expect(acctMismatch.code).toBe('account_mismatch');
      expect(acctMismatch.hasMismatch).toBe(true);
      expect(acctMismatch.escalationRecommended).toBe(true);
    });

    it('flags deductions exceeding gross value and delayed pending payments', () => {
      const badDeduction = reconcilePayment(
        {
          paymentStatus: 'pending_processing',
          acceptedQuintals: '2',
          ratePerQuintal: '1000',
          authorizedDeductions: '2500',
          receivedAmount: '0',
        },
        haryana,
        REF_DATE,
      );
      expect(badDeduction.code).toBe('deduction_exceeds_gross');
      expect(badDeduction.hasMismatch).toBe(true);

      const delayed = reconcilePayment(
        {
          paymentStatus: 'pending_processing',
          procurementDate: '2026-12-20',
          acceptedQuintals: '10',
          ratePerQuintal: '2000',
          receivedAmount: '0',
        },
        haryana,
        REF_DATE,
      );
      expect(delayed.code).toBe('delayed_past_sla');
      expect(delayed.isDelayed).toBe(true);
      expect(delayed.escalationRecommended).toBe(true);
    });
  });

  describe('unavailable portal services', () => {
    it('returns critical offline fallback steps when portal is unavailable', () => {
      const status = evaluatePortalAvailability({ portalStatus: 'unavailable' });
      expect(status.isServiceDisrupted).toBe(true);
      expect(status.severity).toBe('critical');
      expect(status.liveIntegrationAvailable).toBe(false);
      expect(status.claimsRealTimeStatus).toBe(false);
      expect(status.fallbackSteps.some((s) => s.includes('1800-180-1551'))).toBe(true);
      expect(status.proofToCapture.length).toBeGreaterThanOrEqual(2);
    });

    it('returns warning guidance for maintenance and degraded states', () => {
      const maint = evaluatePortalAvailability({ portalStatus: 'maintenance' });
      expect(maint.isServiceDisrupted).toBe(true);
      expect(maint.severity).toBe('warning');

      const degraded = evaluatePortalAvailability({ portalStatus: 'degraded' });
      expect(degraded.isServiceDisrupted).toBe(true);
      expect(degraded.severity).toBe('warning');
    });

    it('overrides status to offline when device is offline', () => {
      const offline = evaluatePortalAvailability({
        portalStatus: 'reachable_unverified',
        isOffline: true,
      });
      expect(offline.effectiveStatus).toBe('offline');
      expect(offline.isServiceDisrupted).toBe(true);
      expect(offline.severity).toBe('critical');
    });
  });

  it('builds a safe summary export without claiming live status', () => {
    const plan = resolveProcurementPlan({
      stateCode: 'PB',
      seasonId: 'rabi',
      cropId: 'wheat',
      portalStatus: 'unavailable',
      tokenStatus: 'cancelled_by_portal',
      paymentInput: {
        paymentStatus: 'partially_paid',
        acceptedQuintals: '10',
        ratePerQuintal: '2500',
        receivedAmount: '20000',
      },
      referenceDate: REF_DATE,
    });
    const summary = buildSafeSummaryExport(
      {
        checkedReceipts: ['registration_slip', 'token_notice'],
        entries: [
          {
            recordedAt: REF_DATE,
            stage: 'token',
            maskedRef: '****4821',
            status: 'cancelled_token',
            redactionsApplied: ['mobile'],
          },
        ],
      },
      plan,
    );
    expect(summary.liveIntegrationAvailable).toBe(false);
    expect(summary.claimsRealTimeStatus).toBe(false);
    expect(summary.statusSnapshot.portalServiceDisrupted).toBe(true);
    expect(summary.statusSnapshot.tokenCancelled).toBe(true);
    expect(summary.statusSnapshot.paymentMismatch).toBe(true);
    expect(summary.receiptProgress.checked).toBe(2);
  });
});
