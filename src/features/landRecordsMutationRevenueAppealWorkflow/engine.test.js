import { describe, expect, it } from 'vitest';
import { JURISDICTION_PROFILES } from './catalog.js';
import {
  buildHearingChecklist,
  buildSafeExportCsv,
  buildSafeExportJson,
  buildSafeExportText,
  buildWorkflowPlan,
  computeMutationVsTitleAdvisory,
  estimateIllustrativeDeadlines,
  evaluateDocumentDependencies,
  evaluateSourceFreshness,
  resolveJurisdictionProfile,
} from './engine.js';

describe('evaluateSourceFreshness', () => {
  it('marks freshly verified allowlisted HTTPS sources as verified', () => {
    const res = evaluateSourceFreshness({
      catalogStatus: 'verified',
      sourceUrl: 'https://upbhulekh.gov.in/',
      lastVerifiedDate: '2026-12-20',
      referenceDate: '2026-12-29',
    });
    expect(res.status).toBe('verified');
    expect(res.ageDays).toBe(9);
  });

  it('classifies aging, stale, and expired thresholds accurately', () => {
    expect(
      evaluateSourceFreshness({
        sourceUrl: 'https://mahabhumi.gov.in/',
        lastVerifiedDate: '2026-08-01',
        referenceDate: '2026-12-29',
      }).status,
    ).toBe('aging');
    expect(
      evaluateSourceFreshness({
        sourceUrl: 'https://mahabhumi.gov.in/',
        lastVerifiedDate: '2026-04-01',
        referenceDate: '2026-12-29',
      }).status,
    ).toBe('stale');
    expect(
      evaluateSourceFreshness({
        sourceUrl: 'https://mahabhumi.gov.in/',
        lastVerifiedDate: '2025-01-01',
        referenceDate: '2026-12-29',
      }).status,
    ).toBe('expired');
  });

  it('downgrades unallowlisted, non-HTTPS, missing, future, conflicting, and unavailable entries', () => {
    expect(
      evaluateSourceFreshness({
        sourceUrl: 'https://unofficial.example.com/',
        lastVerifiedDate: '2026-12-29',
      }).status,
    ).toBe('missing');
    expect(
      evaluateSourceFreshness({
        sourceUrl: 'http://upbhulekh.gov.in/',
        lastVerifiedDate: '2026-12-29',
      }).status,
    ).toBe('missing');
    expect(
      evaluateSourceFreshness({
        sourceUrl: 'https://upbhulekh.gov.in/',
        lastVerifiedDate: '2027-01-10',
        referenceDate: '2026-12-29',
      }).status,
    ).toBe('conflicting');
    expect(evaluateSourceFreshness({ catalogStatus: 'unavailable' }).status).toBe('unavailable');
    expect(evaluateSourceFreshness({ catalogStatus: 'conflicting' }).status).toBe('conflicting');
    expect(evaluateSourceFreshness({ catalogStatus: 'missing' }).status).toBe('missing');
  });
});

describe('jurisdiction differences and fallback', () => {
  it('distinguishes terminology and statutory frameworks across all 7 states', () => {
    expect(resolveJurisdictionProfile('UP').profile.terminology.mutationTerm).toContain('Dakhil-Kharij');
    expect(resolveJurisdictionProfile('MH').profile.terminology.mutationTerm).toContain('Ferfar');
    expect(resolveJurisdictionProfile('KA').profile.terminology.rorTerm).toContain('RTC');
    expect(resolveJurisdictionProfile('TN').profile.terminology.mutationTerm).toContain('Patta');
    expect(resolveJurisdictionProfile('MP').profile.terminology.mutationTerm).toContain('Namantaran');
    expect(resolveJurisdictionProfile('RJ').profile.terminology.rorTerm).toContain('Jamabandi');
    expect(resolveJurisdictionProfile('GJ').profile.terminology.mutationTerm).toContain('VF-6');
  });

  it('uses explicit OTHER fallback without fabricating values for unknown state IDs', () => {
    const unknown = resolveJurisdictionProfile('ZZ');
    expect(unknown.isFallback).toBe(true);
    expect(unknown.profile.id).toBe('OTHER');
    expect(unknown.profile.fees.catalogStatus).toBe('unavailable');
    expect(unknown.profile.timelines.every((t) => t.valueDays === null)).toBe(true);
  });

  it('ensures every state portal URL in catalog is HTTPS and passes allowlist', () => {
    for (const profile of Object.values(JURISDICTION_PROFILES)) {
      const plan = buildWorkflowPlan({ stateId: profile.id });
      for (const portal of plan.portals) {
        expect(portal.safeUrl.startsWith('https://')).toBe(true);
      }
    }
  });
});

