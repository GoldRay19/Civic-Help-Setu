import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, JURISDICTION_PROFILES } from './catalog.js';
import {
  buildCorrectionReportDraft,
  buildDocumentChecklist,
  buildRedactedExport,
  daysBetweenIso,
  evaluateSourceStatus,
  filterSources,
  getApplicableSchemes,
  resolveJurisdictionRoute,
} from './engine.js';

describe('engine — freshness and source directory', () => {
  it('computes days between valid ISO dates and rejects invalid dates', () => {
    expect(daysBetweenIso('2026-04-15', '2026-12-28')).toBe(257);
    expect(daysBetweenIso('2026-13-40', '2026-12-28')).toBeNull();
  });

  it('auto-promotes verified records older than 180 days to [OUTDATED]', () => {
    const delhiSource = OFFICIAL_SOURCES.find((s) => s.id === 'dl-labour-districts');
    const result = evaluateSourceStatus(delhiSource, '2026-12-28');
    expect(result.status).toBe('outdated');
    expect(result.badge).toBe('[OUTDATED]');
    expect(result.ageDays).toBeGreaterThan(180);
  });

  it('preserves conflicting, incomplete, and unavailable states transparently', () => {
    const mh = OFFICIAL_SOURCES.find((s) => s.id === 'mh-labour-home');
    const up = OFFICIAL_SOURCES.find((s) => s.id === 'up-labour');
    const fallback = OFFICIAL_SOURCES.find((s) => s.id === 'india-services');
    expect(evaluateSourceStatus(mh).badge).toBe('[CONFLICT]');
    expect(evaluateSourceStatus(up).badge).toBe('[INCOMPLETE]');
    expect(evaluateSourceStatus(fallback).badge).toBe('[UNAVAILABLE]');
  });

  it('filters sources by tier, status, geography, and search query', () => {
    const outdated = filterSources({ status: 'outdated' });
    expect(outdated.length).toBeGreaterThanOrEqual(2);
    expect(outdated.every((s) => s.evaluation.status === 'outdated')).toBe(true);

    const mhSources = filterSources({ jurisdictionId: 'maharashtra', query: 'Maharashtra' });
    expect(mhSources.some((s) => s.id === 'mh-labour-home')).toBe(true);

    const empty = filterSources({ query: 'zzz-nonexistent-term-999' });
    expect(empty).toHaveLength(0);
  });
});

describe('engine — jurisdiction routing and edge cases', () => {
  it('routes all jurisdictions cleanly with valid primary sources', () => {
    for (const profile of JURISDICTION_PROFILES) {
      const route = resolveJurisdictionRoute({ jurisdictionId: profile.id });
      expect(route.jurisdiction.id).toBe(profile.id);
      expect(route.sources.length).toBeGreaterThan(0);
      expect(route.primarySource).not.toBeNull();
    }
  });

  it('raises fraud alert and routes to central reporting when money/OTP is demanded', () => {
    const route = resolveJurisdictionRoute({
      jurisdictionId: 'karnataka',
      tierId: 'state',
      moneyDemanded: true,
    });
    expect(route.recommendedTier.id).toBe('central');
    expect(route.warnings.some((w) => w.id === 'fraud_alert' && w.severity === 'high')).toBe(true);
  });

  it('routes lost OTP access to local assisted channel (CSC)', () => {
    const route = resolveJurisdictionRoute({
      areaType: 'rural',
      otpAccessLost: true,
    });
    expect(route.recommendedTier.id).toBe('local_body');
    expect(route.authorityLabel).toContain('Gram Panchayat');
    expect(route.warnings.some((w) => w.id === 'otp_lost')).toBe(true);
  });

  it('flags dual registration conflict for e-Shram + State BOCW card', () => {
    const route = resolveJurisdictionRoute({
      jurisdictionId: 'tamil_nadu',
      workerCategoryId: 'construction_bocw',
      hasEshramUan: true,
      hasStateBoardCard: true,
    });
    expect(route.recommendedTier.id).toBe('state');
    expect(route.warnings.some((w) => w.id === 'dual_registration')).toBe(true);
  });

  it('flags conflicting, incomplete, unavailable, and outdated jurisdictions', () => {
    expect(
      resolveJurisdictionRoute({ jurisdictionId: 'maharashtra' }).warnings.some(
        (w) => w.id === 'jurisdiction_conflict'
      )
    ).toBe(true);
    expect(
      resolveJurisdictionRoute({ jurisdictionId: 'uttar_pradesh' }).warnings.some(
        (w) => w.id === 'jurisdiction_gap'
      )
    ).toBe(true);
    expect(
      resolveJurisdictionRoute({ jurisdictionId: 'other_state_ut' }).warnings.some(
        (w) => w.id === 'jurisdiction_gap'
      )
    ).toBe(true);
    expect(
      resolveJurisdictionRoute({ jurisdictionId: 'delhi_nct' }).warnings.some(
        (w) => w.id === 'jurisdiction_outdated'
      )
    ).toBe(true);
  });

  it('routes street vendor scheme linkage to ULB local body', () => {
    const route = resolveJurisdictionRoute({
      workerCategoryId: 'street_vendor',
      taskId: 'scheme_linkage',
      areaType: 'urban',
    });
    expect(route.recommendedTier.id).toBe('local_body');
    expect(route.warnings.some((w) => w.id === 'vendor_ulb')).toBe(true);
  });
});

