import { describe, expect, it } from 'vitest';
import { NAVIGATOR_META } from './catalog.js';
import {
  buildEligibilityChecklist,
  buildReferralBrief,
  buildSourceCorrectionDraft,
  evaluateCrossJurisdiction,
  evaluateFreshness,
  evaluateSafetyRouting,
  filterOfficialSources,
  formatReferralBriefText,
  searchServices,
  summarizeDistrictCoverage,
} from './engine.js';

describe('probationAftercareReferralNavigator engine', () => {
  describe('evaluateSafetyRouting', () => {
    it('routes immediate danger and mental health crisis to official 24x7 helplines', () => {
      const res = evaluateSafetyRouting({
        urgency: 'urgent_today',
        safetyFlags: ['immediate_danger', 'self_harm_or_crisis'],
      });
      expect(res.isUrgent).toBe(true);
      expect(res.severity).toBe('critical');
      const numbers = res.recommendedHelplines.map((h) => h.number);
      expect(numbers).toContain('112');
      expect(numbers).toContain('14416');
      expect(res.actions.length).toBeGreaterThanOrEqual(2);
    });

    it('routes minor risk, gender-based safety, and acute withdrawal appropriately', () => {
      const res = evaluateSafetyRouting({
        urgency: 'planning',
        safetyFlags: ['minor_at_risk', 'gender_based_safety', 'acute_withdrawal_or_relapse'],
      });
      expect(res.isUrgent).toBe(true);
      expect(res.severity).toBe('urgent');
      const numbers = res.recommendedHelplines.map((h) => h.number);
      expect(numbers).toEqual(expect.arrayContaining(['1098', '181', '14446', '112']));
    });

    it('stays routine when no safety flags and non-urgent', () => {
      const res = evaluateSafetyRouting({ urgency: 'planning', safetyFlags: [] });
      expect(res.isUrgent).toBe(false);
      expect(res.severity).toBe('routine');
      expect(res.recommendedHelplines).toEqual([]);
    });

    it('provides fallback emergency helplines when urgency is urgent_today with no flags checked', () => {
      const res = evaluateSafetyRouting({ urgency: 'urgent_today', safetyFlags: [] });
      expect(res.isUrgent).toBe(true);
      expect(res.recommendedHelplines.map((h) => h.number)).toEqual(
        expect.arrayContaining(['112', '14416', '15100']),
      );
    });
  });

  describe('evaluateFreshness', () => {
    it('evaluates verified, outdated, unavailable, incomplete, and future dates', () => {
      expect(
        evaluateFreshness({ lastVerifiedAt: '2026-12-01', freshnessState: 'verified' }, '2026-12-30').status,
      ).toBe('verified');
      expect(
        evaluateFreshness({ lastVerifiedAt: '2025-11-10', freshnessState: 'verified' }, '2026-12-30').status,
      ).toBe('outdated');
      expect(
        evaluateFreshness({ lastVerifiedAt: '2026-04-01', freshnessState: 'unavailable' }, '2026-12-30').status,
      ).toBe('unavailable');
      expect(
        evaluateFreshness({ lastVerifiedAt: '2026-12-01', freshnessState: 'incomplete' }, '2026-12-30').status,
      ).toBe('incomplete');
      expect(
        evaluateFreshness({ lastVerifiedAt: '2027-02-01', freshnessState: 'verified' }, '2026-12-30').badge,
      ).toBe('[DATE CHECK]');
      expect(
        evaluateFreshness({ lastVerifiedAt: 'invalid', freshnessState: 'verified' }, '2026-12-30').status,
      ).toBe('incomplete');
    });
  });

  describe('cross-jurisdiction referrals', () => {
    it('identifies same-district referrals with low risk', () => {
      const res = evaluateCrossJurisdiction({
        homeDistrictId: 'new-delhi-dl',
        currentDistrictId: 'new-delhi-dl',
        category: 'probation',
      });
      expect(res.relation).toBe('same_district');
      expect(res.isCrossJurisdiction).toBe(false);
      expect(res.transferRequired).toBe(false);
      expect(res.riskLevel).toBe('low');
    });

    it('flags inter-district same-state probation transfers when NOC is missing', () => {
      const withoutNoc = evaluateCrossJurisdiction({
        homeDistrictId: 'pune-mh',
        currentDistrictId: 'nagpur-mh',
        category: 'probation',
        hasTransferOrderOrNoc: false,
      });
      expect(withoutNoc.relation).toBe('inter_district_same_state');
      expect(withoutNoc.isCrossJurisdiction).toBe(true);
      expect(withoutNoc.transferRequired).toBe(true);
      expect(withoutNoc.riskLevel).toBe('high');

      const withNoc = evaluateCrossJurisdiction({
        homeDistrictId: 'pune-mh',
        currentDistrictId: 'nagpur-mh',
        category: 'probation',
        hasTransferOrderOrNoc: true,
      });
      expect(withNoc.riskLevel).toBe('medium');
    });

    it('warns against assuming automatic inter-state transfer and lists bridging authorities', () => {
      const res = evaluateCrossJurisdiction({
        homeDistrictId: 'pune-mh',
        currentDistrictId: 'bengaluru-urban-ka',
        category: 'aftercare',
        hasTransferOrderOrNoc: false,
      });
      expect(res.relation).toBe('inter_state');
      expect(res.transferRequired).toBe(true);
      expect(res.riskLevel).toBe('high');
      expect(res.summary).toMatch(/Do NOT assume/i);
      expect(res.remoteBridgeHelplines).toEqual(expect.arrayContaining(['14416', '14446', '15100']));
      expect(res.bridgingAuthorities.length).toBeGreaterThanOrEqual(3);
    });

    it('does not require formal transfer for remote counselling enquiries', () => {
      const res = evaluateCrossJurisdiction({
        homeDistrictId: 'jaipur-rj',
        currentDistrictId: 'chennai-tn',
        category: 'counselling',
      });
      expect(res.relation).toBe('inter_state');
      expect(res.transferRequired).toBe(false);
    });

    it('marks non-remote services with transferAlert on cross-jurisdiction searches', () => {
      const res = searchServices({
        homeDistrictId: 'pune-mh',
        currentDistrictId: 'new-delhi-dl',
        category: 'probation',
        hasTransferOrderOrNoc: false,
      });
      const dpoDelhi = res.availableServices.find((s) => s.id === 'svc-dpo-delhi');
      expect(dpoDelhi).toBeTruthy();
      expect(dpoDelhi.transferAlert).toBe(true);

      const remoteCheck = searchServices({
        homeDistrictId: 'pune-mh',
        currentDistrictId: 'new-delhi-dl',
        category: 'counselling',
        hasTransferOrderOrNoc: false,
      });
      const telemanas = remoteCheck.availableServices.find((s) => s.id === 'svc-counselling-telemanas');
      expect(telemanas.transferAlert).toBe(false);
    });
  });

  describe('unavailable services and fallback routing', () => {
    it('separates unavailable listings and surfaces pan-India remote fallbacks in Kalahandi aftercare', () => {
      const res = searchServices({
        currentDistrictId: 'kalahandi-od',
        category: 'aftercare',
      });
      expect(res.availableServices).toHaveLength(0);
      expect(res.hasCoverageGap).toBe(true);
      expect(res.hasUnavailableInScope).toBe(true);
      expect(res.unavailableOrUnverifiedServices.map((s) => s.id)).toContain(
        'svc-aftercare-kalahandi-unavailable',
      );
      expect(res.fallbackServices.length).toBeGreaterThanOrEqual(2);
      expect(res.fallbackServices.map((s) => s.id)).toEqual(
        expect.arrayContaining(['svc-counselling-telemanas', 'svc-reintegration-nalsa-dlsa']),
      );
    });

    it('surfaces fallback services when availabilityFilter selects unavailable only', () => {
      const res = searchServices({
        currentDistrictId: 'kalahandi-od',
        availabilityFilter: 'unavailable',
      });
      expect(res.unavailableOrUnverifiedServices.length).toBeGreaterThanOrEqual(2);
      expect(res.fallbackServices.length).toBeGreaterThanOrEqual(2);
    });

    it('surfaces unverified outdated probation entry for Pune', () => {
      const res = searchServices({
        currentDistrictId: 'pune-mh',
        category: 'probation',
      });
      const puneDpo = res.unavailableOrUnverifiedServices.find((s) => s.id === 'svc-dpo-pune-outdated');
      expect(puneDpo).toBeTruthy();
      expect(puneDpo.freshness.status).toBe('outdated');
      expect(puneDpo.hasSourceWarning).toBe(true);
    });
  });

  describe('checklist, district coverage, sources, and referral brief', () => {
    it('computes offline eligibility checklist completion accurately', () => {
      const res = buildEligibilityChecklist(['svc-dpo-delhi'], { 'svc-dpo-delhi::doc::0': true });
      expect(res.summary.total).toBe(3);
      expect(res.summary.completed).toBe(1);
      expect(res.summary.percent).toBe(33);
    });

    it('summarizes district coverage and identifies gaps in Kalahandi', () => {
      const rows = summarizeDistrictCoverage(NAVIGATOR_META.referenceDate);
      expect(rows.length).toBeGreaterThanOrEqual(10);
      const kalahandi = rows.find((r) => r.district.id === 'kalahandi-od');
      expect(kalahandi.unavailableCount).toBeGreaterThanOrEqual(2);
      expect(kalahandi.missingCategories).toEqual(expect.arrayContaining(['probation', 'aftercare']));
      expect(kalahandi.hasGap).toBe(true);
    });

    it('builds and formats a redacted referral brief and blocks sensitive case notes', () => {
      const blocked = buildReferralBrief({
        homeDistrictId: 'pune-mh',
        currentDistrictId: 'bengaluru-urban-ka',
        notes: 'FIR/2026/12345 call 9876543210 password: secretvalue123',
      });
      expect(blocked.ok).toBe(false);
      expect(blocked.error).not.toContain('9876543210');
      expect(blocked.error).not.toContain('secretvalue123');
      expect(blocked.error).not.toContain('FIR/2026/12345');

      const built = buildReferralBrief({
        homeDistrictId: 'pune-mh',
        currentDistrictId: 'bengaluru-urban-ka',
        category: 'aftercare',
        safetyFlags: ['self_harm_or_crisis'],
        selectedServiceIds: ['svc-counselling-telemanas', 'svc-reintegration-nalsa-dlsa'],
        notes: 'Asking about office timings for an inter-state transfer enquiry.',
      });
      expect(built.ok).toBe(true);
      expect(built.brief.submittedToAuthority).toBe(false);
      expect(built.brief.officialDecisionEffect).toBe('none');
      expect(built.brief.redacted).toBe(true);

      const text = formatReferralBriefText(built.brief);
      expect(text).toContain('Tele-MANAS');
      expect(text).toContain('14416');
      expect(text).toContain('Inter-State Referral');
      expect(text).toContain('Submitted to any office: NO');
    });

    it('filters official sources and validates unsent correction drafts', () => {
      const { items, health } = filterOfficialSources({ freshness: 'unavailable' });
      expect(items.length).toBeGreaterThanOrEqual(1);
      expect(health.total).toBeGreaterThanOrEqual(10);
      expect(health.demo).toBeGreaterThanOrEqual(2);

      const badUrl = buildSourceCorrectionDraft({
        districtId: 'pune-mh',
        details: 'Updated public circular issued for the probation desk.',
        suggestedUrl: 'https://unofficial-blog.example.com/',
      });
      expect(badUrl.ok).toBe(false);

      const good = buildSourceCorrectionDraft({
        districtId: 'pune-mh',
        details: 'Public office room changed; please confirm current circular.',
        suggestedUrl: 'https://sjsa.maharashtra.gov.in/',
      });
      expect(good.ok).toBe(true);
      expect(good.draft.transmitted).toBe(false);
    });
  });
});
