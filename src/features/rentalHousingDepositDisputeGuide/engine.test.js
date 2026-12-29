import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, STATE_PROFILES } from './catalog.js';
import {
  analyzeDeductions,
  buildGrievanceDraft,
  buildSourceCorrectionDraft,
  evaluateSourceFreshness,
  exportLedgerCsv,
  exportLedgerJson,
  resolveTenancyRoute,
  reviewTenancyTerms,
  summarizeOfficialSources,
} from './engine.js';
import { validateOfficialSource } from './schema.js';

describe('OFFICIAL_SOURCES & STATE_PROFILES integrity', () => {
  it('validates every catalog source against schema', () => {
    OFFICIAL_SOURCES.forEach((source) => {
      const result = validateOfficialSource(source);
      expect(result.valid, `${source.id}: ${result.errors.join(', ')}`).toBe(true);
    });
  });

  it('links every state profile only to existing source IDs', () => {
    const ids = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    STATE_PROFILES.forEach((state) => {
      expect(state.sourceIds.length).toBeGreaterThan(0);
      state.sourceIds.forEach((id) => expect(ids.has(id)).toBe(true));
    });
  });
});

describe('evaluateSourceFreshness', () => {
  it('flags missing or null sources', () => {
    const res = evaluateSourceFreshness(null, '2026-12-29');
    expect(res.status).toBe('missing');
    expect(res.isActionable).toBe(false);
  });

  it('flags unavailable, conflicting, expired, and superseded statuses', () => {
    expect(
      evaluateSourceFreshness(
        { url: '', dataStatus: 'unavailable', lastVerifiedDate: '2026-10-01' },
        '2026-12-29'
      ).status
    ).toBe('unavailable');

    expect(
      evaluateSourceFreshness(
        { url: 'https://mohua.gov.in/', dataStatus: 'conflicting', lastVerifiedDate: '2026-12-01' },
        '2026-12-29'
      ).status
    ).toBe('conflicting');

    expect(
      evaluateSourceFreshness(
        { url: 'https://mohua.gov.in/', dataStatus: 'expired', lastVerifiedDate: '2025-05-01' },
        '2026-12-29'
      ).status
    ).toBe('expired');

    expect(
      evaluateSourceFreshness(
        { url: 'https://mohua.gov.in/', dataStatus: 'superseded', lastVerifiedDate: '2026-06-01' },
        '2026-12-29'
      ).status
    ).toBe('superseded');
  });

  it('rejects non-HTTPS URLs as missing', () => {
    const res = evaluateSourceFreshness(
      { url: 'http://example.com', dataStatus: 'verified', lastVerifiedDate: '2026-12-20' },
      '2026-12-29'
    );
    expect(res.status).toBe('missing');
    expect(res.safeUrl).toBe('');
  });

  it('detects stale (>180d), missing date, and future verification dates', () => {
    const stale = evaluateSourceFreshness(
      { url: 'https://www.indiacode.nic.in/', dataStatus: 'verified', lastVerifiedDate: '2026-04-12' },
      '2026-12-29'
    );
    expect(stale.status).toBe('stale');
    expect(stale.daysSinceVerified).toBeGreaterThan(180);

    const missingDate = evaluateSourceFreshness(
      { url: 'https://www.indiacode.nic.in/', dataStatus: 'verified', lastVerifiedDate: '' },
      '2026-12-29'
    );
    expect(missingDate.status).toBe('stale');

    const future = evaluateSourceFreshness(
      { url: 'https://www.indiacode.nic.in/', dataStatus: 'verified', lastVerifiedDate: '2027-02-01' },
      '2026-12-29'
    );
    expect(future.status).toBe('conflicting');
  });
});

