import { describe, it, expect } from 'vitest';
import {
  EVIDENCE_STATUS,
  FISHERFOLK_PATHWAYS,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPE,
  RULE_FIXTURES,
  RULE_SCOPE_TIER,
  VERIFICATION_STATUS,
} from '../data/fisherfolkSupportNavigatorData.js';
import {
  FisherfolkSupportNavigatorStore,
  buildLayeredFisherfolkPlan,
  buildPrintableCaseSummary,
  classifyFisherfolkCase,
  deriveJurisdictionLayer,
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
} from './fisherfolkSupportNavigatorService.js';

describe('fisherfolkSupportNavigatorService (#3806)', () => {
  it('classifies immediate sea emergency, seasonal closure/relief, registration, and accident/vessel-loss pathways', () => {
    const emergency = classifyFisherfolkCase({
      isImmediateSeaDangerOrInjury: true,
      pathwayHint: 'SEASONAL_CLOSURE_NOTICE',
    });
    expect(emergency.classificationId).toBe('IMMEDIATE_SEA_EMERGENCY');
    expect(emergency.urgentEmergencyAlert).toBe(true);
    expect(emergency.competentForum).toContain('1554');
    expect(emergency.competentForum).toContain('112');

    const closureEez = classifyFisherfolkCase({
      fishesBeyondTerritorialWaters: true,
      hasClosureNoticeOnly: true,
      vesselCraftType: 'MECHANISED_INBOARD',
      pathwayHint: 'SEASONAL_CLOSURE_NOTICE',
    });
    expect(closureEez.classificationId).toBe('SEASONAL_CLOSURE_AND_RELIEF');
    expect(closureEez.guidanceNote).toContain('beyond 12 NM');
    expect(closureEez.guidanceNote).toContain('does NOT automatically create relief eligibility');

    const registration = classifyFisherfolkCase({
      vesselCraftType: 'MOTORISED_OUTBOARD',
      pathwayHint: 'FISHER_VESSEL_REGISTRATION',
    });
    expect(registration.classificationId).toBe('FISHER_OR_VESSEL_REGISTRATION');

    const vesselLoss = classifyFisherfolkCase({
      involvesAccidentOrVesselLoss: true,
      vesselCraftType: 'NON_MOTORISED_TRADITIONAL',
      pathwayHint: 'VESSEL_GEAR_LOSS',
    });
    expect(vesselLoss.classificationId).toBe('MARINE_ACCIDENT_AND_LOSS_RELIEF');
    expect(vesselLoss.recommendedPathway).toBe('VESSEL_GEAR_LOSS');
  });

  it('separates Central rules, State rules, and Local procedures with dated official sources', () => {
    const plan = buildLayeredFisherfolkPlan({
      state: 'Tamil Nadu',
      district: 'Chennai',
      pathway: 'SEASONAL_CLOSURE_NOTICE',
      vesselCraftType: 'MOTORISED_OUTBOARD',
      referenceDate: '2026-12-28',
    });

    expect(plan.layeredRules.centralRules.length).toBeGreaterThan(0);
    expect(
      plan.layeredRules.centralRules.every((r) => r.scopeTier === RULE_SCOPE_TIER.CENTRAL)
    ).toBe(true);
    expect(
      plan.layeredRules.stateRules.every(
        (r) => r.scopeTier === RULE_SCOPE_TIER.STATE && r.geography.state === 'Tamil Nadu'
      )
    ).toBe(true);
    expect(
      plan.layeredRules.localProcedures.every(
        (r) => r.scopeTier === RULE_SCOPE_TIER.LOCAL && r.geography.district === 'Chennai'
      )
    ).toBe(true);

    expect(plan.authorityRoute.routingStatus).toBe('VERIFIED_FROM_SOURCE');
    expect(plan.authorityRoute.portalUrl).toBe('https://www.fisheries.tn.gov.in/');
    expect(plan.emergencyAndWeatherRoute.maritimeSarHelpline).toContain('1554');
    expect(plan.guardrails.informationalOnlyNotice).toContain('does NOT submit applications');
    expect(plan.guardrails.informationalOnlyNotice).toContain('does NOT provide legal advice');
    expect(plan.guardrails.emergencyNotice).toContain('1554');
  });

  it('handles coastal state variations across Kerala, Goa, Odisha, Maharashtra, Karnataka, West Bengal, and Puducherry', () => {
    const keralaForms = buildLayeredFisherfolkPlan({
      state: 'Kerala',
      district: 'Ernakulam',
      pathway: 'FISHER_VESSEL_REGISTRATION',
      referenceDate: '2026-12-28',
    });
    expect(keralaForms.authorityRoute.portalUrl).toBe(
      'https://fisheries.kerala.gov.in/en/department-forms'
    );
    expect(keralaForms.emergencyAndWeatherRoute.stateControlRoom).toContain('0471 2960896');

    const keralaClosure = buildLayeredFisherfolkPlan({
      state: 'Kerala',
      district: 'Ernakulam',
      pathway: 'SEASONAL_CLOSURE_NOTICE',
      referenceDate: '2026-12-28',
    });
    expect(
      keralaClosure.warnings.unavailableAlerts.some(
        (r) => r.id === 'state-kerala-go-2026-unavailable'
      )
    ).toBe(true);
    expect(
      keralaClosure.warnings.changedRuleAlerts.some(
        (r) => r.id === 'state-kerala-go-2025-superseded'
      )
    ).toBe(true);

    const goa = buildLayeredFisherfolkPlan({
      state: 'Goa',
      district: 'North Goa',
      pathway: 'FISHER_VESSEL_REGISTRATION',
      referenceDate: '2026-12-28',
    });
    expect(goa.authorityRoute.portalUrl).toBe('https://fisheries.goa.gov.in/');
    expect(goa.emergencyAndWeatherRoute.stateControlRoom).toContain('0832 2425263');

    const odishaPuri = buildLayeredFisherfolkPlan({
      state: 'Odisha',
      district: 'Puri',
      pathway: 'VESSEL_GEAR_LOSS',
      referenceDate: '2026-12-28',
    });
    expect(
      odishaPuri.warnings.sourceExpiryWarnings.some(
        (r) =>
          r.id === 'local-odisha-puri-expiring' &&
          r.evaluation.sourceExpiryWarning === 'EXPIRING_SOON'
      )
    ).toBe(true);

    const wb = buildLayeredFisherfolkPlan({
      state: 'West Bengal',
      pathway: 'LIVELIHOOD_RELIEF',
      referenceDate: '2026-12-28',
    });
    expect(wb.warnings.humanVerificationRequired).toBe(true);
    const wbState = wb.layeredRules.stateRules.find((r) => r.id === 'state-wb-fisheries-incomplete');
    expect(wbState.evaluation.canExposeMetrics).toBe(false);
    expect(wbState.displayedBenefitAmountInfo).toContain('UNAVAILABLE');
    expect(wbState.displayedFeeInfo).toContain('UNAVAILABLE');
    expect(wbState.displayedDeadlineInfo).toContain('UNAVAILABLE');

    const py = buildLayeredFisherfolkPlan({
      state: 'Puducherry',
      pathway: 'SEASONAL_CLOSURE_NOTICE',
      referenceDate: '2026-12-28',
    });
    expect(py.warnings.humanVerificationRequired).toBe(true);
    expect(py.authorityRoute.routingStatus).toBe('HUMAN_VERIFICATION_REQUIRED');
  });

  it('handles missing state data without inferring eligibility, deadlines, fees, or benefit amounts', () => {
    const plan = buildLayeredFisherfolkPlan({
      state: 'Andhra Pradesh',
      district: 'Visakhapatnam',
      pathway: 'LIVELIHOOD_RELIEF',
      referenceDate: '2026-12-28',
    });

    expect(plan.layeredRules.stateRules).toHaveLength(0);
    expect(plan.authorityRoute.routingStatus).toBe('HUMAN_VERIFICATION_REQUIRED');
    expect(plan.authorityRoute.closureGuidance).toContain('UNAVAILABLE');
    expect(plan.authorityRoute.eligibilityGuidance).toContain('UNAVAILABLE');
    expect(plan.authorityRoute.deadlineGuidance).toContain('UNAVAILABLE');
    expect(plan.authorityRoute.feeGuidance).toContain('UNAVAILABLE');
    expect(plan.authorityRoute.benefitAmountGuidance).toContain('UNAVAILABLE');
    expect(plan.warnings.humanVerificationRequired).toBe(true);
    expect(plan.warnings.missingDataFlags.some((f) => f.code === 'MISSING_STATE_RULE')).toBe(true);
    expect(plan.warnings.missingDataFlags.some((f) => f.code === 'MISSING_LOCAL_PROCEDURE')).toBe(
      true
    );
  });

  it('detects stale links, changed rules, unavailable PDFs, and conflicting local rules while masking unverified metrics', () => {
    // Stale link in Mangaluru (Dakshina Kannada, Karnataka)
    const kaPlan = buildLayeredFisherfolkPlan({
      state: 'Karnataka',
      district: 'Dakshina Kannada',
      pathway: 'SEASONAL_CLOSURE_NOTICE',
      referenceDate: '2026-12-28',
    });
    expect(
      kaPlan.warnings.staleLinkAlerts.some((r) => r.id === 'local-ka-mangaluru-stale-link')
    ).toBe(true);
    const dkRule = kaPlan.layeredRules.localProcedures.find(
      (r) => r.id === 'local-ka-mangaluru-stale-link'
    );
    expect(dkRule.evaluation.canExposeMetrics).toBe(false);
    expect(dkRule.displayedClaimWindowDays).toBeNull();
    expect(dkRule.displayedAppealWindowDays).toBeNull();
    expect(dkRule.displayedFeeInfo).toContain('UNAVAILABLE');
    expect(dkRule.displayedBenefitAmountInfo).toContain('UNAVAILABLE');
    expect(dkRule.displayedDeadlineInfo).toContain('UNAVAILABLE');

    // Changed / superseded central rule
    const supersededPlan = buildLayeredFisherfolkPlan({
      state: 'Tamil Nadu',
      includeSuperseded: true,
      referenceDate: '2026-12-28',
    });
    const blueRev = supersededPlan.layeredRules.centralRules.find(
      (r) => r.id === 'central-blue-revolution-2016-superseded'
    );
    expect(blueRev.evaluation.sourceExpiryWarning).toBe('CHANGED_RULE');
    expect(blueRev.evaluation.supersededByRule?.id).toBe('central-dof-eez-ban-pmmsy');
    expect(blueRev.evaluation.canExposeMetrics).toBe(false);

    // Conflicting rules in Ratnagiri, Maharashtra
    const ratnagiriPlan = buildLayeredFisherfolkPlan({
      state: 'Maharashtra',
      district: 'Ratnagiri',
      pathway: 'VESSEL_GEAR_LOSS',
      referenceDate: '2026-12-28',
    });
    expect(ratnagiriPlan.warnings.conflicts).toHaveLength(2);
    expect(ratnagiriPlan.warnings.conflicts.every((r) => !r.evaluation.canExposeMetrics)).toBe(true);
    expect(ratnagiriPlan.warnings.conflicts.every((r) => r.displayedClaimWindowDays === null)).toBe(
      true
    );
    expect(
      ratnagiriPlan.warnings.conflicts.every((r) => r.displayedFeeInfo.includes('UNAVAILABLE'))
    ).toBe(true);
    expect(
      ratnagiriPlan.warnings.conflicts.every((r) =>
        r.displayedBenefitAmountInfo.includes('UNAVAILABLE')
      )
    ).toBe(true);

    // Incomplete Tamil Nadu welfare PDF suppresses unconfirmed amount/deadline
    const tnRelief = buildLayeredFisherfolkPlan({
      state: 'Tamil Nadu',
      district: 'Chennai',
      pathway: 'LIVELIHOOD_RELIEF',
      referenceDate: '2026-12-28',
    });
    const tnPdf = tnRelief.layeredRules.stateRules.find(
      (r) => r.id === 'state-tn-welfare-pdf-incomplete'
    );
    expect(tnPdf.evaluation.authoritativeStatus).toBe(VERIFICATION_STATUS.INCOMPLETE);
    expect(tnPdf.evaluation.canExposeMetrics).toBe(false);
    expect(tnPdf.displayedBenefitAmountInfo).toContain('UNAVAILABLE');
  });

  it('never exposes metrics without a safe http(s) URL, effective date, and fresh last-verified date', () => {
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('https://user:pass@fisheries.tn.gov.in/')).toBeNull();
    expect(safeHttpUrl('https://www.fisheries.tn.gov.in/')).toBe('https://www.fisheries.tn.gov.in/');

    const undatedRule = {
      ...RULE_FIXTURES.find((r) => r.id === 'state-tn-fisheries-mfra-portal'),
      id: 'test-undated',
      effectivePeriod: { effectiveDate: null, lastVerifiedAt: null },
    };
    const projected = projectSafeRuleView(undatedRule, { referenceDate: '2026-12-28' });
    expect(projected.evaluation.canExposeMetrics).toBe(false);
    expect(projected.evaluation.authoritativeStatus).toBe(VERIFICATION_STATUS.INCOMPLETE);
    expect(projected.displayedBenefitAmountInfo).toContain('UNAVAILABLE');
    expect(projected.displayedEligibilityCriteria).toContain('UNAVAILABLE');

    const futureRule = {
      ...RULE_FIXTURES.find((r) => r.id === 'state-tn-fisheries-mfra-portal'),
      id: 'test-future',
      effectivePeriod: { effectiveDate: '2027-06-01', lastVerifiedAt: '2026-12-20' },
    };
    const futureEval = evaluateRuleAuthoritativeStatus(futureRule, {
      referenceDate: '2026-12-28',
    });
    expect(futureEval.canExposeMetrics).toBe(false);
  });

  it('blocks OTPs, passwords, Aadhaar, PAN, phone, email, IFSC, bank accounts, vessel IDs, GPS, JWTs, and raw base64', () => {
    const samples = [
      { text: 'My OTP is 445566' },
      { text: 'portal password=hunter2' },
      { text: 'Aadhaar 1234 5678 9012' },
      { text: 'PAN ABCDE1234F' },
      { text: 'Call 9876543210' },
      { text: 'Mail fisher@example.com' },
      { text: 'IFSC SBIN0001234' },
      { text: 'Account number 1234567890123' },
      { text: 'Vessel ID IND-KL-01-MM-1234' },
      { text: 'Location 10.1234, 76.5678' },
      { text: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig' },
      { doc: `data:application/pdf;base64,${'A'.repeat(100)}` },
      { otp: '991122' },
      { vesselRegNo: 'KL-01-1234' },
    ];
    for (const payload of samples) {
      expect(validateNoCredentialsOrSensitivePII(payload).safe).toBe(false);
    }

    const cleanPayload = {
      title: 'Seasonal closure notice and society membership status note',
      privateNote: 'Visited Ernakulam Fisheries office; receipt date logged.',
    };
    expect(validateNoCredentialsOrSensitivePII(cleanPayload).safe).toBe(true);

    expect(redactSensitiveText('Aadhaar 1234 5678 9012 and boat IND-KL-01-MM-1234')).toBe(
      'Aadhaar [REDACTED:AADHAAR] and boat [REDACTED:VESSEL_REGISTRATION_ID]'
    );
  });

  it('tracks private evidence, masked references, notice/appeal chronology, and printable/Markdown summaries', () => {
    const store = new FisherfolkSupportNavigatorStore();
    store.toggleChecklistItem('chk-rel-circular', true);

    const ev = store.addEvidenceItem({
      category: 'RELIEF_CIRCULAR_REF',
      title: '2026 Seasonal Ban Saving-cum-Relief Circular Reference',
      eventDate: '2026-06-12',
      status: EVIDENCE_STATUS.COLLECTED,
      referenceCode: 'TN-FISH-REL-2026-041',
      privateNote: 'Keep original signed receipt inside waterproof pouch.',
    });
    expect(ev.visibility).toBe('LOCAL_PRIVATE');

    store.updateEvidenceStatus(ev.id, EVIDENCE_STATUS.REQUESTED);
    expect(store.evidenceLedger[0].status).toBe(EVIDENCE_STATUS.REQUESTED);

    store.addApplicationRef({
      refNumber: 'TN-CHN-REL-2026-882',
      authorityOrPortal: 'Assistant Director of Fisheries, Chennai',
      filedDate: '2026-06-18',
      status: 'Acknowledged at counter',
    });

    store.addMilestone({
      type: 'OFFICE_NOTICE_OR_RESPONSE',
      title: 'Deficiency Memo Received for Society Membership Stamp',
      date: '2026-07-02',
      dueDate: '2026-07-17',
      summary: 'Re-verify society signature and resubmit acknowledgement.',
    });

    expect(() =>
      store.addMilestone({
        type: 'GRIEVANCE_OR_APPEAL_FILED',
        title: 'Invalid reversed due date',
        date: '2026-07-20',
        dueDate: '2026-07-10',
      })
    ).toThrow(/earlier than the event date/);

    const chronology = store.getChronology();
    expect(chronology.map((c) => c.date)).toEqual(['2026-06-12', '2026-06-18', '2026-07-02']);

    const plan = buildLayeredFisherfolkPlan({
      state: 'Tamil Nadu',
      district: 'Chennai',
      pathway: 'LIVELIHOOD_RELIEF',
      referenceDate: '2026-12-28',
    });

    const summaryDefault = buildPrintableCaseSummary({
      plan,
      trackerState: store.exportWorkspaceState(),
      includePrivateNotes: false,
    });
    expect(summaryDefault.evidenceLedger[0].privateNote).toBe('');
    expect(summaryDefault.disclaimer).toContain('does NOT submit applications');

    const md = exportCaseSummaryMarkdown(summaryDefault);
    expect(md).toContain('TN-CHN-REL-2026-882');
    expect(md).toContain('Deficiency Memo Received');
    expect(md).not.toContain('waterproof pouch');

    const json = exportCaseSummaryJson(summaryDefault);
    expect(JSON.parse(json).jurisdiction.state).toBe('Tamil Nadu');
  });

  it('enforces human review queue governance: duplicate detection, role gating, mandatory rationale, and audit history', () => {
    const store = new FisherfolkSupportNavigatorStore();

    const first = store.submitReviewItem({
      type: REVIEW_QUEUE_TYPE.STALE_SOURCE,
      targetRuleId: 'state-py-fisheries-directory',
      state: 'Puducherry',
      summary: 'Puducherry directory link needs current-season circular check.',
      proposedSourceUrl: 'https://fisheries.py.gov.in/whos-who',
    });
    expect(first.created).toBe(true);

    const dup = store.submitReviewItem({
      type: REVIEW_QUEUE_TYPE.STALE_SOURCE,
      targetRuleId: 'state-py-fisheries-directory',
      state: 'Puducherry',
      summary: 'Puducherry directory link needs current-season circular check.',
    });
    expect(dup.created).toBe(false);
    expect(dup.duplicateOf).toBe(first.item.id);

    expect(() =>
      store.resolveReviewItem({
        itemId: first.item.id,
        decision: REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED,
        rationale: 'Verified',
        actorRole: 'citizen',
      })
    ).toThrow(/not authorized/);

    expect(() =>
      store.resolveReviewItem({
        itemId: first.item.id,
        decision: REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED,
        rationale: '   ',
        actorRole: 'reviewer',
      })
    ).toThrow(/Written rationale is mandatory/);

    const noted = store.addReviewerNote({
      itemId: first.item.id,
      note: 'Checked Puducherry portal; awaiting Karaikal sub-office reply.',
      actorRole: 'reviewer',
    });
    expect(noted.reviewerNotes).toHaveLength(1);

    const resolved = store.resolveReviewItem({
      itemId: first.item.id,
      decision: REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED,
      rationale: 'Confirmed updated directory and active circulars.',
      actorRole: 'moderator',
      markTargetVerified: true,
      verifiedDate: '2026-12-28',
    });
    expect(resolved.status).toBe(REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED);
    expect(resolved.auditHistory).toHaveLength(3);

    const updatedRule = store.rules.find((r) => r.id === 'state-py-fisheries-directory');
    expect(updatedRule.verificationStatus).toBe(VERIFICATION_STATUS.VERIFIED);
    expect(updatedRule.effectivePeriod.lastVerifiedAt).toBe('2026-12-28');
  });

  it('derives jurisdiction layers, checklist progress, and duplicate evidence warnings accurately', () => {
    const plan = buildLayeredFisherfolkPlan({
      state: 'Tamil Nadu',
      district: 'Chennai',
      pathway: FISHERFOLK_PATHWAYS.SEASONAL_CLOSURE_NOTICE.id,
      referenceDate: '2026-12-28',
    });
    expect(plan.jurisdictionBreakdown.national.length).toBeGreaterThan(0);
    expect(plan.jurisdictionBreakdown.state.length).toBeGreaterThan(0);
    expect(plan.jurisdictionBreakdown.district.length).toBeGreaterThan(0);
    expect(plan.jurisdictionBreakdown.municipal.length).toBeGreaterThan(0);
    expect(plan.jurisdictionBreakdown.agency.length).toBeGreaterThan(0);

    expect(deriveJurisdictionLayer({ scopeTier: RULE_SCOPE_TIER.CENTRAL })).toBe('NATIONAL');
    expect(
      getJurisdictionBreakdown([{ geography: { jurisdictionLevel: 'municipal' } }]).municipal
    ).toHaveLength(1);

    const progress = getChecklistProgress(plan.documentChecklist, {
      'chk-cl-state-order': true,
    });
    expect(progress.completed).toBe(1);
    expect(progress.requiredCompleted).toBe(1);
    expect(progress.percentComplete).toBeGreaterThan(0);

    const dup = detectDuplicateEvidenceItem(
      { title: 'Ban Circular Copy', category: 'CLOSURE_NOTICE_COPY', eventDate: '2026-06-10' },
      [{ id: 'ev-1', title: 'ban circular copy', category: 'CLOSURE_NOTICE_COPY', eventDate: '2026-06-10' }]
    );
    expect(dup?.id).toBe('ev-1');
  });
});