describe('core branching: triggers, dependencies, and mutation vs title', () => {
  it('branches document lists across inheritance, sale, partition, and will_or_decree', () => {
    const inh = evaluateDocumentDependencies('inheritance', {});
    const sale = evaluateDocumentDependencies('sale', {});
    const part = evaluateDocumentDependencies('partition', {});
    const will = evaluateDocumentDependencies('will_or_decree', {});

    expect(inh.items.some((i) => i.id === 'legal_heir_list')).toBe(true);
    expect(inh.items.some((i) => i.id === 'registered_deed')).toBe(false);
    expect(sale.items.some((i) => i.id === 'registered_deed')).toBe(true);
    expect(part.items.some((i) => i.id === 'partition_instrument')).toBe(true);
    expect(will.items.some((i) => i.id === 'will_or_court_decree_doc')).toBe(true);
  });

  it('marks downstream documents blocked until prerequisite RoR / death cert are checked', () => {
    const step0 = evaluateDocumentDependencies('inheritance', {});
    const heir0 = step0.items.find((d) => d.id === 'legal_heir_list');
    expect(heir0.dependencyState).toBe('blocked');

    const step1 = evaluateDocumentDependencies('inheritance', { ror_extract: true, death_certificate: true });
    const heir1 = step1.items.find((d) => d.id === 'legal_heir_list');
    expect(heir1.dependencyState).toBe('actionable');
    expect(step1.isCoreReady).toBe(false);

    const step2 = evaluateDocumentDependencies('inheritance', {
      ror_extract: true,
      death_certificate: true,
      legal_heir_list: true,
      notice_proof: true,
    });
    expect(step2.isCoreReady).toBe(true);
  });

  it('routes contested Wills and title disputes to Civil Court advisory', () => {
    const contestedWill = computeMutationVsTitleAdvisory('will_or_decree', 'objection_raised');
    expect(contestedWill.routeLevel).toBe('civil_court_required');

    const titleDispute = computeMutationVsTitleAdvisory('sale', 'title_or_will_disputed');
    expect(titleDispute.routeLevel).toBe('civil_court_required');

    const noticeDefect = computeMutationVsTitleAdvisory('inheritance', 'notice_not_served');
    expect(noticeDefect.routeLevel).toBe('revenue_appeal_procedural');

    const routine = computeMutationVsTitleAdvisory('sale', 'undisputed');
    expect(routine.routeLevel).toBe('revenue_routine');
  });

  it('tailors hearing checklist items to dispute posture and trigger', () => {
    const routineSale = buildHearingChecklist('sale', 'undisputed', {});
    const disputedWill = buildHearingChecklist('will_or_decree', 'objection_raised', {});
    expect(routineSale.items.some((i) => i.id === 'hr_original_deed')).toBe(true);
    expect(routineSale.items.some((i) => i.id === 'hr_speaking_order')).toBe(false);
    expect(disputedWill.items.some((i) => i.id === 'hr_will_warning')).toBe(true);
    expect(disputedWill.items.some((i) => i.id === 'hr_speaking_order')).toBe(true);
  });
});

describe('timeline calculations and failure cases', () => {
  it('computes illustrative due dates only for verified numeric statutory windows', () => {
    const mp = estimateIllustrativeDeadlines('MP', '2026-12-01', '2026-12-29');
    expect(mp.anchorValid).toBe(true);
    const appeal = mp.items.find((t) => t.id === 'mp_first_appeal');
    expect(appeal.estimatedDueDate).toBe('2027-01-15');

    const ka = estimateIllustrativeDeadlines('KA', '2026-12-01', '2026-12-29');
    const rev = ka.items.find((t) => t.id === 'ka_revision');
    expect(rev.estimatedDueDate).toBe('');
    expect(rev.freshness.status).toBe('missing');
  });

  it('discloses conflicting windows (Gujarat Sec. 135D) transparently', () => {
    const gj = estimateIllustrativeDeadlines('GJ', '2026-12-01', '2026-12-29');
    const notice = gj.items.find((t) => t.id === 'gj_135d_notice');
    expect(notice.freshness.status).toBe('conflicting');
    expect(notice.dateNote).toContain('baseline only');
  });

  it('refuses to calculate dates for invalid anchor dates or OTHER fallback', () => {
    const bad = estimateIllustrativeDeadlines('UP', '2026-02-30', '2026-12-29');
    expect(bad.anchorValid).toBe(false);
    expect(bad.items.every((i) => i.estimatedDueDate === '')).toBe(true);

    const other = estimateIllustrativeDeadlines('OTHER', '2026-12-01', '2026-12-29');
    expect(other.items.every((i) => i.estimatedDueDate === '')).toBe(true);
    expect(other.items.every((i) => i.freshness.status === 'unavailable')).toBe(true);
  });
});

describe('safe exports', () => {
  it('redacts sensitive details and neutralizes CSV formula injection', () => {
    const plan = buildWorkflowPlan({ stateId: 'UP', triggerId: 'inheritance' });
    const notes = [
      {
        title: '=SUM(A1:A2) Note',
        body: 'Call 9876543210 or Aadhaar 1234 5678 9012, email test@example.com',
        stageId: 'hearing',
        noteDate: '2026-12-20',
      },
    ];

    const txt = buildSafeExportText(plan, notes);
    expect(txt).not.toContain('9876543210');
    expect(txt).not.toContain('1234 5678 9012');
    expect(txt).not.toContain('test@example.com');

    const json = JSON.parse(buildSafeExportJson(plan, notes));
    expect(json.dataKind).toBe('informational_preparation_summary_not_government_filing');
    expect(json.notes[0].body).toContain('[REDACTED_');

    const csv = buildSafeExportCsv(plan, notes);
    expect(csv).toContain(`"'=SUM(A1:A2) Note"`);
    expect(csv).not.toContain('9876543210');
  });
});
