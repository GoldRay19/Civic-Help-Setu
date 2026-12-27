import { describe, expect, it, vi } from 'vitest';
import { PROVENANCE_TYPES } from './catalog.js';
import {
  buildLocalSafetyBrief,
  diffDays,
  evaluateDomesticViolenceRoute,
  evaluateFreshness,
  exportSafetyPlanCsv,
  filterDistrictContacts,
  filterReliefCategories,
  getVerifiedHelplines,
  isValidIsoDate,
  performQuickExitCleanup,
  summarizeSafetyChecklist,
  validateLocalPlanDraft,
} from './navigatorEngine.js';

describe('domesticViolenceRouteNavigator engine (#3302)', () => {
  it('validates ISO dates and source freshness boundaries accurately', () => {
    expect(isValidIsoDate('2026-12-20')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(diffDays('2026-12-20', '2026-12-27')).toBe(7);

    expect(evaluateFreshness('2026-12-20', '2026-12-27').status).toBe('fresh');
    expect(evaluateFreshness('2026-09-20', '2026-12-27').status).toBe('aging');
    expect(evaluateFreshness('2026-05-01', '2026-12-27').status).toBe('stale');
    expect(evaluateFreshness('2027-01-01', '2026-12-27').status).toBe('unverified');
  });

  it('routes immediate danger and breach scenarios with strict non-public guardrails', () => {
    const danger = evaluateDomesticViolenceRoute({
      situation: 'immediate_danger',
      personRole: 'wife_spouse',
      entryChannel: 'unsure_safest',
      deviceSafety: 'shared_or_monitored',
    });

    expect(danger.safetyPriority.isUrgent).toBe(true);
    expect(danger.safetyPriority.quickExitRecommended).toBe(true);
    expect(danger.safetyPriority.headline).toContain('112');
    expect(danger.primaryChannels.map((c) => c.id)).toContain('police_emergency');
    expect(danger.primaryChannels.map((c) => c.id)).toContain('one_stop_centre');
    expect(danger.guardrails).toEqual({
      createsSharedOrPublicRecord: false,
      sendsNotificationsWithoutExplicitAction: false,
      submitsOfficialDirOrApplication: false,
      predictsOutcomeOrAmount: false,
      determinesLegalEligibility: false,
    });

    const breach = evaluateDomesticViolenceRoute({
      situation: 'order_breach',
      personRole: 'live_in_partner',
      entryChannel: 'protection_officer',
      deviceSafety: 'private_device',
    });
    expect(breach.safetyPriority.headline).toContain('31–32');
    expect(breach.roleSpecificNote).toContain('nature of marriage');
    expect(breach.recommendedReliefs[0].id).toBe('breach_appeal_criminal');
  });

  it('returns verified national helplines and separates official vs illustrative district contacts', () => {
    const helplines = getVerifiedHelplines();
    expect(helplines.map((h) => h.number)).toEqual(
      expect.arrayContaining(['112', '181', '14490', '7827170170', '15100', '1098', '14567', '1930']),
    );
    helplines.forEach((h) => {
      expect(h.safeTelHref).toMatch(/^tel:\d+$/);
      expect(h.safePortalUrl).toMatch(/^https:\/\//);
    });

    const officialOnly = filterDistrictContacts({
      provenanceFilter: PROVENANCE_TYPES.OFFICIAL_DIRECTORY,
    });
    expect(officialOnly.length).toBeGreaterThanOrEqual(10);
    expect(officialOnly.every((entry) => entry.isIllustrativeDemo === false)).toBe(true);

    const shelterEntry = officialOnly.find((entry) => entry.supportType === 'shelter_home');
    expect(shelterEntry.officeAddressNote).toContain('Confidential shelter location');

    const demoOnly = filterDistrictContacts({
      provenanceFilter: PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    });
    expect(demoOnly).toHaveLength(1);
    expect(demoOnly[0].officeTitle).toContain('[Illustrative Demo]');
    expect(demoOnly[0].safePortalUrl).toBe('');
  });

  it('filters plain-language PWDVA relief categories with legal citations', () => {
    const residenceMatches = filterReliefCategories('shared household');
    expect(residenceMatches.some((r) => r.id === 'residence_order' && r.citation.includes('Section 19'))).toBe(
      true,
    );

    const custodyMatches = filterReliefCategories('Section 21');
    expect(custodyMatches).toHaveLength(1);
    expect(custodyMatches[0].id).toBe('custody_order');
  });

  it('summarizes checklist, blocks raw PII in local drafts, builds non-public brief, and escapes CSV', () => {
    const summary = summarizeSafetyChecklist(['sp-incognito-device', 'sp-memorize-helplines']);
    expect(summary.completedCount).toBe(2);
    expect(summary.totalCount).toBe(12);
    expect(summary.completionPercent).toBe(17);

    const badDraft = validateLocalPlanDraft({
      districtNote: 'Delhi',
      safeWordHint: 'Call 9876543210',
      questionsForCounsel: 'Guaranteed protection order and fixed Rs 10000 compensation',
    });
    expect(badDraft.valid).toBe(false);
    expect(badDraft.errors.length).toBe(2);

    const brief = buildLocalSafetyBrief({
      districtNote: '=CMD|calc',
      safeWordHint: 'Ask about yellow umbrella',
      questionsForCounsel: 'Ask DLSA lawyer about Section 23 interim order.',
      checkedIds: ['sp-incognito-device'],
    });
    expect(brief).toContain('NON-PUBLIC LOCAL DRAFT ONLY');
    expect(brief).toContain('NO AUTO-NOTIFICATIONS SENT');
    expect(brief).toContain('[x] (1. Device & Browser Privacy)');

    const csv = exportSafetyPlanCsv({ checkedIds: ['sp-incognito-device'] });
    expect(csv).toContain('"Safety Checklist"');
    expect(csv).toContain('"PWDVA, 2005 Section 18');
  });

  it('runs Quick-Exit cleanup deterministically with storage clear, reset, and safe URL redirect', () => {
    const clearStorageFn = vi.fn();
    const onResetState = vi.fn();
    const onNavigate = vi.fn();

    const result = performQuickExitCleanup({
      clearStorageFn,
      onResetState,
      onNavigate,
      targetUrl: 'javascript:alert(1)',
    });

    expect(clearStorageFn).toHaveBeenCalledTimes(1);
    expect(onResetState).toHaveBeenCalledTimes(1);
    expect(onNavigate).toHaveBeenCalledWith('https://www.google.com/');
    expect(result).toEqual({
      exited: true,
      cleared: true,
      navigated: true,
      targetUrl: 'https://www.google.com/',
    });
  });
});
