import { describe, expect, it } from 'vitest';
import {
  buildConsultationBrief,
  diffDays,
  evaluateMaintenanceRoutes,
  evaluateSourceFreshness,
  exportChecklistAndResourcesCsv,
  filterForumJurisdictions,
  filterOfficialResources,
  filterStatutoryRoutes,
  isValidIsoDate,
  summarizeChecklist,
  validateConsultationDraft,
} from './explainerEngine.js';

describe('explainerEngine (#3303)', () => {
  it('validates ISO calendar dates and computes day diffs safely', () => {
    expect(isValidIsoDate('2026-12-27')).toBe(true);
    expect(isValidIsoDate('2026-02-30')).toBe(false);
    expect(diffDays('2026-12-20', '2026-12-27')).toBe(7);
    expect(evaluateSourceFreshness('2026-12-20', '2026-12-27').status).toBe('fresh');
    expect(evaluateSourceFreshness('2026-08-01', '2026-12-27').status).toBe('aging');
    expect(evaluateSourceFreshness('2026-01-01', '2026-12-27').status).toBe('stale');
    expect(evaluateSourceFreshness('', '2026-12-27').status).toBe('unverified');
  });

  it('distinguishes Family Court vs JMFC fallback for BNSS Sec. 144 and never predicts amounts', () => {
    const withFamilyCourt = evaluateMaintenanceRoutes({
      claimantRole: 'spouse_wife',
      casePosture: 'standalone_maintenance',
      forumPresence: 'family_court_exists',
    });
    expect(withFamilyCourt.primaryRoutes[0].id).toBe('bnss_144');
    expect(withFamilyCourt.primaryRoutes[0].competentForum).toContain('Family Court');
    expect(withFamilyCourt.predictsMaintenanceAmount).toBe(false);
    expect(withFamilyCourt.predictsOutcome).toBe(false);
    expect(withFamilyCourt.hasLegallyValidatedCalculator).toBe(false);
    expect(withFamilyCourt.determinesEligibilityOrJurisdiction).toBe(false);
    expect(withFamilyCourt.submitsCourtFiling).toBe(false);

    const withoutFamilyCourt = evaluateMaintenanceRoutes({
      claimantRole: 'spouse_wife',
      casePosture: 'standalone_maintenance',
      forumPresence: 'no_family_court_or_unsure',
    });
    expect(withoutFamilyCourt.primaryRoutes[0].competentForum).toContain('JMFC');
  });

  it('prioritizes urgent protection and PWDVA when coercion or domestic violence is present', () => {
    const result = evaluateMaintenanceRoutes({
      claimantRole: 'spouse_wife',
      casePosture: 'domestic_violence_safety',
      coercionOrUrgentRisk: 'immediate_danger_or_eviction',
    });
    expect(result.safetyPriority.isUrgent).toBe(true);
    expect(result.safetyPriority.headline).toContain('112');
    expect(result.primaryRoutes.map((r) => r.id)).toEqual(['pwdva_20', 'bnss_144']);
  });

  it('routes parents/senior citizens to MWPSC SDM Tribunal and surfaces Section 12 election rule', () => {
    const result = evaluateMaintenanceRoutes({
      claimantRole: 'parent_senior',
      casePosture: 'property_transfer_neglect',
      existingProceeding: 'prior_order_or_pending',
    });
    expect(result.primaryRoutes[0].id).toBe('mwpsc_2007');
    expect(result.primaryRoutes[0].competentForum).toContain('SDM');
    expect(result.overlapNotices.some((n) => n.includes('Section 12'))).toBe(true);
    expect(result.overlapNotices.some((n) => n.includes('Rajnesh v. Neha'))).toBe(true);
  });

  it('notes statutory exclusion of husbands from BNSS Sec. 144 and routes to HMA/personal law', () => {
    const result = evaluateMaintenanceRoutes({
      claimantRole: 'spouse_husband',
      personalLawContext: 'hindu_buddhist_sikh_jain',
      casePosture: 'ancillary_matrimonial',
    });
    expect(result.primaryRoutes.map((r) => r.id)).toEqual(['hma_24_25']);
    expect(result.overlapNotices.some((n) => n.includes('not husbands'))).toBe(true);
  });

  it('filters statutory routes, forum jurisdictions, and verified official resources cleanly', () => {
    expect(filterStatutoryRoutes('Section 23').some((r) => r.id === 'mwpsc_2007')).toBe(true);
    expect(filterForumJurisdictions('SDO / SDM')).toHaveLength(1);
    expect(filterForumJurisdictions('SDO / SDM')[0].id).toBe('sdm_tribunal');

    const officialOnly = filterOfficialResources({ provenance: 'official_portal' });
    expect(officialOnly.length).toBeGreaterThanOrEqual(10);
    officialOnly.forEach((item) => {
      expect(item.isIllustrativeDemo).toBe(false);
      expect(item.safeUrl).toMatch(/^https:\/\/(?:.+\.(?:gov|nic)\.in|(?:www\.)?tele-law\.in)/);
    });

    const demoOnly = filterOfficialResources({ provenance: 'illustrative_demo' });
    expect(demoOnly).toHaveLength(1);
    expect(demoOnly[0].isIllustrativeDemo).toBe(true);
    expect(demoOnly[0].safeUrl).toBe('');
  });

  it('validates drafts, summarizes checklist, builds neutral brief, and exports CWE-1236-safe CSV', () => {
    const summary = summarizeChecklist(['chk_safety_first', 'chk_confirm_forum']);
    expect(summary.total).toBe(12);
    expect(summary.completed).toBe(2);

    expect(validateConsultationDraft({ factualContext: '', questionsForCounsel: '' }).valid).toBe(
      false,
    );
    expect(
      validateConsultationDraft({
        factualContext: 'Reach test@example.org',
        questionsForCounsel: 'Which forum applies?',
      }).valid,
    ).toBe(false);
    expect(
      validateConsultationDraft({
        factualContext: 'Will definitely get ₹30,000 maintenance',
        questionsForCounsel: 'When do I receive it?',
      }).valid,
    ).toBe(false);

    const validCheck = validateConsultationDraft({
      districtLabel: 'Pune, Maharashtra',
      factualContext: 'Separated in 2025; caring for minor child.',
      questionsForCounsel: 'Does Family Court hear BNSS Sec. 144 here?',
    });
    expect(validCheck.valid).toBe(true);

    const brief = buildConsultationBrief({
      claimantRole: 'spouse_wife',
      districtLabel: 'Pune, Maharashtra',
      factualContext: 'Separated in 2025; caring for minor child.',
      questionsForCounsel: 'Does Family Court hear BNSS Sec. 144 here?',
      checkedIds: ['chk_safety_first'],
    });
    expect(brief).toContain('NO AMOUNT OR OUTCOME PREDICTION');
    expect(brief).toContain('https://nalsa.gov.in/legal-aid/');
    expect(brief).toContain('15100');

    const csv = exportChecklistAndResourcesCsv(['chk_safety_first']);
    expect(csv).toContain('"Preparation Checklist"');
    expect(csv).toContain('"Checked locally"');
    expect(csv).toContain('https://nalsa.gov.in/legal-aid/');
  });
});
