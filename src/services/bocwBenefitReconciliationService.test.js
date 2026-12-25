import { describe, it, expect } from 'vitest';
import {
  BENEFIT_CATEGORIES,
  BOCW_BENEFIT_RULES,
  BOCW_CHECKLISTS,
  CHECKLIST_KINDS,
  CIRCULAR_STATUS,
  STATE_BOARD_PROFILES,
} from '../data/bocwBenefitReconciliationData';
import {
  BocwEvidenceLogStore,
  BocwSourceCorrectionQueue,
  buildPrintableChronology,
  detectCircularAlerts,
  evaluateRegistrationDates,
  evaluateBenefitRuleRecord,
  exportSourceCorrectionDrafts,
  evaluateWorkHistoryEvidence,
  exportChronologyJson,
  exportChronologyMarkdown,
  getStateBoardProfile,
  getBocwJurisdictionScope,
  getSourceFreshnessStatus,
  listBenefitRules,
  reconcileWorkerRegistrationAndBenefits,
  safeHttpUrl,
  validateNoCredentialsOrSensitivePII,
} from './bocwBenefitReconciliationService';

describe('bocwBenefitReconciliationService (#3781, #3801 extension)', () => {
  it('ensures every benefit rule carries state, valid sourceUrl, effectiveDate, and verificationStatus across all 5 categories', () => {
    expect(BOCW_BENEFIT_RULES.length).toBeGreaterThan(0);

    for (const rule of BOCW_BENEFIT_RULES) {
      expect(typeof rule.state).toBe('string');
      expect(rule.state.length).toBeGreaterThan(0);
      expect(safeHttpUrl(rule.sourceUrl)).not.toBeNull();
      expect(rule.effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(rule.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(typeof rule.verificationStatus).toBe('string');
      expect(rule.verificationStatus.length).toBeGreaterThan(0);
      expect(BENEFIT_CATEGORIES).toContain(rule.category);
    }

    const coveredCategories = new Set(BOCW_BENEFIT_RULES.map((r) => r.category));
    for (const category of BENEFIT_CATEGORIES) {
      expect(coveredCategories.has(category)).toBe(true);
    }
  });

  it('keeps central, state-board, and user-entered district authority scope separate', () => {
    const scope = getBocwJurisdictionScope('Uttar Pradesh', 'Lucknow');
    expect(scope.centralFramework.authority).toBe('Ministry of Labour & Employment');
    expect(scope.stateBoard.authority).toContain('Uttar Pradesh');
    expect(scope.district).toBe('Lucknow');
    expect(scope.districtOffice.status).toBe('NEEDS_OFFICIAL_CONFIRMATION');
    expect(scope.districtOffice.note).toContain('no district-specific route is verified');

    const unmapped = getBocwJurisdictionScope('Rajasthan', 'Jaipur');
    expect(unmapped.stateBoard).toBeNull();
    expect(unmapped.districtOffice.status).toBe('NEEDS_OFFICIAL_CONFIRMATION');
  });

  it('marks stale, missing, invalid, and future verification dates for human review', () => {
    const baseRule = BOCW_BENEFIT_RULES[0];
    expect(evaluateBenefitRuleRecord({ ...baseRule, lastVerifiedAt: '2025-01-01' }, '2026-12-19').freshnessStatus).toBe('STALE');
    expect(evaluateBenefitRuleRecord({ ...baseRule, lastVerifiedAt: null }, '2026-12-19').freshnessStatus).toBe('UNKNOWN');
    expect(evaluateBenefitRuleRecord({ ...baseRule, lastVerifiedAt: '2026-02-31' }, '2026-12-19').freshnessStatus).toBe('UNKNOWN');
    expect(evaluateBenefitRuleRecord({ ...baseRule, lastVerifiedAt: '2027-01-01' }, '2026-12-19').freshnessStatus).toBe('FUTURE_DATED');
    expect(getSourceFreshnessStatus('2025-01-01', '2026-12-19').needsHumanReview).toBe(true);
    const unsafeLink = evaluateBenefitRuleRecord({ ...baseRule, sourceUrl: 'javascript:alert(1)' }, '2026-12-19');
    expect(unsafeLink.hasRequiredRuleMetadata).toBe(false);
    expect(unsafeLink.requiresHumanVerification).toBe(true);
  });

  it('maps board registration, renewal, and contribution rules by state and flags unmapped states safely', () => {
    for (const stateName of Object.keys(STATE_BOARD_PROFILES)) {
      const board = getStateBoardProfile(stateName);
      expect(board.isMappedState).toBe(true);
      expect(safeHttpUrl(board.sourceUrl)).not.toBeNull();
      expect(board.effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(board.registration.minWorkDaysLast12Months).toBe(90);
      expect(board.registration.issuingAuthority).toBe(board.boardName);
      expect(board.registration.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(board.renewalAndContribution.lastVerifiedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }

    const unmapped = getStateBoardProfile('Rajasthan');
    expect(unmapped.isMappedState).toBe(false);
    expect(unmapped.renewalAndContribution.renewalCycleMonths).toBeNull();
    expect(unmapped.renewalAndContribution.annualContributionSummary).toContain('UNAVAILABLE');
  });

  it('detects expired registration past state renewal cycle and grace window', () => {
    // UP cycle is 12 months + 90 days grace. Last renewed 2024-01-01 -> expired 2025-01-01, grace ended 2025-04-01.
    const result = reconcileWorkerRegistrationAndBenefits(
      {
        state: 'Uttar Pradesh',
        district: 'Lucknow',
        workerAge: 34,
        registrationDate: '2022-01-01',
        lastRenewalDate: '2024-01-01',
        daysWorkedLast12Months: 120,
        workHistoryIssuer: 'EMPLOYER_CONTRACTOR',
        hasContributionReceipt: true,
        targetBenefitCategory: 'education',
      },
      '2026-12-19'
    );

    expect(result.overallStatus).toBe('EXPIRED_REGISTRATION');
    expect(result.dateEvaluation.status).toBe('EXPIRED_REGISTRATION');
    expect(result.dateEvaluation.isExpired).toBe(true);
    expect(result.recommendedChecklistKinds).toContain('renewal');
    expect(result.recommendedChecklistKinds).toContain('rejection');
    expect(result.recommendedChecklistKinds).toContain('appeal');
    expect(result.benefitEvaluations[0].matchStatus).toBe('EXPIRED_REGISTRATION');
    expect(result.benefitEvaluations[0].blockers.some((b) => b.includes('EXPIRED_REGISTRATION'))).toBe(true);
    expect(result.guardrails.approvalPrediction).toBe('NOT_PERMITTED');
    expect(result.guardrails.legalGuarantee).toBe(false);
  });

  it('identifies active grace-period window without falsely declaring active status', () => {
    // Delhi cycle 12 months + 365 days grace. Renewed 2025-10-01 -> expired 2026-10-01, grace ends 2027-10-01.
    const dateEval = evaluateRegistrationDates({
      state: 'Delhi',
      registrationDate: '2023-10-01',
      lastRenewalDate: '2025-10-01',
      referenceDate: '2026-12-19',
    });

    expect(dateEval.status).toBe('IN_GRACE_PERIOD');
    expect(dateEval.isInGracePeriod).toBe(true);
    expect(dateEval.isExpired).toBe(false);
  });

  it('detects incomplete work-history evidence when days < 90 or certificate issuer is missing', () => {
    const under90 = reconcileWorkerRegistrationAndBenefits(
      {
        state: 'Maharashtra',
        workerAge: 29,
        registrationDate: '2024-01-10',
        lastRenewalDate: '2026-06-10',
        daysWorkedLast12Months: 65,
        workHistoryIssuer: 'EMPLOYER_CONTRACTOR',
        targetBenefitCategory: 'maternity',
      },
      '2026-12-19'
    );

    expect(under90.overallStatus).toBe('INCOMPLETE_WORK_HISTORY_EVIDENCE');
    expect(under90.workHistoryEvaluation.isComplete).toBe(false);
    expect(under90.workHistoryEvaluation.missingItems.some((m) => m.includes('90-day'))).toBe(true);
    expect(under90.benefitEvaluations[0].matchStatus).toBe('INCOMPLETE_WORK_HISTORY_EVIDENCE');

    const missingCert = evaluateWorkHistoryEvidence({
      state: 'Maharashtra',
      daysWorkedLast12Months: 110,
      workHistoryIssuer: 'NONE',
    });
    expect(missingCert.status).toBe('INCOMPLETE_WORK_HISTORY_EVIDENCE');
    expect(missingCert.isComplete).toBe(false);
    expect(missingCert.missingItems.some((m) => m.includes('No 90-day construction work certificate'))).toBe(true);
  });

  it('reconciles valid active worker dates without predicting approval or guaranteeing legal entitlement', () => {
    const result = reconcileWorkerRegistrationAndBenefits(
      {
        state: 'Delhi',
        workerAge: 30,
        registrationDate: '2024-05-01',
        lastRenewalDate: '2026-05-01',
        daysWorkedLast12Months: 120,
        workHistoryIssuer: 'TRADE_UNION',
        hasContributionReceipt: true,
        targetBenefitCategory: 'maternity',
      },
      '2026-12-19'
    );

    expect(result.overallStatus).toBe('CONDITIONS_ALIGNED_FOR_BOARD_REVIEW');
    expect(result.dateEvaluation.status).toBe('ACTIVE');
    expect(result.workHistoryEvaluation.isComplete).toBe(true);
    expect(result.benefitEvaluations[0].matchStatus).toBe('PUBLISHED_CONDITIONS_MATCHED_FOR_REVIEW');
    expect(result.benefitEvaluations[0].approvalPrediction).toBe('NOT_PERMITTED');
    expect(result.benefitEvaluations[0].legalGuarantee).toBe(false);
    expect(result.guardrails.informationalNotice).toContain('No Automatic Approval Prediction or Legal Guarantee');
  });

  it('flags waiting period shortfalls and age restrictions (e.g. pension at 60+)', () => {
    const result = reconcileWorkerRegistrationAndBenefits(
      {
        state: 'Uttar Pradesh',
        workerAge: 35,
        registrationDate: '2026-08-01',
        lastRenewalDate: '2026-08-01',
        daysWorkedLast12Months: 100,
        workHistoryIssuer: 'EMPLOYER_CONTRACTOR',
        targetBenefitCategory: 'pension',
      },
      '2026-12-19'
    );

    const pensionEval = result.benefitEvaluations.find((b) => b.category === 'pension');
    expect(pensionEval.matchStatus).toBe('CONDITIONS_NOT_MET_OR_INCOMPLETE');
    expect(pensionEval.blockers.some((b) => b.includes('AGE_OUTSIDE_PUBLISHED_RANGE'))).toBe(true);
    expect(pensionEval.blockers.some((b) => b.includes('WAITING_PERIOD_NOT_MET'))).toBe(true);
  });

  it('flags overlapping, superseded, and conflicting scheme circulars', () => {
    const kaAlerts = detectCircularAlerts({ state: 'Karnataka', category: 'education' });
    expect(kaAlerts.some((a) => a.circularStatus === CIRCULAR_STATUS.SUPERSEDED)).toBe(true);

    const pbResult = reconcileWorkerRegistrationAndBenefits(
      {
        state: 'Punjab',
        workerAge: 36,
        registrationDate: '2023-01-01',
        lastRenewalDate: '2026-06-01',
        daysWorkedLast12Months: 120,
        workHistoryIssuer: 'EMPLOYER_CONTRACTOR',
        targetBenefitCategory: 'housing',
      },
      '2026-12-19'
    );
    const pbHousing = pbResult.benefitEvaluations[0];
    expect(pbHousing.matchStatus).toBe('CIRCULAR_VERIFICATION_REQUIRED');
    expect(pbHousing.blockers.some((b) => b.includes('CONFLICTING_CIRCULAR'))).toBe(true);
    expect(pbResult.circularAlerts.some((a) => a.id === 'circ-central-eshram-vs-bocw')).toBe(true);
  });

  it('provides 4 separate checklists and enforces PII-free grievance evidence log & printable chronology', () => {
    expect(CHECKLIST_KINDS).toEqual(['application', 'renewal', 'rejection', 'appeal']);
    for (const kind of CHECKLIST_KINDS) {
      expect(BOCW_CHECKLISTS[kind].items.length).toBeGreaterThanOrEqual(4);
    }

    const store = new BocwEvidenceLogStore();
    expect(() =>
      store.addEntry({
        eventDate: '2026-11-15',
        eventType: 'BENEFIT_APPLICATION',
        title: 'Submitted scholarship form with Aadhaar 1234 5678 9012',
      })
    ).toThrow(/sensitive PII/i);

    expect(
      validateNoCredentialsOrSensitivePII({ notes: 'Call +91 9876543210 or SBIN0001234' }).safe
    ).toBe(false);

    store.addEntry({
      eventDate: '2026-12-01',
      eventType: 'DEFICIENCY_OR_REJECTION_NOTICE',
      title: 'Received deficiency notice asking for 90-day certificate',
      authorityOrOffice: 'ALC Lucknow',
      maskedReference: 'UPBOCW-****-4419',
    });
    store.addEntry({
      eventDate: '2026-11-10',
      eventType: 'BENEFIT_APPLICATION',
      title: 'Filed education stipend application',
      authorityOrOffice: 'UPBOCW Portal',
      maskedReference: 'UPBOCW-****-4400',
    });

    const reconciliation = reconcileWorkerRegistrationAndBenefits(
      {
        state: 'Uttar Pradesh',
        district: 'Lucknow',
        workerAge: 34,
        registrationDate: '2024-06-15',
        lastRenewalDate: '2026-06-15',
        daysWorkedLast12Months: 110,
        workHistoryIssuer: 'EMPLOYER_CONTRACTOR',
      },
      '2026-12-19'
    );

    const chronology = buildPrintableChronology({
      reconciliation,
      evidenceLog: store.listEntries(),
      checklistProgress: { application: ['app-age', 'app-90days'] },
    });

    const dates = chronology.chronologyEvents.map((e) => e.date);
    expect(dates).toEqual([...dates].sort());

    const md = exportChronologyMarkdown(chronology);
    expect(md).toContain('No Automatic Approval Prediction or Legal Guarantee');
    expect(md).toContain('Filed education stipend application');

    const parsedJson = JSON.parse(exportChronologyJson(chronology));
    expect(parsedJson.state).toBe('Uttar Pradesh');
    expect(parsedJson.district).toBe('Lucknow');
    expect(parsedJson.jurisdictionScope.districtOffice.status).toBe('NEEDS_OFFICIAL_CONFIRMATION');
    expect(md).toContain('District context:** Lucknow');
    expect(listBenefitRules({ state: 'Uttar Pradesh', includeSuperseded: true }).length).toBe(5);
  });

  it('tracks application, notice, response, and appeal milestones with explicit user-entered provenance', () => {
    const store = new BocwEvidenceLogStore();
    store.addEntry({ eventType: 'APPLICATION_REFERENCE_RECORDED', eventDate: '2026-01-02', title: 'Application submitted', maskedReference: 'BOARD-****-42' });
    store.addEntry({ eventType: 'BOARD_NOTICE_RECEIVED', eventDate: '2026-01-10', title: 'Deficiency notice received' });
    store.addEntry({ eventType: 'RESPONSE_SUBMITTED', eventDate: '2026-01-12', title: 'Response sent' });
    store.addEntry({ eventType: 'APPEAL_MILESTONE', eventDate: '2026-02-01', title: 'Appeal hearing scheduled' });
    expect(store.listEntries().map((entry) => entry.eventType)).toEqual([
      'APPLICATION_REFERENCE_RECORDED', 'BOARD_NOTICE_RECEIVED', 'RESPONSE_SUBMITTED', 'APPEAL_MILESTONE',
    ]);
  });

  it('creates a private correction worklist, validates sources and sensitive text, and exports a non-submitted draft', () => {
    const queue = new BocwSourceCorrectionQueue();
    const note = queue.addReport({
      state: 'Uttar Pradesh',
      district: 'Lucknow',
      ruleId: 'up-education-sant-ravidas',
      issueType: 'stale_source',
      sourceUrl: 'https://upbocw.in/notices/current',
      notes: 'Please verify whether this source has a newer notice.',
    });
    expect(note.status).toBe('LOCAL_DRAFT_NOT_SUBMITTED');
    expect(queue.listReports()).toHaveLength(1);
    expect(() => queue.addReport({
      state: 'Uttar Pradesh', district: 'Lucknow', ruleId: note.ruleId,
      issueType: note.issueType, sourceUrl: note.sourceUrl, notes: 'Duplicate note with enough detail.',
    })).toThrow(/matching local source review note/i);
    expect(() => queue.addReport({
      state: 'Uttar Pradesh', ruleId: 'some-rule', issueType: 'stale_source',
      notes: 'My Aadhaar is 1234 5678 9012 and it needs checking.',
    })).toThrow(/sensitive data/i);
    expect(() => queue.addReport({
      state: 'Uttar Pradesh', ruleId: 'up-education-sant-ravidas', issueType: 'stale_source',
      sourceUrl: 'javascript:alert(1)', notes: 'Please verify the current official source.',
    })).toThrow(/valid HTTP or HTTPS/i);
    expect(() => queue.addReport({
      state: 'Delhi', ruleId: 'up-education-sant-ravidas', issueType: 'stale_source',
      notes: 'Please verify the current official source.',
    })).toThrow(/does not belong to the selected state/i);
    const exported = JSON.parse(exportSourceCorrectionDrafts(queue.listReports()));
    expect(exported.submissionStatus).toBe('NOT_SUBMITTED');
    expect(exported.reports).toHaveLength(1);
    expect(queue.removeReport(note.id)).toBe(true);
  });
});
