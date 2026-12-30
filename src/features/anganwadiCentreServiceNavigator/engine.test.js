import { describe, expect, it } from 'vitest';
import {
  GUIDE_META,
  OFFICIAL_SOURCES,
  SERVICE_CATEGORIES,
} from './catalog.js';
import {
  buildGrievancePrepDraft,
  buildLowBandwidthSummary,
  evaluateSourceFreshness,
  filterServiceCategories,
  filterSources,
  getJurisdictionGuidance,
  resolveGrievanceRoute,
  summarizeSourceHealth,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('marks verified official records within 180 days as verified', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'src_wcd_poshan2');
    const result = evaluateSourceFreshness(src, '2026-12-30');
    expect(result.status).toBe('verified');
    expect(result.meta.tag).toBe('[VERIFIED]');
    expect(result.ageDays).toBe(0);
  });

  it('promotes records older than 180 days to outdated', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'src_wcd_poshan2');
    const result = evaluateSourceFreshness(src, '2027-07-15');
    expect(result.status).toBe('outdated');
    expect(result.meta.tag).toBe('[OUTDATED]');
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('flags future-dated records as conflicting', () => {
    const src = OFFICIAL_SOURCES.find((s) => s.id === 'src_wcd_poshan2');
    const result = evaluateSourceFreshness(src, '2026-12-01');
    expect(result.status).toBe('conflicting');
    expect(result.meta.tag).toBe('[CONFLICT]');
  });

  it('flags invalid or missing lastVerifiedAt dates as incomplete', () => {
    const src = {
      ...OFFICIAL_SOURCES.find((s) => s.id === 'src_wcd_poshan2'),
      lastVerifiedAt: '2026-02-30',
    };
    expect(evaluateSourceFreshness(src, '2026-12-30').status).toBe('incomplete');
  });

  it('flags non-official or non-HTTPS URLs as unavailable', () => {
    const src = {
      ...OFFICIAL_SOURCES.find((s) => s.id === 'src_wcd_poshan2'),
      sourceUrl: 'http://wcd.gov.in/',
    };
    expect(evaluateSourceFreshness(src, '2026-12-30').status).toBe('unavailable');
    expect(evaluateSourceFreshness(null).status).toBe('unavailable');
  });

  it('preserves explicit conflicting, incomplete, outdated, and unavailable catalog states', () => {
    const health = summarizeSourceHealth(OFFICIAL_SOURCES, GUIDE_META.referenceDate);
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.verified).toBeGreaterThan(0);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
  });
});

describe('service categories and source filtering', () => {
  it('documents all 6 core services split between direct AWC and NHM convergence', () => {
    expect(SERVICE_CATEGORIES).toHaveLength(6);
    expect(filterServiceCategories({ deliveryMode: 'direct_awc' })).toHaveLength(3);
    expect(filterServiceCategories({ deliveryMode: 'nhm_convergence' })).toHaveLength(3);
  });

  it('filters service categories by beneficiary group and query', () => {
    const adolescent = filterServiceCategories({ beneficiaryGroup: 'adolescent_girls' });
    expect(adolescent.map((s) => s.id)).toContain('supplementary_nutrition');

    const empty = filterServiceCategories({ query: 'nonexistent-xyz-service' });
    expect(empty).toHaveLength(0);
  });

  it('filters sources by category, status, and keyword', () => {
    const delhi = filterSources({ status: 'outdated', query: 'Delhi' });
    expect(delhi).toHaveLength(1);
    expect(delhi[0].sourceUrl).toBe('https://wcd.delhi.gov.in/');

    const locate = filterSources({ category: 'locate' });
    expect(locate.some((s) => s.id === 'src_bhuvan_anganwadi')).toBe(true);
    expect(filterSources({ query: 'no-matching-portal-999' })).toHaveLength(0);
  });
});