describe('resolveTenancyRoute', () => {
  it('routes Tamil Nadu to TNRRRLT Rent Authority framework', () => {
    const route = resolveTenancyRoute({
      stateId: 'tamil_nadu',
      premisesType: 'residential',
      agreementStatus: 'registered_written',
      disputeType: 'deposit_withheld',
      referenceDate: '2026-12-29',
    });
    expect(route.frameworkType).toBe('mta_aligned');
    expect(route.statuteName).toContain('TNRRRLT');
    expect(route.primaryForum).toContain('Rent Authority');
    expect(route.urgentEssentialSafeguard).toBe(false);
    expect(route.hasDataGapOrStale).toBe(false);
  });

  it('flags Maharashtra Leave & Licence distinct from MTA 2-month cap', () => {
    const route = resolveTenancyRoute({
      stateId: 'maharashtra',
      agreementStatus: 'leave_and_licence',
      referenceDate: '2026-12-29',
    });
    expect(route.frameworkType).toBe('legacy_rent_or_licence');
    expect(route.depositCapSummary).toMatch(/No uniform 2-month/i);
    expect(route.capMonths).toBeNull();
  });

  it('warns when leave_and_licence is chosen outside Maharashtra', () => {
    const route = resolveTenancyRoute({
      stateId: 'karnataka',
      agreementStatus: 'leave_and_licence',
      referenceDate: '2026-12-29',
    });
    expect(route.warnings.some((w) => w.includes('most commonly regulated in Maharashtra'))).toBe(true);
  });

  it('flags West Bengal stale source warning', () => {
    const route = resolveTenancyRoute({
      stateId: 'west_bengal',
      referenceDate: '2026-12-29',
    });
    expect(route.hasDataGapOrStale).toBe(true);
    expect(route.warnings.some((w) => w.includes('Stale'))).toBe(true);
  });

  it('handles unknown state fallback transparently', () => {
    const route = resolveTenancyRoute({
      stateId: 'nonexistent_state',
      premisesType: 'commercial',
      agreementStatus: 'oral_or_missing',
      referenceDate: '2026-12-29',
    });
    expect(route.stateId).toBe('other_state_ut');
    expect(route.hasDataGapOrStale).toBe(true);
    expect(route.warnings.some((w) => w.includes('No state-specific tenancy profile'))).toBe(true);
    expect(route.warnings.some((w) => w.includes('Commercial'))).toBe(true);
    expect(route.warnings.some((w) => w.includes('Without a signed copy'))).toBe(true);
  });

  it('activates urgent safeguard for essential services cut-off or lockout', () => {
    const byType = resolveTenancyRoute({
      stateId: 'delhi',
      disputeType: 'essential_services_or_lockout',
    });
    expect(byType.urgentEssentialSafeguard).toBe(true);
    expect(byType.primaryForum).toContain('Urgent safeguard');

    const byCheckbox = resolveTenancyRoute({
      stateId: 'delhi',
      disputeType: 'deposit_withheld',
      isUrgentEssentialCutoff: true,
    });
    expect(byCheckbox.urgentEssentialSafeguard).toBe(true);
  });
});

describe('analyzeDeductions', () => {
  it('computes totals, flags missing proof & normal wear and tear, and compares UP benchmark', () => {
    const result = analyzeDeductions({
      totalDepositInput: '50000',
      monthlyRentInput: '15000',
      stateId: 'uttar_pradesh',
      premisesType: 'residential',
      deductions: [
        {
          id: '1',
          label: 'Wall paint scuffs',
          amount: 8000,
          category: 'normal_wear_and_tear',
          tenantStatus: 'disputed',
          hasWrittenInvoice: false,
          hasBeforeAfterPhoto: false,
        },
        {
          id: '2',
          label: 'Final power bill',
          amount: 2000,
          category: 'utility_or_society_dues',
          tenantStatus: 'accepted',
          hasWrittenInvoice: true,
          hasBeforeAfterPhoto: false,
        },
        {
          id: '3',
          label: 'Kitchen sink repair',
          amount: 3500,
          category: 'damage_without_proof',
          tenantStatus: 'needs_proof',
          hasWrittenInvoice: false,
          hasBeforeAfterPhoto: false,
        },
      ],
    });
    expect(result.totalClaimed).toBe(13500);
    expect(result.disputedAmount).toBe(8000);
    expect(result.acceptedAmount).toBe(2000);
    expect(result.needsProofAmount).toBe(3500);
    expect(result.netExpectedAfterAccepted).toBe(48000);
    expect(result.landlordProposedBalance).toBe(36500);
    expect(result.normalWearCount).toBe(1);
    expect(result.flaggedWithoutProofCount).toBe(2);
    expect(result.capComparisonNote).toContain('above the 2-month benchmark');
  });

  it('flags invalid currency inputs and deductions exceeding deposit', () => {
    const result = analyzeDeductions({
      totalDepositInput: '10000',
      monthlyRentInput: '-500',
      deductions: [
        {
          id: '1',
          label: 'Claimed damage',
          amount: 15000,
          category: 'damage_without_proof',
          tenantStatus: 'disputed',
          hasWrittenInvoice: false,
          hasBeforeAfterPhoto: false,
        },
      ],
    });
    expect(result.exceedsDeposit).toBe(true);
    expect(result.validationWarnings.some((w) => w.includes('exceed'))).toBe(true);
    expect(result.validationWarnings.some((w) => w.includes('Monthly rent'))).toBe(true);
  });
});

