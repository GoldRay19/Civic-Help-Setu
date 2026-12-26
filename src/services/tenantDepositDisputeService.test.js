import { describe, it, expect } from 'vitest';
import {
  EFFECTIVE_LIFECYCLE_STATUS,
  EVIDENCE_STATUS,
  LINK_HEALTH_STATUS,
  REVIEW_QUEUE_STATUS,
  REVIEW_QUEUE_TYPE,
  RULE_FIXTURES,
  RULE_SCOPE_TIER,
  VERIFICATION_STATUS,
} from '../data/tenantDepositDisputeData';
import {
  TenantDepositDisputeStore,
  buildLayeredDisputePlan,
  buildPrintableCaseSummary,
  classifyDispute,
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
} from './tenantDepositDisputeService';

describe('tenantDepositDisputeService (#3807)', () => {
  it('classifies statutory Rent Authority, Leave & Licence/Rent Controller, pre-litigation mediation, and essential-service shutoff routes', () => {
    const statutory = classifyDispute({
      hasWrittenRegisteredAgreement: true,
      arrangement: 'tenancy',
      stateClassificationHint: 'STATUTORY_RENT_AUTHORITY',
      pathwayHint: 'DEPOSIT_WITHHELD_AFTER_VACATING',
    });
    expect(statutory.classificationId).toBe('STATUTORY_RENT_AUTHORITY');

    const controller = classifyDispute({
      hasWrittenRegisteredAgreement: true,
      arrangement: 'licence',
      stateClassificationHint: 'RENT_CONTROLLER_OR_COMPETENT_AUTHORITY',
    });
    expect(controller.classificationId).toBe('RENT_CONTROLLER_OR_COMPETENT_AUTHORITY');

    const mediation = classifyDispute({
      isPreLitigationMediationPreferred: true,
      pathwayHint: 'DAMAGE_DEDUCTION_DISPUTE',
    });
    expect(mediation.classificationId).toBe('CIVIL_OR_PRE_LITIGATION_MEDIATION');

    const urgent = classifyDispute({
      hasEssentialServiceShutoff: true,
      isPreLitigationMediationPreferred: true,
    });
    expect(urgent.classificationId).toBe('ESSENTIAL_SERVICE_OR_LOCKOUT');
  });

  it('separates central rules, state rules, and local procedures with dated official sources and legal aid routes', () => {
    const plan = buildLayeredDisputePlan({
      state: 'Tamil Nadu',
      district: 'Chennai',
      pathway: 'DEPOSIT_WITHHELD_AFTER_VACATING',
      referenceDate: '2026-12-23',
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

    expect(plan.rentAuthorityRoute.routingStatus).toBe('VERIFIED_FROM_SOURCE');
    expect(plan.rentAuthorityRoute.refundTimelineDays).toBe(30);
    expect(plan.rentAuthorityRoute.appealWindowDays).toBe(30);
    expect(plan.legalAidRoute.stateSpecificVerified).toBe(true);
    expect(plan.legalAidRoute.helpline).toContain('15100');
    expect(plan.guardrails.informationalOnlyNotice).toContain('does NOT submit complaints');
    expect(plan.guardrails.informationalOnlyNotice).toContain('does NOT provide legal advice');
  });

  it('covers state variations across Tamil Nadu, Uttar Pradesh, Maharashtra, Delhi, Karnataka, and West Bengal', () => {
    const up = buildLayeredDisputePlan({
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      referenceDate: '2026-12-23',
    });
    expect(up.rentAuthorityRoute.depositCapGuidance).toContain('2 months');
    expect(up.rentAuthorityRoute.refundTimelineDays).toBe(1);
    expect(up.warnings.changedRuleAlerts.some((r) => r.id === 'state-up-1972-act-superseded')).toBe(
      true
    );

    const dl = buildLayeredDisputePlan({
      state: 'Delhi',
      district: 'New Delhi',
      referenceDate: '2026-12-23',
    });
    expect(dl.legalAidRoute.helpline).toContain('1516');
    expect(dl.rentAuthorityRoute.appealWindowDays).toBe(30);

    const mh = buildLayeredDisputePlan({
      state: 'Maharashtra',
      district: 'Mumbai City',
      referenceDate: '2026-12-23',
    });
    expect(mh.rentAuthorityRoute.portalUrl).toBe('https://www.igrmaharashtra.gov.in/');
    // Mumbai local DLSA fixture is 83 days old on 2026-12-23 -> EXPIRING_SOON warning
    expect(
      mh.warnings.sourceExpiryWarnings.some(
        (r) =>
          r.id === 'local-mh-mumbai-expiring' &&
          r.evaluation.sourceExpiryWarning === 'EXPIRING_SOON'
      )
    ).toBe(true);

    // West Bengal fixture is intentionally INCOMPLETE -> suppresses fee/timeline inference
    const wb = buildLayeredDisputePlan({
      state: 'West Bengal',
      referenceDate: '2026-12-23',
    });
    expect(wb.warnings.humanVerificationRequired).toBe(true);
    expect(wb.timelineAndNotices.refundTimelineDays).toBeNull();
    expect(wb.rentAuthorityRoute.feeGuidance).toContain('UNAVAILABLE');
  });

  it('handles missing state data without inferring deposit caps, timelines, eligibility, or fees', () => {
    const plan = buildLayeredDisputePlan({
      state: 'Assam',
      district: 'Kamrup',
      pathway: 'DEPOSIT_WITHHELD_AFTER_VACATING',
      referenceDate: '2026-12-23',
    });

    expect(plan.layeredRules.stateRules).toHaveLength(0);
    expect(plan.rentAuthorityRoute.routingStatus).toBe('HUMAN_VERIFICATION_REQUIRED');
    expect(plan.rentAuthorityRoute.refundTimelineDays).toBeNull();
    expect(plan.rentAuthorityRoute.appealWindowDays).toBeNull();
    expect(plan.rentAuthorityRoute.depositCapGuidance).toContain('UNAVAILABLE');
    expect(plan.rentAuthorityRoute.feeGuidance).toContain('UNAVAILABLE');
    expect(plan.legalAidRoute.stateSpecificVerified).toBe(false);
    expect(plan.warnings.humanVerificationRequired).toBe(true);
    expect(plan.warnings.missingDataFlags.some((f) => f.code === 'MISSING_STATE_RULE')).toBe(true);
    expect(plan.warnings.missingDataFlags.some((f) => f.code === 'MISSING_LOCAL_PROCEDURE')).toBe(
      true
    );
  });

  it('detects stale links, changed/superseded rules, and conflicting local rules while masking unverified metrics', () => {
    // Stale link & stale verification in Bengaluru Urban
    const kaBlr = buildLayeredDisputePlan({
      state: 'Karnataka',
      district: 'Bengaluru Urban',
      referenceDate: '2026-12-23',
    });
    expect(kaBlr.warnings.staleLinkAlerts.some((r) => r.id === 'local-ka-bengaluru-stale-link')).toBe(
      true
    );
    const blrRule = kaBlr.layeredRules.localProcedures.find(
      (r) => r.id === 'local-ka-bengaluru-stale-link'
    );
    expect(blrRule.evaluation.canExposeMetrics).toBe(false);
    expect(blrRule.displayedRefundTimelineDays).toBeNull();
    expect(blrRule.displayedAppealWindowDays).toBeNull();
    expect(blrRule.displayedFeeInfo).toContain('UNAVAILABLE');
    expect(blrRule.displayedDepositCapInfo).toContain('UNAVAILABLE');

    // Changed / superseded central draft rule
    const mtaPlan = buildLayeredDisputePlan({
      state: 'Tamil Nadu',
      includeSuperseded: true,
      referenceDate: '2026-12-23',
    });
    const draft2015 = mtaPlan.layeredRules.centralRules.find(
      (r) => r.id === 'central-mta-2015-draft-superseded'
    );
    expect(draft2015.evaluation.sourceExpiryWarning).toBe('CHANGED_RULE');
    expect(draft2015.evaluation.supersededByRule?.id).toBe('central-mta-2021-framework');

    // Conflicting rules in Pune
    const punePlan = buildLayeredDisputePlan({
      state: 'Maharashtra',
      district: 'Pune',
      referenceDate: '2026-12-23',
    });
    expect(punePlan.warnings.conflicts).toHaveLength(2);
    expect(punePlan.warnings.conflicts.every((r) => !r.evaluation.canExposeMetrics)).toBe(true);
    expect(punePlan.warnings.conflicts.every((r) => r.displayedRefundTimelineDays === null)).toBe(
      true
    );
    expect(
      punePlan.warnings.conflicts.every((r) => r.displayedFeeInfo.includes('UNAVAILABLE'))
    ).toBe(true);
  });

  it('never exposes metrics without a valid http(s) URL, effective date, and fresh last-verified date', () => {
    expect(safeHttpUrl('javascript:alert(1)')).toBeNull();
    expect(safeHttpUrl('https://user:pass@tenancy.tn.gov.in/')).toBeNull();
    expect(safeHttpUrl('https://www.tenancy.tn.gov.in/')).toBe('https://www.tenancy.tn.gov.in/');

    const undatedRule = {
      ...RULE_FIXTURES.find((r) => r.id === 'state-tn-tnrrrlt-2017'),
      id: 'test-undated',
      effectivePeriod: { effectiveDate: null, lastVerifiedAt: null },
    };
    const projected = projectSafeRuleView(undatedRule);
    expect(projected.evaluation.canExposeMetrics).toBe(false);
    expect(projected.evaluation.authoritativeStatus).toBe(VERIFICATION_STATUS.INCOMPLETE);
    expect(projected.displayedRefundTimelineDays).toBeNull();
    expect(projected.displayedDepositCapInfo).toContain('UNAVAILABLE');

    const futureRule = {
      ...RULE_FIXTURES.find((r) => r.id === 'state-tn-tnrrrlt-2017'),
      id: 'test-future',
      effectivePeriod: { effectiveDate: '2027-06-01', lastVerifiedAt: '2026-12-20' },
    };
    const futureEval = evaluateRuleAuthoritativeStatus(futureRule, {
      referenceDate: '2026-12-23',
    });
    expect(futureEval.canExposeMetrics).toBe(false);
  });

  it('blocks OTPs, passwords, Aadhaar, PAN, phone, email, IFSC, bank accounts, JWTs, and raw document base64', () => {
    const samples = [
      { text: 'My OTP is 445566' },
      { text: 'portal password=hunter2' },
      { text: 'Aadhaar 1234 5678 9012' },
      { text: 'PAN ABCDE1234F' },
      { text: 'Call 9876543210' },
      { text: 'Mail tenant@example.com' },
      { text: 'IFSC SBIN0001234' },
      { text: 'Account number 1234567890123' },
      { text: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjMifQ.sig' },
      { doc: `data:application/pdf;base64,${'A'.repeat(100)}` },
      { otp: '991122' },
    ];
    for (const payload of samples) {
      expect(validateNoCredentialsOrSensitivePII(payload).safe).toBe(false);
    }

    expect(
      validateNoCredentialsOrSensitivePII({
        title: 'Key handover slip and electricity meter reading 4120 kWh',
        referenceCode: 'TR-2026-00412',
      }).safe
    ).toBe(true);
  });

  it('maintains private evidence ledger, chronological ordering, printable summaries, and role-gated human review queue', () => {
    const store = new TenantDepositDisputeStore();

    const ev = store.addEvidenceItem({
      category: 'KEY_HANDOVER_RECORD',
      title: 'Signed flat key handover slip',
      eventDate: '2026-11-30',
      status: EVIDENCE_STATUS.COLLECTED,
      referenceCode: 'SLIP-01',
      privateNote: 'Handed over 2 sets of keys in presence of society guard.',
    });
    expect(ev.visibility).toBe('LOCAL_PRIVATE');

    store.updateEvidenceStatus(ev.id, EVIDENCE_STATUS.REQUESTED);
    expect(store.evidenceLedger[0].status).toBe(EVIDENCE_STATUS.REQUESTED);

    store.addApplicationRef({
      refNumber: 'TN-RA-2026-991',
      authorityOrPortal: 'Chennai Rent Authority',
      filedDate: '2026-12-15',
    });

    store.addMilestone({
      type: 'DEMAND_NOTICE_SENT',
      title: 'Itemised deposit refund demand sent by registered post',
      date: '2026-12-03',
      dueDate: '2026-12-18',
      summary: 'Requested full deposit refund minus verified electricity cycle dues.',
    });

    store.addPrivateNote('Check DLSA Front Office timing before filing petition.');

    const chronology = store.getChronology();
    expect(chronology.map((c) => c.date)).toEqual(['2026-11-30', '2026-12-03', '2026-12-15']);

    const plan = buildLayeredDisputePlan({ state: 'Tamil Nadu', district: 'Chennai' });
    const summaryDefault = buildPrintableCaseSummary({
      disputePlan: plan,
      trackerState: store.exportWorkspaceState(),
    });
    expect(summaryDefault.privateNotes).toHaveLength(0);
    expect(summaryDefault.evidenceLedger[0].privateNote).toBe('');

    const summaryWithNotes = buildPrintableCaseSummary({
      disputePlan: plan,
      trackerState: store.exportWorkspaceState(),
      includePrivateNotes: true,
    });
    expect(summaryWithNotes.privateNotes).toHaveLength(1);
    expect(summaryWithNotes.evidenceLedger[0].privateNote).toContain('society guard');

    const md = exportCaseSummaryMarkdown(summaryWithNotes);
    expect(md).toContain('TN-RA-2026-991');
    expect(md).toContain('Informational Guidance Only');
    const json = JSON.parse(exportCaseSummaryJson(summaryDefault));
    expect(json.jurisdiction.state).toBe('Tamil Nadu');

    // Review queue duplicate detection and role-gated resolution
    const dup = store.submitReviewItem({
      type: REVIEW_QUEUE_TYPE.BROKEN_LINK,
      targetRuleId: 'local-ka-bengaluru-stale-link',
      state: 'Karnataka',
      summary:
        'Bengaluru Urban legacy Rent Controller URL returned 404 and last-verified date exceeded 90 days.',
    });
    expect(dup.created).toBe(false);
    expect(dup.duplicateOf).toBe('rev-3807-2');

    expect(() =>
      store.resolveReviewItem({
        itemId: 'rev-3807-2',
        decision: REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED,
        rationale: 'Updated URL verified.',
        actorRole: 'citizen',
      })
    ).toThrow(/not authorized/);

    expect(() =>
      store.resolveReviewItem({
        itemId: 'rev-3807-2',
        decision: REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED,
        rationale: '   ',
        actorRole: 'reviewer',
      })
    ).toThrow(/rationale is mandatory/);

    const resolved = store.resolveReviewItem({
      itemId: 'rev-3807-2',
      decision: REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED,
      rationale: 'Verified updated Bengaluru district Rent Controller desk circular.',
      actorRole: 'reviewer',
      markTargetVerified: true,
      verifiedDate: '2026-12-23',
    });
    expect(resolved.status).toBe(REVIEW_QUEUE_STATUS.RESOLVED_ACCEPTED);
    expect(resolved.auditHistory).toHaveLength(2);
    const updatedRule = store.rules.find((r) => r.id === 'local-ka-bengaluru-stale-link');
    expect(updatedRule.verificationStatus).toBe(VERIFICATION_STATUS.VERIFIED);
    expect(updatedRule.officialSource.linkHealth).toBe(LINK_HEALTH_STATUS.ACTIVE);
    expect(updatedRule.lifecycleStatus).toBe(EFFECTIVE_LIFECYCLE_STATUS.CURRENT);
  });

  it('supports #6131 jurisdiction layers, unavailable status, redaction, duplicate evidence, date validation, and reviewer notes', () => {
    // Redaction
    const redacted = redactSensitiveText(
      'OTP is 123456 Aadhaar 1234 5678 9012 mail user@example.com'
    );
    expect(redacted).not.toContain('123456');
    expect(redacted).not.toContain('1234 5678 9012');
    expect(redacted).not.toContain('user@example.com');
    expect(redacted).toContain('[REDACTED:');

    // Jurisdiction layers & breakdown
    const plan = buildLayeredDisputePlan({
      state: 'Tamil Nadu',
      district: 'Chennai',
      referenceDate: '2026-12-23',
    });
    expect(plan.jurisdictionBreakdown.national.length).toBeGreaterThan(0);
    expect(plan.jurisdictionBreakdown.state.length).toBeGreaterThan(0);
    expect(plan.jurisdictionBreakdown.district.length).toBeGreaterThan(0);
    expect(plan.jurisdictionBreakdown.municipal.length).toBeGreaterThan(0);
    expect(plan.jurisdictionBreakdown.agency.length).toBeGreaterThan(0);
    expect(deriveJurisdictionLayer({ geography: { jurisdictionLevel: 'municipal' } })).toBe(
      'MUNICIPAL'
    );
    expect(getJurisdictionBreakdown(plan.layeredRules.centralRules).agency.length).toBeGreaterThan(
      0
    );

    // Checklist required vs optional progress
    const progress = getChecklistProgress(
      [
        { id: 'r1', required: true },
        { id: 'r2', required: true },
        { id: 'o1', required: false },
      ],
      { r1: true, o1: true }
    );
    expect(progress).toEqual({
      total: 3,
      completed: 2,
      requiredTotal: 2,
      requiredCompleted: 1,
      optionalTotal: 1,
      optionalCompleted: 1,
      percentComplete: 67,
    });

    // UNAVAILABLE status when source link is unreachable or invalid publication date
    const unreachableRule = {
      ...RULE_FIXTURES.find((r) => r.id === 'state-tn-tnrrrlt-2017'),
      id: 'test-unreachable',
      officialSource: {
        ...RULE_FIXTURES.find((r) => r.id === 'state-tn-tnrrrlt-2017').officialSource,
        linkHealth: LINK_HEALTH_STATUS.UNREACHABLE,
      },
    };
    const unreachableEval = evaluateRuleAuthoritativeStatus(unreachableRule, {
      referenceDate: '2026-12-23',
    });
    expect(unreachableEval.authoritativeStatus).toBe(VERIFICATION_STATUS.UNAVAILABLE);
    expect(unreachableEval.sourceExpiryWarning).toBe('UNAVAILABLE');
    expect(unreachableEval.canExposeMetrics).toBe(false);

    const badPubRule = {
      ...RULE_FIXTURES.find((r) => r.id === 'state-tn-tnrrrlt-2017'),
      id: 'test-bad-pub-date',
      officialSource: {
        ...RULE_FIXTURES.find((r) => r.id === 'state-tn-tnrrrlt-2017').officialSource,
        publicationDate: 'not-a-date',
      },
    };
    const badPubEval = evaluateRuleAuthoritativeStatus(badPubRule, {
      referenceDate: '2026-12-23',
    });
    expect(badPubEval.authoritativeStatus).toBe(VERIFICATION_STATUS.INCOMPLETE);
    expect(badPubEval.canExposeMetrics).toBe(false);

    // Version & amendment history projected
    const upRule = plan.layeredRules.centralRules.find(
      (r) => r.id === 'central-mta-2021-framework'
    );
    expect(upRule.version).toBe('2021.1');
    expect(upRule.publicationDate).toBe('2021-06-02');
    expect(upRule.amendmentHistory.length).toBeGreaterThanOrEqual(2);

    // Duplicate evidence detection
    const dupEv = detectDuplicateEvidenceItem(
      { category: 'KEY_HANDOVER_RECORD', title: 'Key slip', eventDate: '2026-11-30' },
      [{ category: 'KEY_HANDOVER_RECORD', title: 'key slip', eventDate: '2026-11-30', referenceCode: '' }]
    );
    expect(dupEv).not.toBeNull();

    // Milestone date validation & user-entered labeling
    const store = new TenantDepositDisputeStore();
    expect(() =>
      store.addMilestone({
        type: 'DEMAND_NOTICE_SENT',
        title: 'Invalid due date',
        date: '2026-12-10',
        dueDate: '2026-12-01',
      })
    ).toThrow(/cannot be earlier/);

    store.addMilestone({
      type: 'DEMAND_NOTICE_SENT',
      title: 'Valid demand',
      date: '2026-12-01',
      dueDate: '2026-12-15',
    });
    expect(store.getChronology()[0].originLabel).toContain('User-Entered');

    const md = exportCaseSummaryMarkdown(
      buildPrintableCaseSummary({ disputePlan: plan, trackerState: store.exportWorkspaceState() })
    );
    expect(md).toContain('User-Entered — Not Officially Confirmed');

    // Role-gated reviewer notes with immutable audit trail
    expect(() =>
      store.addReviewerNote({
        itemId: 'rev-3807-1',
        note: 'Unauthorized note',
        actorRole: 'citizen',
      })
    ).toThrow(/not authorized/);

    const noted = store.addReviewerNote({
      itemId: 'rev-3807-1',
      note: 'Awaiting official Pune DLSA PDF confirmation.',
      actorRole: 'reviewer',
    });
    expect(noted.reviewerNotes.length).toBeGreaterThanOrEqual(2);
    expect(noted.auditHistory.some((h) => h.action === 'REVIEWER_NOTE_ADDED')).toBe(true);
  });
});