describe('jurisdiction guidance and grievance routing', () => {
  it('falls back to National/Other incomplete state for unknown jurisdiction IDs', () => {
    const unknown = getJurisdictionGuidance('unknown_state_xyz');
    expect(unknown.isFallback).toBe(true);
    expect(unknown.profile.id).toBe('other');
    expect(unknown.profile.localStatus).toBe('incomplete');
    expect(unknown.sources.some((s) => s.id === 'src_live_centre_status_unavailable')).toBe(true);
  });

  it('includes helpline transition 14408 -> 1515 in locating summary', () => {
    const summary = buildLowBandwidthSummary('maharashtra');
    expect(summary).toContain('1515');
    expect(summary).toContain('14408');
    expect(summary).toContain('2025-11-01');
    expect(summary).toContain('https://womenchild.maharashtra.gov.in/');
    expect(summary).toContain('Last verified: 2026-12-29');
  });

  it('escalates to next authority based on priorContacted', () => {
    expect(resolveGrievanceRoute({ priorContacted: 'none' }).recommendedStep.id).toBe('centre_supervisor');
    expect(resolveGrievanceRoute({ priorContacted: 'centre' }).recommendedStep.id).toBe('cdpo');
    expect(resolveGrievanceRoute({ priorContacted: 'cdpo' }).recommendedStep.id).toBe('dpo_state');
    expect(resolveGrievanceRoute({ priorContacted: 'dpo_state' }).recommendedStep.id).toBe('national_channels');
  });

  it('routes technical Poshan Tracker issues to official helpdesk', () => {
    const route = resolveGrievanceRoute({ issueId: 'portal_registration_record' });
    expect(route.primarySources.some((s) => s.id === 'src_poshan_tracker_support')).toBe(true);
  });

  it('routes workplace sexual harassment exclusively to SHe-Box without ladder', () => {
    const route = resolveGrievanceRoute({ issueId: 'workplace_harassment_note' });
    expect(route.specialRoute).toBe('she_box');
    expect(route.ladder).toHaveLength(0);
    expect(route.primarySources).toHaveLength(1);
    expect(route.primarySources[0].sourceUrl).toBe('https://shebox.wcd.gov.in/');
  });
});

describe('buildGrievancePrepDraft', () => {
  it('builds a clean unsent preparation note with official links and dates', () => {
    const result = buildGrievancePrepDraft({
      jurisdictionId: 'karnataka',
      issueId: 'centre_closed_timings',
      priorContacted: 'centre',
      locality: 'Block North, Mysuru District',
      observedDate: '2026-12-28',
      summary: 'Centre appeared closed during morning session on two consecutive working days.',
    });
    expect(result.ok).toBe(true);
    expect(result.exportText).toContain('UNSENT DRAFT');
    expect(result.exportText).toContain('Karnataka');
    expect(result.exportText).toContain('No response time or outcome is guaranteed');
    expect(result.exportText).toContain('Verified:');
  });

  it('blocks sensitive data without echoing it in errors', () => {
    const secretAadhaar = '2345 6789 0123';
    const result = buildGrievancePrepDraft({
      jurisdictionId: 'maharashtra',
      issueId: 'supplementary_nutrition',
      locality: 'Pune District',
      summary: `Nutrition service gap reported with Aadhaar ${secretAadhaar} and phone 9876543210.`,
    });
    expect(result.ok).toBe(false);
    expect(result.errors.join(' ')).toContain('aadhaar');
    expect(result.errors.join(' ')).toContain('phone');
    expect(result.errors.join(' ')).not.toContain(secretAadhaar);
    expect(result.errors.join(' ')).not.toContain('9876543210');
  });

  it('blocks workplace harassment draft entry and points to SHe-Box', () => {
    const result = buildGrievancePrepDraft({
      jurisdictionId: 'maharashtra',
      issueId: 'workplace_harassment_note',
      locality: 'Any Area',
      summary: 'Attempting to enter details here should be rejected.',
    });
    expect(result.ok).toBe(false);
    expect(result.blockedSpecialRoute).toBe('she_box');
    expect(result.exportText).toBe('');
  });
});