describe('reviewTenancyTerms', () => {
  it('counts confirmed, gaps, and unsure answers accurately', () => {
    const review = reviewTenancyTerms({
      written_deposit_amount: 'yes',
      deduction_conditions: 'no',
      move_in_inventory: 'no',
      notice_lockin_clause: 'no',
      registration_done: 'yes',
    });
    expect(review.confirmedCount).toBe(2);
    expect(review.gapCount).toBe(3);
    expect(review.unsureCount).toBe(1);
    expect(review.readinessLabel).toContain('Several agreement gaps');
  });
});

describe('draft generation and exports', () => {
  it('redacts sensitive identifiers in grievance drafts and never implies filing', () => {
    const route = resolveTenancyRoute({ stateId: 'tamil_nadu' });
    const ledger = analyzeDeductions({
      totalDepositInput: '40000',
      deductions: [
        {
          id: 'd1',
          label: 'Painting Flat 4B phone 9876543210',
          amount: 5000,
          category: 'painting_cleaning',
          tenantStatus: 'disputed',
          hasWrittenInvoice: false,
          hasBeforeAfterPhoto: false,
        },
      ],
    });
    const draft = buildGrievanceDraft({
      route,
      ledger,
      termReview: reviewTenancyTerms({ deduction_conditions: 'no' }),
      checkedEvidenceIds: ['key_handover_proof'],
      summaryNote: 'Contact me at test@example.com or 123456789012 with OTP 4567',
      noticeDate: '2026-12-29',
    });
    expect(draft).toContain('DRAFT ONLY — NOT SUBMITTED');
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('test@example.com');
    expect(draft).not.toContain('123456789012');
    expect(draft).not.toContain('4567');
    expect(draft).not.toMatch(/Flat 4B/i);
  });

  it('neutralizes CSV formula injection and produces valid JSON export', () => {
    const csv = exportLedgerCsv(
      [
        {
          label: '=SUM(A1:A2)',
          categoryLabel: 'Normal wear',
          amount: 1000,
          tenantStatus: 'disputed',
          hasWrittenInvoice: false,
          hasBeforeAfterPhoto: false,
          claimDate: '2026-12-01',
          flags: ['+flag'],
        },
      ],
      'Maharashtra'
    );
    expect(csv).toContain(`"'=SUM(A1:A2)"`);
    expect(csv).toContain(`"'+flag"`);

    const json = JSON.parse(
      exportLedgerJson({
        route: resolveTenancyRoute({ stateId: 'maharashtra' }),
        ledger: analyzeDeductions({ totalDepositInput: '50000', deductions: [] }),
        followUpEntries: [{ id: '1' }],
      })
    );
    expect(json.jurisdiction).toBe('Maharashtra');
    expect(json.followUpCount).toBe(1);
  });

  it('builds sanitized source-correction draft and summarizes source counts', () => {
    const draft = buildSourceCorrectionDraft({
      issueType: 'broken_link',
      sourceId: 'src-wb-stale',
      jurisdiction: 'West Bengal',
      officialUrl: 'https://www.indiacode.nic.in/',
      summary: 'Old link moved, email admin@example.org',
    });
    expect(draft).toContain('broken_link');
    expect(draft).not.toContain('admin@example.org');

    const { counts } = summarizeOfficialSources('2026-12-29');
    expect(counts.total).toBe(OFFICIAL_SOURCES.length);
    expect(counts.stale).toBeGreaterThanOrEqual(1);
    expect(counts.unavailable).toBeGreaterThanOrEqual(1);
    expect(counts.conflicting).toBeGreaterThanOrEqual(1);
    expect(counts.expired).toBeGreaterThanOrEqual(1);
  });
});
