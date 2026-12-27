import { describe, expect, it } from 'vitest';
import {
  CARE_SPONSORSHIP_PATHWAYS,
  CATALOG_REFERENCE_DATE,
  DISTRICT_AUTHORITY_ROLES,
  OFFICIAL_PORTALS_DIRECTORY,
  PREPARATION_CHECKLIST_ITEMS,
  PROVENANCE_TYPES,
  SOURCE_BACKED_CAVEATS,
} from './catalog.js';
import {
  buildLocalPrepBrief,
  buildSchoolReentryPlan,
  evaluateCareContinuityPathway,
  evaluateFreshness,
  exportPrepSheetCsv,
  filterDistrictAuthorities,
  filterOfficialPortals,
  filterReferralDocuments,
  filterSourceCaveats,
  getVerifiedHelplines,
  summarizePrepChecklist,
  validatePrepDraft,
} from './navigatorEngine.js';

describe('childSponsorshipNavigator engine', () => {
  it('evaluates catalog verification freshness cleanly', () => {
    expect(evaluateFreshness('2026-12-27', CATALOG_REFERENCE_DATE).status).toBe('fresh');
    expect(evaluateFreshness('2026-08-01', CATALOG_REFERENCE_DATE).status).toBe('aging');
    expect(evaluateFreshness('2025-12-01', CATALOG_REFERENCE_DATE).status).toBe('stale');
    expect(evaluateFreshness('invalid-date', CATALOG_REFERENCE_DATE).status).toBe('unverified');
  });

  it('verifies all official catalog links and helplines strictly use HTTPS official domains', () => {
    const helplines = getVerifiedHelplines();
    expect(helplines.length).toBeGreaterThanOrEqual(5);
    helplines.forEach((line) => {
      expect(line.telHref.startsWith('tel:')).toBe(true);
      expect(line.safeSourceUrl.startsWith('https://')).toBe(true);
    });

    const portals = filterOfficialPortals();
    const officialPortals = portals.filter(
      (p) => p.provenance === PROVENANCE_TYPES.OFFICIAL_SOURCE,
    );
    const demoEntries = portals.filter(
      (p) => p.provenance === PROVENANCE_TYPES.ILLUSTRATIVE_DEMO,
    );
    expect(officialPortals.length).toBeGreaterThanOrEqual(10);
    expect(demoEntries).toHaveLength(1);
    officialPortals.forEach((p) => {
      expect(p.safeUrl.startsWith('https://')).toBe(true);
      expect(p.urlStatus).toBe('verified');
    });
    expect(demoEntries[0].name).toContain('[Illustrative Demo]');
    expect(demoEntries[0].safeUrl).toBe('');

    CARE_SPONSORSHIP_PATHWAYS.forEach((pathway) => {
      expect(pathway.officialUrl.startsWith('https://')).toBe(true);
    });
    DISTRICT_AUTHORITY_ROLES.forEach((auth) => {
      expect(auth.officialUrl.startsWith('https://')).toBe(true);
    });
    SOURCE_BACKED_CAVEATS.forEach((cav) => {
      expect(cav.sourceUrl.startsWith('https://')).toBe(true);
    });
  });

  it('routes child-protection hardship scenarios to Mission Vatsalya / CWC / DCPU pathways and never duplicates scholarships', () => {
    const res = evaluateCareContinuityPathway({
      hardshipSituation: 'kinship_extended_family',
      ageCareStage: 'elementary_rte',
      schoolingStatus: 'dropped_out_gap',
      areaContext: 'rural_area',
    });

    expect(res.isGeneralScholarshipRedirect).toBe(false);
    expect(res.duplicatesGeneralScholarshipCatalogue).toBe(false);
    expect(res.determinesBindingEligibility).toBe(false);
    expect(res.guaranteesSponsorshipOrAdmission).toBe(false);
    expect(res.submitsOfficialApplication).toBe(false);
    expect(res.protectsChildIdentityUnderSec74).toBe(true);

    const ids = res.recommendedPathways.map((p) => p.id);
    expect(ids).toContain('mission_vatsalya_preventive');
    expect(ids).toContain('kinship_foster_care_distinction');
    expect(ids).toContain('rte_samagra_school_continuity');
    expect(res.areaCaveat).toContain('72,000');
    expect(res.ageCaveat).toContain('RTE Act');
  });

  it('explicitly redirects general merit scholarship inquiries away from child-protection sponsorship', () => {
    const res = evaluateCareContinuityPathway({
      hardshipSituation: 'general_merit_scholarship_check',
      ageCareStage: 'secondary_adolescent',
      schoolingStatus: 'enrolled_at_risk',
      areaContext: 'urban_area',
    });

    expect(res.isGeneralScholarshipRedirect).toBe(true);
    expect(res.recommendedPathways).toHaveLength(0);
    expect(res.boundaryNotice).toContain('National Scholarship Portal');
    expect(res.areaCaveat).toContain('96,000');
  });

  it('builds elementary vs secondary school re-entry plans with RTE & UDISE+ Drop Box guidance', () => {
    const elemPlan = buildSchoolReentryPlan({
      transitionType: 'missing_tc_or_age_proof',
      classBand: 'classes_6_to_8',
      recordAvailability: 'missing_all_records',
    });
    expect(elemPlan.isElementaryRte).toBe(true);
    expect(elemPlan.guaranteesAdmission).toBe(false);
    expect(elemPlan.rteProtections.join(' ')).toContain('RTE Act Sec. 5');
    expect(elemPlan.recordRecoveryActions.join(' ')).toContain('UDISE+ PEN');
    expect(elemPlan.steps).toHaveLength(6);

    const secPlan = buildSchoolReentryPlan({
      transitionType: 'secondary_or_open_schooling',
      classBand: 'classes_11_to_12',
      recordAvailability: 'has_pen_no_tc',
    });
    expect(secPlan.isElementaryRte).toBe(false);
    expect(secPlan.rteProtections.join(' ')).toContain('NIOS');
  });

  it('filters district authorities, referral documents, and source caveats accurately', () => {
    const dcpuAuths = filterDistrictAuthorities({ roleScope: 'care_assessment', query: 'SIR' });
    expect(dcpuAuths.some((a) => a.id === 'auth_dcpu_dcpo')).toBe(true);
    expect(dcpuAuths.some((a) => a.id === 'auth_po_nic')).toBe(true);

    const docs = filterReferralDocuments({ categoryFilter: 'statutory_referral', query: 'ICP' });
    expect(docs.some((d) => d.id === 'doc_sir_icp')).toBe(true);

    const caveats = filterSourceCaveats({ topicFilter: 'closed_or_specific_window' });
    expect(caveats).toHaveLength(1);
    expect(caveats[0].id).toBe('cav_pmcares_window');
    expect(OFFICIAL_PORTALS_DIRECTORY.length).toBeGreaterThanOrEqual(12);
  });

  it('validates non-identifying drafts, summarizes checklist, builds redacted brief, and exports CWE-1236 CSV', () => {
    const bad = validatePrepDraft({
      childAlias: 'Child Name: Rohit',
      districtLabel: 'Pune',
      targetAuthorityId: 'dcpu_dcpo',
      hardshipSummary: 'Contact 9876543210',
      schoolTransferNote: 'Guaranteed sponsorship approval',
    });
    expect(bad.valid).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(3);

    const good = validatePrepDraft({
      childAlias: 'Child A — Class 6',
      districtLabel: 'Sample District',
      targetAuthorityId: 'dcpu_dcpo',
      hardshipSummary: 'Single-parent household requesting SIR scheduling.',
      schoolTransferNote: 'Seeking UDISE+ Drop Box check via BEO.',
      caregiverQuestions: 'Confirm State income circular.',
    });
    expect(good.valid).toBe(true);

    const summary = summarizePrepChecklist([PREPARATION_CHECKLIST_ITEMS[0].id]);
    expect(summary.completedCount).toBe(1);
    expect(summary.totalCount).toBe(12);

    const brief = buildLocalPrepBrief({
      childAlias: 'Child A — Class 6',
      caregiverQuestions: 'Phone 9876543210 please call',
      checkedIds: [PREPARATION_CHECKLIST_ITEMS[0].id],
    });
    expect(brief).toContain('PRIVACY GUARD (JJ ACT SEC. 74)'.replace('PRIVACY GUARD', 'Privacy Guard'));
    expect(brief).not.toContain('9876543210');
    expect(brief).toContain('[REDACTED-PHONE]');

    const csv = exportPrepSheetCsv({
      checkedIds: [PREPARATION_CHECKLIST_ITEMS[0].id],
      childAlias: '=CMD()',
      districtLabel: 'District X',
      caregiverQuestions: '+1+1 check 9876543210',
    });
    expect(csv).toContain('"\'=CMD()"');
    expect(csv).toContain('"\'+1+1 check [REDACTED-PHONE]"');
    expect(csv).not.toContain('9876543210');
  });
});
