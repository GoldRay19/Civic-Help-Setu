import { describe, it, expect } from 'vitest';
import {
  CROP_INVENTORY_STATUS,
  EVIDENCE_STATUS,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPE,
  RULE_FIXTURES,
  RULE_SCOPE_TIER,
  VERIFICATION_STATUS,
} from '../data/cropLossCompensationData.js';
import {
  CropLossCompensationStore,
  buildLayeredCropLossPlan,
  buildPrintableCaseSummary,
  classifyCropLossClaim,
  compareSeasonRuleVersions,
  deriveJurisdictionLayer,
  detectDuplicateCropLossItem,
  detectDuplicateEvidenceItem,
  evaluateRuleAuthoritativeStatus,
  exportCaseSummaryJson,
  exportCaseSummaryMarkdown,
  getChecklistProgress,
  getJurisdictionBreakdown,
  projectSafeRuleView,
  redactSensitiveText,
  safeHttpUrl,
  validateNoCredentialsOrSensitivePII,
} from './cropLossCompensationService.js';

describe('cropLossCompensationService (#3805)', () => {
  it('separates Crop Insurance, Disaster Relief, State Crop Relief, Dual-Track, and Appeal pathways', () => {
    const dual = classifyCropLossClaim({
      hasCropInsuranceEnrolment: true,
      isNotifiedDisasterOrRevenueSurvey: true,
      cropStage: 'STANDING',
      perilType: 'HAILSTORM',
    });
    expect(dual.classificationId).toBe('DUAL_TRACK_MULTI_AGENCY');
    expect(dual.dualTrackRequired).toBe(true);
    expect(dual.guidanceNote).toContain('separate agencies');

    const appeal = classifyCropLossClaim({
      involvesRejectionOrOverdueSurvey: true,
      pathwayHint: 'CLAIM_REJECTION_OR_APPEAL',
    });
    expect(appeal.classificationId).toBe('APPEAL_AND_GRIEVANCE_ESCALATION');
    expect(appeal.competentForum).toContain('DGRC');

    const disasterOnly = classifyCropLossClaim({
      hasCropInsuranceEnrolment: false,
      isNotifiedDisasterOrRevenueSurvey: true,
      pathwayHint: 'DISASTER_INPUT_SUBSIDY',
    });
    expect(disasterOnly.classificationId).toBe('SEPARATE_DISASTER_RELIEF_REVENUE');
    expect(disasterOnly.guidanceNote).toContain('NOT a commercial insurance claim');

    const stateScheme = classifyCropLossClaim({
      hasCropInsuranceEnrolment: false,
      hasStateCropReliefScheme: true,
      pathwayHint: 'STATE_CROP_RELIEF_SCHEME',
    });
    expect(stateScheme.classificationId).toBe('SEPARATE_STATE_CROP_RELIEF');

    const postHarvest = classifyCropLossClaim({
      hasCropInsuranceEnrolment: true,
      cropStage: 'CUT_DRYING_POST_HARVEST',
      perilType: 'CYCLONE_UNSEASONAL_RAIN',
      pathwayHint: 'LOCALISED_INDIVIDUAL_LOSS',
    });
    expect(postHarvest.classificationId).toBe('SEPARATE_INSURANCE_LOCALISED_OR_POST_HARVEST');

    const areaApproach = classifyCropLossClaim({
      hasCropInsuranceEnrolment: true,
      cropStage: 'STANDING',
      perilType: 'DROUGHT_DRY_SPELL',
      pathwayHint: 'AREA_APPROACH_CCE_CLAIM',
    });
    expect(areaApproach.classificationId).toBe('SEPARATE_INSURANCE_AREA_APPROACH');
  });

  it('separates Central rules, State rules, and Local procedures and keeps agency channels distinct', () => {
    const plan = buildLayeredCropLossPlan({
      state: 'Maharashtra',
      district: 'Nagpur',
      season: 'KHARIF',
      seasonYear: '2026-27',
      pathway: 'LOCALISED_INDIVIDUAL_LOSS',
      referenceDate: '2026-12-28',
    });

    expect(plan.layeredRules.centralRules.length).toBeGreaterThan(0);
    expect(
      plan.layeredRules.centralRules.every((r) => r.scopeTier === RULE_SCOPE_TIER.CENTRAL)
    ).toBe(true);
    expect(
      plan.layeredRules.stateRules.every(
        (r) => r.scopeTier === RULE_SCOPE_TIER.STATE && r.geography.state === 'Maharashtra'
      )
    ).toBe(true);
    expect(
      plan.layeredRules.localProcedures.every(
        (r) => r.scopeTier === RULE_SCOPE_TIER.LOCAL && r.geography.district === 'Nagpur'
      )
    ).toBe(true);

    expect(plan.agencySeparation.cropInsuranceRules.length).toBeGreaterThan(0);
    expect(plan.agencySeparation.disasterReliefRules.length).toBeGreaterThan(0);
    expect(plan.cropInsuranceRoute.portalUrl).toBe('https://pmfby.gov.in/');
    expect(plan.disasterReliefRoute.portalUrl).toBe(
      'https://rnr.maharashtra.gov.in/en/relief-and-rehabilitation-dbt/'
    );
    expect(plan.guardrails.informationalOnlyNotice).toContain('does NOT submit');
    expect(plan.guardrails.informationalOnlyNotice).toContain('does NOT provide legal advice');
  });

  it('handles state variations across Jharkhand, Uttar Pradesh, West Bengal, Rajasthan, Tamil Nadu, and Bihar', () => {
    const jharkhand = buildLayeredCropLossPlan({
      state: 'Jharkhand',
      district: 'Ranchi',
      season: 'KHARIF',
      seasonYear: '2026-27',
      pathway: 'STATE_CROP_RELIEF_SCHEME',
      referenceDate: '2026-12-28',
    });
    expect(jharkhand.stateReliefRoute.hasVerifiedStateScheme).toBe(true);
    expect(jharkhand.stateReliefRoute.portalUrl).toBe('https://www.jrfry.jharkhand.gov.in/en/');

    const upLucknow = buildLayeredCropLossPlan({
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      season: 'RABI',
      seasonYear: '2026-27',
      pathway: 'DISASTER_INPUT_SUBSIDY',
      referenceDate: '2026-12-28',
    });
    expect(upLucknow.disasterReliefRoute.portalUrl).toBe('https://rahat.up.gov.in/');
    expect(upLucknow.layeredRules.localProcedures).toHaveLength(1);

    const wb = buildLayeredCropLossPlan({
      state: 'West Bengal',
      season: 'KHARIF',
      seasonYear: '2026-27',
      referenceDate: '2026-12-28',
    });
    expect(wb.stateReliefRoute.portalUrl).toBe('https://banglarbhumi.gov.in/');

    const bihar = buildLayeredCropLossPlan({
      state: 'Bihar',
      season: 'KHARIF',
      seasonYear: '2026-27',
      referenceDate: '2026-12-28',
    });
    expect(bihar.warnings.humanVerificationRequired).toBe(true);
    const brRule = bihar.layeredRules.stateRules.find(
      (r) => r.id === 'state-br-biharbhumi-crop-verification'
    );
    expect(brRule.evaluation.authoritativeStatus).toBe(VERIFICATION_STATUS.INCOMPLETE);
    expect(brRule.evaluation.canExposeMetrics).toBe(false);
    expect(brRule.displayedBenefitAmountInfo).toContain('UNAVAILABLE');
  });

  it('handles missing state/district rules without inventing deadlines, fees, or payout amounts', () => {
    const missing = buildLayeredCropLossPlan({
      state: 'Assam',
      district: 'Kamrup',
      season: 'KHARIF',
      seasonYear: '2026-27',
      referenceDate: '2026-12-28',
    });

    expect(missing.layeredRules.stateRules).toHaveLength(0);
    expect(missing.warnings.humanVerificationRequired).toBe(true);
    expect(missing.warnings.missingDataFlags.some((f) => f.code === 'MISSING_STATE_RULE')).toBe(
      true
    );
    expect(missing.warnings.missingDataFlags.some((f) => f.code === 'MISSING_LOCAL_PROCEDURE')).toBe(
      true
    );
    expect(missing.disasterReliefRoute.benefitGuidance).toContain('UNAVAILABLE');
    expect(missing.stateReliefRoute.benefitGuidance).toContain('UNAVAILABLE');
  });

  it('supports source-season versioning, changed/superseded rules, and season mismatches', () => {
    const mhPlan = buildLayeredCropLossPlan({
      state: 'Maharashtra',
      district: 'Nagpur',
      season: 'KHARIF',
      seasonYear: '2026-27',
      includeSuperseded: false,
      referenceDate: '2026-12-28',
    });
    expect(mhPlan.warnings.changedRuleAlerts).toHaveLength(1);
    expect(mhPlan.warnings.changedRuleAlerts[0].id).toBe('state-mh-pmfby-kharif-2026-v1');

    const v2Rule = mhPlan.layeredRules.stateRules.find(
      (r) => r.id === 'state-mh-pmfby-kharif-2026-v2'
    );
    expect(v2Rule.evaluation.canExposeMetrics).toBe(true);
    expect(v2Rule.versionDiffs.length).toBeGreaterThan(0);

    const v1Raw = RULE_FIXTURES.find((r) => r.id === 'state-mh-pmfby-kharif-2026-v1');
    const v2Raw = RULE_FIXTURES.find((r) => r.id === 'state-mh-pmfby-kharif-2026-v2');
    const diffs = compareSeasonRuleVersions(v1Raw, v2Raw);
    expect(diffs.some((d) => d.field === 'Edition Version')).toBe(true);

    const v1Eval = evaluateRuleAuthoritativeStatus(v1Raw, { referenceDate: '2026-12-28' });
    expect(v1Eval.canExposeMetrics).toBe(false);
    expect(v1Eval.sourceExpiryWarning).toBe('CHANGED_RULE');

    const wrongSeasonYear = buildLayeredCropLossPlan({
      state: 'Maharashtra',
      district: 'Nagpur',
      season: 'KHARIF',
      seasonYear: '2027-28',
      referenceDate: '2026-12-28',
    });
    expect(wrongSeasonYear.warnings.seasonVersionWarnings.length).toBeGreaterThan(0);
    expect(wrongSeasonYear.warnings.humanVerificationRequired).toBe(true);
  });

  it('flags stale links, stale (>90d) rules, expiring-soon rules, unavailable PDFs, and conflicting circulars while hiding unverified metrics', () => {
    const varanasi = buildLayeredCropLossPlan({
      state: 'Uttar Pradesh',
      district: 'Varanasi',
      referenceDate: '2026-12-28',
    });
    expect(varanasi.warnings.staleLinkAlerts.some((r) => r.id === 'local-up-varanasi-stale-link')).toBe(
      true
    );
    const vnsRule = varanasi.layeredRules.localProcedures.find(
      (r) => r.id === 'local-up-varanasi-stale-link'
    );
    expect(vnsRule.evaluation.canExposeMetrics).toBe(false);
    expect(vnsRule.displayedDeadlineInfo).toContain('UNAVAILABLE');
    expect(vnsRule.displayedFeeInfo).toContain('UNAVAILABLE');

    const rajasthan = buildLayeredCropLossPlan({
      state: 'Rajasthan',
      referenceDate: '2026-12-28',
    });
    const rjRule = rajasthan.layeredRules.stateRules.find(
      (r) => r.id === 'state-rj-sdrf-historical'
    );
    expect(rjRule.evaluation.authoritativeStatus).toBe(VERIFICATION_STATUS.STALE);
    expect(rjRule.evaluation.canExposeMetrics).toBe(false);
    expect(rjRule.displayedBenefitAmountInfo).toContain('UNAVAILABLE');

    const tamilNadu = buildLayeredCropLossPlan({
      state: 'Tamil Nadu',
      referenceDate: '2026-12-28',
    });
    const tnUnavailable = tamilNadu.layeredRules.stateRules.find(
      (r) => r.id === 'state-tn-disaster-crop-unavailable'
    );
    expect(tnUnavailable.evaluation.authoritativeStatus).toBe(VERIFICATION_STATUS.UNAVAILABLE);
    expect(tnUnavailable.evaluation.canExposeMetrics).toBe(false);
    expect(tnUnavailable.displayedBenefitAmountInfo).toContain('UNAVAILABLE');

    const tnExpiring = tamilNadu.layeredRules.stateRules.find(
      (r) => r.id === 'state-tn-land-records-expiring'
    );
    expect(tnExpiring.evaluation.sourceExpiryWarning).toBe('EXPIRING_SOON');
    expect(tnExpiring.evaluation.humanVerificationRequired).toBe(true);

    const nashik = buildLayeredCropLossPlan({
      state: 'Maharashtra',
      district: 'Nashik',
      referenceDate: '2026-12-28',
    });
    expect(nashik.warnings.conflicts.length).toBe(2);
    expect(nashik.warnings.conflicts.every((r) => !r.evaluation.canExposeMetrics)).toBe(true);
    expect(
      nashik.warnings.conflicts.every((r) => r.displayedBenefitAmountInfo.includes('UNAVAILABLE'))
    ).toBe(true);

    const undated = projectSafeRuleView(
      {
        id: 'undated-test',
        scopeTier: RULE_SCOPE_TIER.STATE,
        title: 'Undated claim',
        officialSource: { url: 'https://pmfby.gov.in/', linkHealth: 'ACTIVE' },
        effectivePeriod: { effectiveDate: null, lastVerifiedAt: null },
        verificationStatus: VERIFICATION_STATUS.VERIFIED,
        benefitAmountInfo: 'Rs. 25,000',
      },
      { referenceDate: '2026-12-28' }
    );
    expect(undated.evaluation.canExposeMetrics).toBe(false);
    expect(undated.displayedBenefitAmountInfo).toContain('UNAVAILABLE');
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
  });

  it('tracks crop-loss inventory, evidence, application refs, chronology, and printable summaries with private notes gated', () => {
    const store = new CropLossCompensationStore();
    const inv = store.addCropLossEntry({
      cropName: 'Soybean',
      parcelLabel: 'South bund plot',
      season: 'KHARIF',
      seasonYear: '2026-27',
      cropStage: 'STANDING',
      perilType: 'HAILSTORM',
      lossDate: '2026-09-14',
      affectedArea: '1.5',
      areaUnit: 'hectare',
      channel: 'CROP_INSURANCE_PMFBY',
    });
    expect(inv.status).toBe(CROP_INVENTORY_STATUS.RECORDED_LOCALLY);
    store.updateCropLossInventoryStatus(inv.id, CROP_INVENTORY_STATUS.INSPECTION_PENDING);
    expect(
      detectDuplicateCropLossItem(
        {
          cropName: 'Soybean',
          parcelLabel: 'South bund plot',
          season: 'KHARIF',
          seasonYear: '2026-27',
          lossDate: '2026-09-14',
        },
        store.cropLossInventory
      )
    ).toBeTruthy();

    const ev = store.addEvidenceItem({
      category: 'INTIMATION_DOCKET_OR_ACK',
      channel: 'CROP_INSURANCE_PMFBY',
      title: '72-hr intimation acknowledgement',
      eventDate: '2026-09-16',
      status: EVIDENCE_STATUS.COLLECTED,
      referenceCode: 'DOCKET-2026-991',
      privateNote: 'Secret private reminder: follow up with Taluka Agriculture Officer',
    });
    expect(
      detectDuplicateEvidenceItem({ title: '72-hr intimation acknowledgement', referenceCode: 'DOCKET-2026-991' }, store.evidenceLedger)
    ).toEqual(ev);

    store.addApplicationRef({
      refNumber: 'MH-NGP-SDRF-2026-12',
      authorityOrPortal: 'Nagpur Tehsildar Relief Cell',
      channel: 'DISASTER_RELIEF_SDRF_NDRF',
      filedDate: '2026-09-18',
      status: 'Panchnama requested',
    });

    store.addMilestone({
      type: 'DGRC_OR_REVENUE_APPEAL',
      channel: 'CROP_INSURANCE_PMFBY',
      title: 'DGRC appeal filed for overdue field assessment',
      date: '2026-10-05',
      dueDate: '2026-10-20',
      summary: 'Submitted docket copy and requested survey report',
    });

    expect(() =>
      store.addMilestone({
        type: 'DGRC_OR_REVENUE_APPEAL',
        title: 'Invalid dates',
        date: '2026-10-20',
        dueDate: '2026-10-10',
      })
    ).toThrow(/earlier than the event date/i);

    store.addPrivateNote('Personal phone-free note: ask cooperative society clerk on Friday');

    const chronology = store.getChronology();
    expect(chronology.map((c) => c.date)).toEqual([
      '2026-09-14',
      '2026-09-16',
      '2026-09-18',
      '2026-10-05',
    ]);

    const plan = buildLayeredCropLossPlan({
      state: 'Maharashtra',
      district: 'Nagpur',
      referenceDate: '2026-12-28',
    });
    const summaryDefault = buildPrintableCaseSummary({
      claimPlan: plan,
      trackerState: store.exportWorkspaceState(),
      includePrivateNotes: false,
    });
    const mdDefault = exportCaseSummaryMarkdown(summaryDefault);
    expect(mdDefault).toContain('Soybean');
    expect(mdDefault).toContain('MH-NGP-SDRF-2026-12');
    expect(mdDefault).toContain('Informational Guidance Only');
    expect(mdDefault).not.toContain('Secret private reminder');
    expect(mdDefault).not.toContain('cooperative society clerk');

    const summaryWithNotes = buildPrintableCaseSummary({
      claimPlan: plan,
      trackerState: store.exportWorkspaceState(),
      includePrivateNotes: true,
    });
    const jsonWithNotes = exportCaseSummaryJson(summaryWithNotes);
    expect(jsonWithNotes).toContain('Secret private reminder');
    expect(jsonWithNotes).toContain('cooperative society clerk');

    const progress = getChecklistProgress(plan.documentChecklist, { [plan.documentChecklist[0].id]: true });
    expect(progress.completed).toBe(1);
    expect(progress.total).toBe(plan.documentChecklist.length);
  });

  it('enforces human review queue duplicate checks, role gating, mandatory rationale, audit history, and PII blocking', () => {
    const store = new CropLossCompensationStore();
    const first = store.submitReviewItem({
      type: REVIEW_QUEUE_TYPE.MISSING_RULE,
      targetRuleId: 'state-as-missing',
      state: 'Assam',
      summary: 'Need dated Assam seasonal PMFBY & SDRF notification link.',
      proposedSourceUrl: 'https://pmfby.gov.in/',
    });
    expect(first.created).toBe(true);

    const dup = store.submitReviewItem({
      type: REVIEW_QUEUE_TYPE.MISSING_RULE,
      targetRuleId: 'state-as-missing',
      state: 'Assam',
      summary: 'Need dated Assam seasonal PMFBY & SDRF notification link.',
    });
    expect(dup.created).toBe(false);
    expect(dup.duplicateOf).toBe(first.item.id);

    expect(() =>
      store.addReviewerNote({ itemId: first.item.id, note: 'Looks valid', actorRole: 'citizen' })
    ).toThrow(/not authorized/i);

    expect(() =>
      store.resolveReviewItem({
        itemId: first.item.id,
        decision: REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED,
        rationale: '',
        actorRole: 'reviewer',
      })
    ).toThrow(/mandatory/i);

    const noted = store.addReviewerNote({
      itemId: first.item.id,
      note: 'Verified active portal link.',
      actorRole: 'reviewer',
    });
    expect(noted.reviewerNotes).toHaveLength(1);

    const resolved = store.resolveReviewItem({
      itemId: 'rev-3805-2',
      decision: REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED,
      rationale: 'Updated Varanasi link verified on official portal.',
      actorRole: 'moderator',
      markTargetVerified: true,
      verifiedDate: '2026-12-28',
    });
    expect(resolved.status).toBe(REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED);
    expect(resolved.auditHistory.length).toBeGreaterThanOrEqual(2);

    const updatedVns = store.rules.find((r) => r.id === 'local-up-varanasi-stale-link');
    expect(updatedVns.verificationStatus).toBe(VERIFICATION_STATUS.VERIFIED);

    const piiCheck = validateNoCredentialsOrSensitivePII({
      note: 'Aadhaar 5544 3322 1100, IFSC SBIN0001234, OTP is 456789, GPS 19.1234, 72.8345',
    });
    expect(piiCheck.safe).toBe(false);
    expect(piiCheck.violations).toEqual(
      expect.arrayContaining(['AADHAAR', 'IFSC_OR_BANK', 'OTP_OR_PIN', 'EXACT_GPS_COORDINATES'])
    );
    const redacted = redactSensitiveText('Call 9876543210 or PAN ABCDE1234F');
    expect(redacted).not.toContain('9876543210');
    expect(redacted).not.toContain('ABCDE1234F');

    const breakdown = getJurisdictionBreakdown(RULE_FIXTURES);
    expect(breakdown.national.length).toBeGreaterThan(0);
    expect(breakdown.state.length).toBeGreaterThan(0);
    expect(deriveJurisdictionLayer(RULE_FIXTURES[0])).toBe('NATIONAL');
  });
});
