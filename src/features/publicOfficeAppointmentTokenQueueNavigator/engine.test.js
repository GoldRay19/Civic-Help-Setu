import { describe, expect, it } from 'vitest';
import {
  JURISDICTIONS,
  OFFICE_CATEGORIES,
  SOURCE_RECORDS,
} from './catalog.js';
import {
  buildCorrectionDraft,
  buildNavigationPlan,
  buildPlainTextSummary,
  daysBetweenIsoDates,
  evaluateFreshness,
  evaluateLiveQueueStatus,
  getApplicableSources,
  resolveJurisdiction,
} from './engine.js';

describe('daysBetweenIsoDates and evaluateFreshness', () => {
  it('computes day differences accurately and rejects invalid dates', () => {
    expect(daysBetweenIsoDates('2026-12-20', '2026-12-28')).toBe(8);
    expect(daysBetweenIsoDates('2026-02-30', '2026-12-28')).toBeNull();
    expect(daysBetweenIsoDates('not-a-date', '2026-12-28')).toBeNull();
  });

  it('classifies verified, outdated, conflicting, incomplete, and unavailable states', () => {
    const verified = evaluateFreshness(
      {
        sourceUrl: 'https://pgportal.gov.in/',
        lastVerifiedAt: '2026-12-20',
        freshnessState: 'verified',
      },
      { asOfDate: '2026-12-28' }
    );
    expect(verified.effectiveState).toBe('verified');
    expect(verified.badge.code).toBe('VERIFIED');

    const staleByAge = evaluateFreshness(
      {
        sourceUrl: 'https://pgportal.gov.in/',
        lastVerifiedAt: '2025-01-01',
        freshnessState: 'verified',
      },
      { asOfDate: '2026-12-28' }
    );
    expect(staleByAge.effectiveState).toBe('outdated');

    const futureDate = evaluateFreshness(
      {
        sourceUrl: 'https://pgportal.gov.in/',
        lastVerifiedAt: '2027-01-05',
        freshnessState: 'verified',
      },
      { asOfDate: '2026-12-28' }
    );
    expect(futureDate.effectiveState).toBe('conflicting');

    const badUrl = evaluateFreshness(
      {
        sourceUrl: 'https://unofficial.example.com/notice',
        lastVerifiedAt: '2026-12-20',
        freshnessState: 'verified',
      },
      { asOfDate: '2026-12-28' }
    );
    expect(badUrl.effectiveState).toBe('incomplete');

    const unavailable = evaluateFreshness({ freshnessState: 'unavailable' });
    expect(unavailable.effectiveState).toBe('unavailable');

    const missing = evaluateFreshness(null);
    expect(missing.effectiveState).toBe('unavailable');
  });
});