describe('engine — checklists, schemes, exports, and correction drafts', () => {
  it('tailors document checklists by worker category and task and calculates progress', () => {
    const bocw = buildDocumentChecklist({
      workerCategoryId: 'construction_bocw',
      taskId: 'scheme_linkage',
      checkedDocIds: ['aadhaar_masked_check', 'work_days_proof'],
    });
    expect(bocw.items.some((i) => i.id === 'work_days_proof')).toBe(true);
    expect(bocw.completed).toBe(2);
    expect(bocw.percent).toBeGreaterThan(0);

    const vendor = buildDocumentChecklist({
      workerCategoryId: 'street_vendor',
      taskId: 'scheme_linkage',
    });
    expect(vendor.items.some((i) => i.id === 'vending_ulb_record')).toBe(true);
    expect(vendor.items.some((i) => i.id === 'work_days_proof')).toBe(false);
  });

  it('returns relevant schemes and keeps illustrative demo explicitly tagged', () => {
    const migrantSchemes = getApplicableSchemes('interstate_migrant');
    expect(migrantSchemes.some((s) => s.id === 'ration_onorc')).toBe(true);

    const constructionSchemes = getApplicableSchemes('construction_bocw');
    expect(constructionSchemes.some((s) => s.id === 'bocw_state_welfare')).toBe(true);
    expect(
      constructionSchemes.some((s) => s.dataKind === 'illustrative_demo')
    ).toBe(true);
  });

  it('redacts sensitive data in both JSON and TXT exports', () => {
    const exp = buildRedactedExport(
      {
        jurisdictionId: 'maharashtra',
        notes: 'Phone 9876543210, Aadhaar 1234 5678 9012, OTP: 456789, IFSC SBIN0001234',
        followUpNote: 'UPI worker@okaxis Name: Ramesh Kumar',
      },
      'txt'
    );
    expect(exp.content).not.toContain('9876543210');
    expect(exp.content).not.toContain('1234 5678 9012');
    expect(exp.content).not.toContain('456789');
    expect(exp.content).not.toContain('SBIN0001234');
    expect(exp.content).not.toContain('worker@okaxis');
    expect(exp.content).not.toContain('Ramesh Kumar');
    expect(exp.payload.transmitted).toBe(false);
  });

  it('validates correction drafts and blocks sensitive values without echoing them', () => {
    const bad = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      officialUrl: 'https://fake-portal.example.com/',
      summary: 'Too short',
    });
    expect(bad.valid).toBe(false);
    expect(bad.blockedForPrivacy).toBe(false);

    const leaked = buildCorrectionReportDraft({
      issueType: 'authority_change',
      geography: 'Karnataka',
      officialUrl: 'https://labour.karnataka.gov.in/',
      summary: 'Portal failed for phone 9876543210 and email user@example.org during check',
    });
    expect(leaked.valid).toBe(false);
    expect(leaked.blockedForPrivacy).toBe(true);
    expect(leaked.errors.join(' ')).not.toContain('9876543210');
    expect(leaked.errors.join(' ')).not.toContain('user@example.org');

    const ok = buildCorrectionReportDraft({
      issueType: 'rule_version',
      geography: 'Uttar Pradesh',
      officialUrl: 'https://uplabour.gov.in/?ref=strip-me',
      summary: 'Updated district labour office checklist circular needs review for rule version.',
    });
    expect(ok.valid).toBe(true);
    expect(ok.draft.transmitted).toBe(false);
    expect(ok.draft.officialUrl).toBe('https://uplabour.gov.in/');
  });
});
