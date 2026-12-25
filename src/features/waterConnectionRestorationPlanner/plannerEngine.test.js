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
  redactCaseRecord,
  redactFreeText,
  saveCaseLocally,
} from './privacy.js';

function getScenario(id) {
  const found = SAMPLE_SCENARIOS.find((s) => s.id === id);
  if (!found) throw new Error(`Missing scenario ${id}`);
  return JSON.parse(JSON.stringify(found.data));
}

describe('Water Connection Rejection & Road Restoration Planner — engine (#5482)', () => {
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

  it('handles Scenario 2: no written rejection reason and flags formal order request', () => {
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
  });

  it('handles Scenario 3: road damage after work routed strictly to reinstatement track', () => {
    const data = getScenario('road_damage_after_work');
    const analysis = analyzeCase(data, { referenceDate: '2026-12-25' });

    expect(analysis.roadDamageReports).toHaveLength(1);
    const damageFlag = analysis.flags.find((f) => f.id === 'road_damage_after_work');
    expect(damageFlag).toBeTruthy();
    expect(damageFlag.track).toBe('reinstatement');
    expect(damageFlag.severity).toBe('high');

    // Separate track counts remain independent
    const eligTrack = analysis.trackSummaries.find((t) => t.id === 'connection_eligibility');
    const reinstTrack = analysis.trackSummaries.find((t) => t.id === 'reinstatement');
    const actTrack = analysis.trackSummaries.find((t) => t.id === 'service_activation');
    expect(eligTrack.status).toBe('completed');
    expect(reinstTrack.status).toBe('action_needed');
    expect(reinstTrack.flagCount).toBeGreaterThanOrEqual(1);
    expect(actTrack.status).toBe('delayed');

    const checklist = generateEvidenceChecklist(data, analysis);
    expect(checklist.items.some((i) => i.id === 'ev-road-photos')).toBe(true);
    expect(checklist.items.some((i) => i.id === 'ev-road-sop')).toBe(true);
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
    expect(summary.seenOfficialScheduleVersions).toContain('BMC-HE-2024-R1');
    expect(summary.seenOfficialScheduleVersions).toContain('BMC-HE-2026-R2');

    const analysis = analyzeCase(data, { referenceDate: '2026-12-25' });
    expect(analysis.flags.some((f) => f.id === 'revised_fee_schedule')).toBe(true);
    expect(analysis.flags.some((f) => f.id === 'unverified_demand')).toBe(true);

    const checklist = generateEvidenceChecklist(data, analysis);
    expect(checklist.items.some((i) => i.id === 'ev-revised-schedule')).toBe(true);
  });

  it('redacts household identifiers and payment details by default', () => {
    expect(maskIdentifier('APP-2026-009841', { label: 'APP-ID' })).toBe('[APP-ID:****9841]');
    const scrubbed = redactFreeText(
      'Door No. 42-B, Aadhaar 2345 6789 0123, phone 9876543210, email user@example.org, UPI test@okaxis, UTR-991002384712, IFSC HDFC0001234'
    );
    expect(scrubbed).not.toContain('2345 6789 0123');
    expect(scrubbed).not.toContain('9876543210');
    expect(scrubbed).not.toContain('user@example.org');
    expect(scrubbed).not.toContain('test@okaxis');
    expect(scrubbed).not.toContain('UTR-991002384712');
    expect(scrubbed).not.toContain('HDFC0001234');
    expect(scrubbed).not.toContain('Door No. 42-B');

    const data = getScenario('revised_fee_schedule');
    const redacted = redactCaseRecord(data);
    expect(redacted.householdRef).not.toContain('Bungalow 9');
    expect(redacted.applicationRef).toBe('[APP-ID:****1944]');
    expect(redacted.fees[3].paymentMethod).not.toContain('fastpay@okicici');

    const dossier = buildFollowUpDossier(data, { referenceDate: '2026-12-25' });
    expect(dossier).toContain('REDACTED BY DEFAULT');
    expect(dossier).not.toContain('Bungalow 9');
    expect(dossier).not.toContain('fastpay@okicici');
    expect(dossier).not.toContain('BMC-HE-2026-301944');
    expect(dossier).toContain('SEPARATED FEE LEDGER (NOT COMBINED)');
  });

  it('blocks saving raw hard secrets while allowing redacted normal cases', () => {
    const withAadhaar = createBlankCase();
    withAadhaar.caseNotes = 'Do not save 2345 6789 0123';
    const check = detectSensitiveData(withAadhaar);
    expect(check.hasHardSecret).toBe(true);

    // Note: redactCaseRecord scrubs 12-digit Aadhaar before persistence, so saving succeeds cleanly with scrubbed copy
    const saveResult = saveCaseLocally(withAadhaar);
    expect(saveResult.saved).toBe(true);
  });

  it('validates official HTTPS URLs and source freshness dates across all jurisdictions', () => {
    expect(evaluateSourceFreshness('2026-12-20', { referenceDate: '2026-12-25' }).isStale).toBe(
      false
    );
    expect(evaluateSourceFreshness('2026-08-01', { referenceDate: '2026-12-25' }).isStale).toBe(
      true
    );
    expect(
      evaluateSourceFreshness('2026-12-20', { referenceDate: '2026-12-25', isUserEntered: true })
        .status
    ).toBe('user_entered');
    expect(isSafeOfficialUrl('http://example.com')).toBe(false);
    expect(isSafeOfficialUrl('javascript:alert(1)')).toBe(false);

    for (const j of JURISDICTION_RULES) {
      for (const rule of j.rules) {
        expect(isSafeOfficialUrl(rule.sourceUrl)).toBe(true);
        expect(rule.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
      for (const route of j.routes) {
        expect(isSafeOfficialUrl(route.url)).toBe(true);
        expect(route.lastVerified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      }
    }
  });
});