describe('evaluateLiveQueueStatus gatekeeper', () => {
  it('defaults to unconfirmed_no_integration when no feed is connected', () => {
    const result = evaluateLiveQueueStatus(null);
    expect(result.status).toBe('unconfirmed_no_integration');
    expect(result.showNumericValues).toBe(false);
    expect(result.estimatedWaitMinutes).toBeNull();
    expect(result.currentTokenNumber).toBeNull();
    expect(result.displayWaitText).toContain('Unavailable');
  });

  it('suppresses stale, future, disconnected, and non-official-domain feeds', () => {
    const stale = evaluateLiveQueueStatus(
      {
        authorityLive: true,
        connected: true,
        sourceUrl: 'https://ors.gov.in/',
        fetchedAt: '2026-12-28T10:00:00Z',
        estimatedWaitMinutes: 20,
        currentTokenNumber: 12,
      },
      { nowIso: '2026-12-28T10:15:00Z' }
    );
    expect(stale.showNumericValues).toBe(false);
    expect(stale.status).toBe('suppressed_unverified_or_stale');

    const future = evaluateLiveQueueStatus(
      {
        authorityLive: true,
        connected: true,
        sourceUrl: 'https://ors.gov.in/',
        fetchedAt: '2026-12-28T10:25:00Z',
        estimatedWaitMinutes: 5,
        currentTokenNumber: 2,
      },
      { nowIso: '2026-12-28T10:15:00Z' }
    );
    expect(future.showNumericValues).toBe(false);

    const unofficial = evaluateLiveQueueStatus(
      {
        authorityLive: true,
        connected: true,
        sourceUrl: 'https://tracker.example.org/queue',
        fetchedAt: '2026-12-28T10:14:00Z',
        estimatedWaitMinutes: 5,
        currentTokenNumber: 2,
      },
      { nowIso: '2026-12-28T10:15:00Z' }
    );
    expect(unofficial.showNumericValues).toBe(false);

    const notAuthorityLive = evaluateLiveQueueStatus(
      {
        authorityLive: false,
        connected: true,
        sourceUrl: 'https://ors.gov.in/',
        fetchedAt: '2026-12-28T10:14:00Z',
        estimatedWaitMinutes: 5,
        currentTokenNumber: 2,
      },
      { nowIso: '2026-12-28T10:15:00Z' }
    );
    expect(notAuthorityLive.showNumericValues).toBe(false);
  });

  it('never converts missing or invalid numeric values into zero', () => {
    const missing = evaluateLiveQueueStatus(
      {
        authorityLive: true,
        connected: true,
        sourceUrl: 'https://appointments.uidai.gov.in/',
        fetchedAt: '2026-12-28T10:13:00Z',
        estimatedWaitMinutes: null,
        currentTokenNumber: undefined,
      },
      { nowIso: '2026-12-28T10:15:00Z' }
    );
    expect(missing.showNumericValues).toBe(false);
    expect(missing.status).toBe('connected_values_missing');
    expect(missing.estimatedWaitMinutes).toBeNull();
    expect(missing.currentTokenNumber).toBeNull();
  });

  it('accepts a valid fresh official feed and clearly labels illustrative samples', () => {
    const sample = evaluateLiveQueueStatus(
      {
        authorityLive: true,
        connected: true,
        sourceUrl: 'https://appointments.uidai.gov.in/',
        fetchedAt: '2026-12-28T10:12:00Z',
        estimatedWaitMinutes: 14,
        currentTokenNumber: 27,
      },
      { nowIso: '2026-12-28T10:15:00Z', isIllustrativeDemo: true }
    );
    expect(sample.showNumericValues).toBe(true);
    expect(sample.status).toBe('illustrative_demo_fresh_feed');
    expect(sample.displayWaitText).toContain('ILLUSTRATIVE SAMPLE ONLY');
    expect(sample.displayTokenText).toContain('Token #27');
  });
});

