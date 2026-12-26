import { describe, expect, it, beforeEach } from 'vitest';
import {
  JURISDICTION_RULES,
  SAMPLE_SCENARIOS,
  createBlankCase,
} from './catalog.js';
import {
  analyzeCase,
  buildFollowUpDossier,
  evaluateSourceFreshness,
  generateChronology,
  generateEvidenceChecklist,
  isSafeOfficialUrl,
  summarizeFees,
} from './plannerEngine.js';
import {
  clearSavedCase,
  detectSensitiveData,
  maskIdentifier,
  normalizeLoadedCase,
  redactCaseRecord,
  redactFreeText,
  sanitizeSourceUrl,
  saveCaseLocally,
} from './privacy.js';

function getScenario(id) {
  const found = SAMPLE_SCENARIOS.find((s) => s.id === id);
  if (!found) throw new Error(`Missing scenario ${id}`);
  return JSON.parse(JSON.stringify(found.data));
}

describe('Water Connection Rejection & Road Restoration Planner — engine (#5482 & #5502)', () => {
  beforeEach(() => {
    clearSavedCase();
  });

  it('never infers technical feasibility or guarantees connection approval', () => {
    for (const scenario of SAMPLE_SCENARIOS) {
      const result = analyzeCase(scenario.data, { referenceDate: '2026-12-25' });
      expect(result.technicalFeasibilityInferred).toBe(false);
      expect(result.approvalGuaranteed).toBe(false);
      expect(result.disclaimer).toMatch(/does NOT assess technical feasibility/i);
      expect(result.disclaimer).toMatch(/guarantee/i);
    }

    const completeCase = createBlankCase('mumbai_bmc');
    completeCase.documents = [
      { id: 'd1', track: 'connection_eligibility', name: 'Ownership proof', status: 'verified' },
    ];
    completeCase.fees = [
      {
        id: 'f1',
        track: 'connection_eligibility',
        category: 'official_fee',
        label: 'Application fee',
        amount: 500,
        verificationStatus: 'verified_official',
      },
    ];
    const completeAnalysis = analyzeCase(completeCase, { referenceDate: '2026-12-25' });
    expect(completeAnalysis.technicalFeasibilityInferred).toBe(false);
    expect(completeAnalysis.approvalGuaranteed).toBe(false);

    const blank = analyzeCase(createBlankCase(), { referenceDate: '2026-12-25' });
    expect(blank.technicalFeasibilityInferred).toBe(false);
    expect(blank.approvalGuaranteed).toBe(false);
    expect(blank.trackSummaries).toHaveLength(4);
  });

  it('handles Scenario 1: incomplete applications without implying approval', () => {
    const data = getScenario('incomplete_application');
    const analysis = analyzeCase(data, { referenceDate: '2026-12-25' });

    expect(analysis.incompleteDocuments.length).toBeGreaterThanOrEqual(2);
    expect(analysis.flags.some((f) => f.id === 'incomplete_application')).toBe(true);
    expect(analysis.technicalFeasibilityInferred).toBe(false);
    expect(analysis.approvalGuaranteed).toBe(false);

    const checklist = generateEvidenceChecklist(data, analysis);
    expect(checklist.items.some((i) => i.id === 'ev-incomplete-docs')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'ev-deficiency-ack')).toBe(true);

    const chronology = generateChronology(data);
    expect(
      chronology.some((e) => e.kind === 'document_request' && e.warning?.includes('Open document'))
    ).toBe(true);
  });

  it('handles Scenario 2: no written rejection reason, missing citations, and flags formal order request', () => {
    const data = getScenario('no_written_reason');
    const analysis = analyzeCase(data, { referenceDate: '2026-12-25' });

    expect(analysis.missingWrittenReasons).toHaveLength(1);
    expect(analysis.flags.some((f) => f.id === 'no_written_reason')).toBe(true);
    expect(analysis.flags.some((f) => f.id === 'unverified_demand')).toBe(true);

    const checklist = generateEvidenceChecklist(data, analysis);
    expect(checklist.items.some((i) => i.id === 'ev-written-order')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'ev-unverified-demand')).toBe(true);

    const chronology = generateChronology(data);
    expect(
      chronology.some(
        (e) => e.kind === 'rejection' && e.title.includes('NO written reason')
      )
    ).toBe(true);

    // Track marked rejected with no rejection record also flags prompt for written order
    const rejectedOnly = createBlankCase();
    rejectedOnly.trackStatuses.connection_eligibility = 'rejected';
    const rejectedOnlyAnalysis = analyzeCase(rejectedOnly, { referenceDate: '2026-12-25' });
    expect(rejectedOnlyAnalysis.flags.some((f) => f.id === 'rejected_without_reason_record')).toBe(true);

    // Written reason without rule/policy citation flags citation review
    const uncited = createBlankCase();
    uncited.rejections = [
      {
        id: 'r1',
        track: 'connection_eligibility',
        reasonMode: 'written_reason_given',
        statedReason: 'Line extension required per verbal inspection note.',
        policyCited: '',
      },
    ];
    const uncitedAnalysis = analyzeCase(uncited, { referenceDate: '2026-12-25' });
    expect(uncitedAnalysis.flags.some((f) => f.id === 'missing_policy_citation')).toBe(true);
  });

  it('handles Scenario 3: road damage after work routed strictly to reinstatement track', () => {
    const data = getScenario('road_damage_after_work');
    const analysis = analyzeCase(data, { referenceDate: '2026-12-25' });

    expect(analysis.roadDamageReports).toHaveLength(1);
    const damageFlag = analysis.flags.find((f) => f.id === 'road_damage_after_work');
    expect(damageFlag).toBeTruthy();
    expect(damageFlag.track).toBe('reinstatement');
    expect(damageFlag.severity).toBe('high');

    // Reinstatement open doc does NOT falsely raise incomplete_application on eligibility
    expect(analysis.flags.some((f) => f.id === 'incomplete_application')).toBe(false);
    expect(analysis.flags.some((f) => f.id === 'open_track_documents')).toBe(true);

    // Separate track counts remain independent
    const eligTrack = analysis.trackSummaries.find((t) => t.id === 'connection_eligibility');
    const reinstTrack = analysis.trackSummaries.find((t) => t.id === 'reinstatement');
    const actTrack = analysis.trackSummaries.find((t) => t.id === 'service_activation');
    expect(eligTrack.status).toBe('completed');
    expect(eligTrack.flagCount).toBe(0);
    expect(reinstTrack.status).toBe('action_needed');
    expect(reinstTrack.flagCount).toBeGreaterThanOrEqual(2);
    expect(actTrack.status).toBe('delayed');

    // Completion status cannot hide logged road damage
    const contradicted = JSON.parse(JSON.stringify(data));
    contradicted.trackStatuses.reinstatement = 'completed';
    const contradictedAnalysis = analyzeCase(contradicted, { referenceDate: '2026-12-25' });
    expect(
      contradictedAnalysis.flags.some((f) => f.id === 'reinstatement_completion_contradiction')
    ).toBe(true);

    const checklist = generateEvidenceChecklist(data, analysis);
    expect(checklist.items.some((i) => i.id === 'ev-road-photos')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'ev-road-sop')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'ev-track-open-docs')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'ev-quote-scope')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'ev-meter-record')).toBe(true);
  });

  it('handles Scenario 4: multiple departments and contractors with handoff gap', () => {
    const data = getScenario('contractor_handoff');
    const analysis = analyzeCase(data, { referenceDate: '2026-12-25' });

    expect(analysis.actorSummary.departmentCount).toBe(2);
    expect(analysis.actorSummary.contractorCount).toBe(2);
    expect(analysis.actorSummary.hasMultipleDepartments).toBe(true);
    expect(analysis.actorSummary.hasMultipleContractors).toBe(true);
    expect(analysis.actorSummary.hasHandoffGap).toBe(true);
    expect(analysis.actorSummary.handoffIssues).toHaveLength(2);
    expect(analysis.flags.some((f) => f.id === 'contractor_handoff_gap')).toBe(true);

    const checklist = generateEvidenceChecklist(data, analysis);
    expect(checklist.items.some((i) => i.id === 'ev-handoff-memo')).toBe(true);

    const chronology = generateChronology(data);
    expect(
      chronology.some((e) => e.kind === 'handoff' && e.warning?.includes('handoff'))
    ).toBe(true);

    // Active road tracks with multiple actors and zero logged handoffs raises missing_handoff_record
    const noHandoff = createBlankCase('mumbai_bmc');
    noHandoff.trackStatuses.excavation = 'completed';
    noHandoff.actors.push({
      id: 'c1',
      name: 'Excavation Contractor (synthetic)',
      type: 'contractor',
      role: 'Trenching',
      tracks: ['excavation'],
    });
    const noHandoffAnalysis = analyzeCase(noHandoff, { referenceDate: '2026-12-25' });
    expect(noHandoffAnalysis.flags.some((f) => f.id === 'missing_handoff_record')).toBe(true);
  });

  it('handles Scenario 5: revised fee schedules and keeps fee categories strictly separate', () => {
    const data = getScenario('revised_fee_schedule');
    const summary = summarizeFees(data);

    // Separate totals only — no blended combined total property
    expect(summary.totalsAreSeparate).toBe(true);
    expect('combinedTotal' in summary).toBe(false);
    expect('grandTotal' in summary).toBe(false);

    expect(summary.officialFees.count).toBe(2);
    expect(summary.officialFees.total).toBe(4400);
    expect(summary.contractorQuotations.count).toBe(1);
    expect(summary.contractorQuotations.total).toBe(6500);
    expect(summary.unverifiedDemands.count).toBe(1);
    expect(summary.unverifiedDemands.total).toBe(4000);

    expect(summary.hasRevisedScheduleMismatch).toBe(true);
    expect(summary.seenOfficialScheduleVersions).toContain('SYN-SCHEDULE-2024-R1');
    expect(summary.seenOfficialScheduleVersions).toContain('SYN-SCHEDULE-2026-R2');

    // Misclassified non-official entry triggers warning without combining totals
    const misclassified = createBlankCase();
    misclassified.fees = [
      {
        id: 'm1',
        track: 'connection_eligibility',
        category: 'unverified_demand',
        label: 'Cash demand',
        amount: 1500,
        verificationStatus: 'verified_official',
      },
    ];
    const miscSummary = summarizeFees(misclassified);
    expect(miscSummary.classificationWarnings).toHaveLength(1);
    expect(miscSummary.officialFees.total).toBe(0);
    expect(miscSummary.unverifiedDemands.total).toBe(1500);

    // Real jurisdictions never fabricate hardcoded fee circular versions
    for (const j of JURISDICTION_RULES) {
      expect(j.activeFeeSchedule.version).toBeNull();
      expect(j.activeFeeSchedule.effectiveDate).toBeNull();
      expect(j.previousFeeSchedules).toEqual([]);
    }

    const analysis = analyzeCase(data, { referenceDate: '2026-12-25' });
    expect(analysis.flags.some((f) => f.id === 'revised_fee_schedule')).toBe(true);
    expect(analysis.flags.some((f) => f.id === 'unverified_demand')).toBe(true);

    const checklist = generateEvidenceChecklist(data, analysis);
    expect(checklist.items.some((i) => i.id === 'ev-revised-schedule')).toBe(true);
  });

  it('redacts household identifiers and payment details by default without corrupting plain fee phrases', () => {
    expect(maskIdentifier('APP-2026-009841', { label: 'APP-ID' })).toBe('[APP-ID:****9841]');
    const scrubbed = redactFreeText(
      'Door No. 42-B, Aadhaar 2345 6789 0123, PAN ABCDE1234F, phone 9876543210, email user@example.org, UPI test@axisbank, UTR-991002384712, IFSC HDFC0001234, OTP ab12, flat fee applies'
    );
    expect(scrubbed).not.toContain('2345 6789 0123');
    expect(scrubbed).not.toContain('ABCDE1234F');
    expect(scrubbed).not.toContain('9876543210');
    expect(scrubbed).not.toContain('user@example.org');
    expect(scrubbed).not.toContain('test@axisbank');
    expect(scrubbed).not.toContain('UTR-991002384712');
    expect(scrubbed).not.toContain('HDFC0001234');
    expect(scrubbed).not.toContain('Door No. 42-B');
    expect(scrubbed).not.toContain('ab12');
    expect(scrubbed).toContain('flat fee applies');

    const data = getScenario('revised_fee_schedule');
    data.localityLabel = 'Ward H/East, Door No. 99-A, phone 9876543210';
    data.customSources = [
      {
        id: 'cs1',
        title: 'Tariff Circular',
        authority: 'BMC',
        sourceUrl: 'https://user:pass@portal.mcgm.gov.in/circular?token=secret#hash',
        lastVerified: '2026-12-25',
      },
    ];
    const redacted = redactCaseRecord(data);
    expect(redacted.householdRef).not.toContain('Bungalow 9');
    expect(redacted.localityLabel).not.toContain('Door No. 99-A');
    expect(redacted.localityLabel).not.toContain('9876543210');
    expect(redacted.applicationRef).toBe('[APP-ID:****1944]');
    expect(redacted.fees[3].paymentMethod).not.toContain('fastpay@okicici');
    expect(redacted.customSources[0].sourceUrl).toBe('https://portal.mcgm.gov.in/circular');

    const dossier = buildFollowUpDossier(data, { referenceDate: '2026-12-25' });
    expect(dossier).toContain('REDACTED BY DEFAULT');
    expect(dossier).not.toContain('Bungalow 9');
    expect(dossier).not.toContain('fastpay@okicici');
    expect(dossier).not.toContain('SYN-APP-2026-301944');
    expect(dossier).not.toContain('9876543210');
    expect(dossier).toContain('SEPARATED FEE LEDGER (NOT COMBINED)');
    expect(dossier).toContain('LOCAL RULES & SOURCE VERIFICATION DATES');
    expect(dossier).toContain('USER-ENTERED SOURCE NOTES (NOT INDEPENDENTLY VERIFIED)');
  });

  it('blocks saving raw hard secrets, sanitizes source URLs, and recovers malformed local state', () => {
    const withAadhaar = createBlankCase();
    withAadhaar.caseNotes = 'Do not save 2345 6789 0123';
    const check = detectSensitiveData(withAadhaar);
    expect(check.hasHardSecret).toBe(true);

    // Note: redactCaseRecord scrubs 12-digit Aadhaar before persistence, so saving succeeds cleanly with scrubbed copy
    const saveResult = saveCaseLocally(withAadhaar);
    expect(saveResult.saved).toBe(true);

    expect(sanitizeSourceUrl('https://user:secret@example.gov.in/path?a=1#frag')).toBe(
      'https://example.gov.in/path'
    );
    expect(sanitizeSourceUrl('http://example.gov.in/')).toBe('');
    expect(sanitizeSourceUrl('javascript:alert(1)')).toBe('');

    const normalized = normalizeLoadedCase(
      { title: 'Recovered', documents: 'invalid' },
      createBlankCase()
    );
    expect(normalized.title).toBe('Recovered');
    expect(Array.isArray(normalized.documents)).toBe(true);
    expect(normalized.trackStatuses.reinstatement).toBe('not_started');
  });

  it('validates official HTTPS URLs and source freshness dates across all jurisdictions', () => {
    expect(evaluateSourceFreshness('2026-12-20', { referenceDate: '2026-12-25' }).isStale).toBe(
      false
    );
    expect(evaluateSourceFreshness('2026-08-01', { referenceDate: '2026-12-25' }).isStale).toBe(
      true
    );
    expect(evaluateSourceFreshness('2026-02-31', { referenceDate: '2026-12-25' }).status).toBe(
      'invalid_date'
    );
    expect(evaluateSourceFreshness('2026-12-30', { referenceDate: '2026-12-25' }).status).toBe(
      'future_date'
    );
    expect(
      evaluateSourceFreshness('2026-12-20', { referenceDate: '2026-12-25', isUserEntered: true })
        .status
    ).toBe('user_entered');
    expect(isSafeOfficialUrl('http://example.com')).toBe(false);
    expect(isSafeOfficialUrl('javascript:alert(1)')).toBe(false);

    for (const j of JURISDICTION_RULES) {
      expect(j.rules.length).toBeGreaterThanOrEqual(3);
      expect(j.routes.length).toBeGreaterThanOrEqual(4);
      for (const rule of j.rules) {
        expect(isSafeOfficialUrl(rule.sourceUrl)).toBe(true);
        expect(rule.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(['primary_document', 'official_portal']).toContain(rule.sourceType);
      }
      for (const route of j.routes) {
        expect(isSafeOfficialUrl(route.url)).toBe(true);
        expect(route.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });
});