describe('jurisdiction routing and branching', () => {
  it('falls back safely for unknown or missing jurisdiction IDs', () => {
    const unknown = resolveJurisdiction('nonexistent_state');
    expect(unknown.isFallback).toBe(true);
    expect(unknown.jurisdiction.id).toBe('other_state_ut');
  });

  it('recommends walk-in/offline route when user lacks internet access', () => {
    const plan = buildNavigationPlan({
      jurisdictionId: 'maharashtra',
      officeCategoryId: 'passport_seva_kendra',
      accessibilityNeedId: 'no_smartphone_offline',
      hasInternetAccess: false,
    });
    expect(plan.valid).toBe(true);
    expect(plan.preferOffline).toBe(true);
    expect(plan.routes.walkInRoute.recommended).toBe(true);
    expect(plan.routes.appointmentRoute.recommended).toBe(false);
    expect(plan.checklist.some((i) => i.id === 'prep_offline_fallback')).toBe(true);
  });

  it('includes RPwD and CCPD escalation links for disability accommodation needs', () => {
    const plan = buildNavigationPlan({
      jurisdictionId: 'uttar_pradesh',
      officeCategoryId: 'district_sewa_kendra',
      accessibilityNeedId: 'disability_priority',
      hasInternetAccess: true,
    });
    expect(plan.routes.priorityRoute.recommended).toBe(true);
    expect(plan.routes.priorityRoute.references.some((r) => r.url.includes('2155'))).toBe(true);
    expect(plan.complaintRoutes.some((r) => r.url === 'https://ccpdcourt.gov.in/')).toBe(true);
    expect(plan.complaintRoutes.some((r) => r.url === 'https://jansunwai.up.nic.in/')).toBe(true);
  });

  it('includes Senior Citizens Act reference for senior citizen support', () => {
    const plan = buildNavigationPlan({
      jurisdictionId: 'delhi',
      officeCategoryId: 'government_hospital_opd',
      accessibilityNeedId: 'senior_citizen_support',
    });
    expect(plan.routes.priorityRoute.references.some((r) => r.url.includes('2009'))).toBe(true);
    expect(plan.complaintRoutes.some((r) => r.url === 'https://edistrict.delhigovt.nic.in/')).toBe(true);
  });

  it('surfaces Punjab outdated and conflicting source flags transparently', () => {
    const plan = buildNavigationPlan({
      jurisdictionId: 'punjab',
      officeCategoryId: 'district_sewa_kendra',
    });
    expect(plan.dataQualityFlags.outdatedCount).toBeGreaterThanOrEqual(1);
    expect(plan.dataQualityFlags.conflictingCount).toBeGreaterThanOrEqual(1);
  });

  it('generates valid plans for every office category and jurisdiction combination', () => {
    for (const jurisdiction of JURISDICTIONS) {
      for (const office of OFFICE_CATEGORIES) {
        const plan = buildNavigationPlan({
          jurisdictionId: jurisdiction.id,
          officeCategoryId: office.id,
        });
        expect(plan.valid).toBe(true);
        expect(plan.liveQueueStatus.showNumericValues).toBe(false);
        expect(plan.complaintRoutes.length).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it('filters applicable sources safely when query has no match or records are invalid', () => {
    const empty = getApplicableSources({ searchQuery: 'zzzz_no_such_office_999' });
    expect(empty).toEqual([]);
    const corrupt = getApplicableSources({ records: null });
    expect(corrupt).toEqual([]);
    const allCount = SOURCE_RECORDS.length;
    expect(
      getApplicableSources({ jurisdictionId: 'all', officeCategoryId: 'all' }).length
    ).toBe(allCount);
  });
});

describe('correction draft and plain-text summary redaction', () => {
  it('blocks sensitive identifiers in correction draft without echoing raw values', () => {
    const rawPhone = '9876543210';
    const rawEmail = 'citizen@example.com';
    const result = buildCorrectionDraft({
      issueType: 'broken_official_link',
      jurisdiction: 'Maharashtra',
      officeType: 'RTO',
      sourceUrl: 'https://transport.maharashtra.gov.in/',
      summary: `Link fails to load; call ${rawPhone} or email ${rawEmail}`,
    });
    expect(result.valid).toBe(false);
    const joined = result.errors.join(' ');
    expect(joined).not.toContain(rawPhone);
    expect(joined).not.toContain(rawEmail);
  });

  it('builds a clean local correction draft for valid non-sensitive input', () => {
    const result = buildCorrectionDraft({
      issueType: 'changed_booking_rule',
      jurisdiction: 'Punjab',
      officeType: 'Sewa Kendra',
      sourceUrl: 'https://connect.punjab.gov.in/',
      summary: 'District portal circular now asks citizens to check online slots before morning visit.',
    });
    expect(result.valid).toBe(true);
    expect(result.draftText).toContain('NOT Submitted');
    expect(result.draftText).toContain('https://connect.punjab.gov.in/');
  });

  it('redacts sensitive notes in plain-text checklist export', () => {
    const plan = buildNavigationPlan({
      jurisdictionId: 'karnataka',
      officeCategoryId: 'aadhaar_seva_kendra',
    });
    const text = buildPlainTextSummary(
      plan,
      ['doc_uidai_poi'],
      'Token No: TKN-12345 and phone 9876543210'
    );
    expect(text).toContain('[x]');
    expect(text).not.toContain('TKN-12345');
    expect(text).not.toContain('9876543210');
    expect(text).toContain('NOT an appointment reservation');
  });
});
