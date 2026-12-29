import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES, SCHEMES_CATALOG, STATES_AND_JURISDICTIONS } from './catalog.js';
import {
  buildDocumentChecklist,
  buildEscalationDraft,
  buildGapReportDraft,
  evaluateCorrectionGuidance,
  evaluateEligibility,
  evaluateSourceFreshness,
  exportMilestonesAsCsv,
  exportWorkspaceAsJson,
  filterSchemes,
  reconcileDisbursement,
} from './engine.js';

describe('catalog integrity and source freshness', () => {
  it('links every jurisdiction and scheme to an existing official source', () => {
    const sourceIds = new Set(OFFICIAL_SOURCES.map((s) => s.id));
    for (const state of STATES_AND_JURISDICTIONS) {
      expect(sourceIds.has(state.sourceId)).toBe(true);
    }
    for (const scheme of SCHEMES_CATALOG) {
      expect(sourceIds.has(scheme.sourceId)).toBe(true);
    }
  });

  it('flags stale, conflicting, expired, and unavailable sources transparently', () => {
    const up = OFFICIAL_SOURCES.find((s) => s.id === 'src-up-sch');
    expect(evaluateSourceFreshness(up, '2026-12-30').status).toBe('stale');

    const conflict = OFFICIAL_SOURCES.find((s) => s.id === 'src-conflicting-window');
    expect(evaluateSourceFreshness(conflict, '2026-12-30').status).toBe('conflicting');

    const expired = OFFICIAL_SOURCES.find((s) => s.id === 'src-expired-cycle');
    expect(evaluateSourceFreshness(expired, '2026-12-30').status).toBe('expired');

    const api = OFFICIAL_SOURCES.find((s) => s.id === 'src-legacy-api');
    expect(evaluateSourceFreshness(api, '2026-12-30').status).toBe('unavailable');

    const nsp = OFFICIAL_SOURCES.find((s) => s.id === 'src-nsp');
    expect(evaluateSourceFreshness(nsp, '2026-12-30').status).toBe('verified');
  });

  it('handles missing metadata and invalid dates without throwing', () => {
    expect(evaluateSourceFreshness(null).status).toBe('unavailable');
    expect(
      evaluateSourceFreshness({ url: 'https://scholarships.gov.in/', lastVerifiedDate: '2026-02-30' }).status,
    ).toBe('unverified');
    expect(evaluateSourceFreshness({ url: 'http://insecure.gov.in', lastVerifiedDate: '2026-12-29' }).status).toBe(
      'unavailable',
    );
  });
});

describe('scheme filtering', () => {
  it('filters by state, education level, application type, and keyword', () => {
    const mh = filterSchemes({ stateCode: 'MH', educationLevel: 'professional_technical' });
    expect(mh.some((s) => s.id === 'sch-mahadbt-post-matric')).toBe(true);
    expect(mh.some((s) => s.id === 'sch-ka-ssp-post-matric')).toBe(false);

    const ka = filterSchemes({ stateCode: 'KA', query: 'SSP' });
    expect(ka.map((s) => s.id)).toContain('sch-ka-ssp-post-matric');

    const none = filterSchemes({ stateCode: 'WB', query: 'nonexistent-scheme-xyz' });
    expect(none).toEqual([]);
  });
});

describe('eligibility branching', () => {
  const baseInput = {
    stateCode: 'MH',
    educationLevel: 'higher_education',
    applicationType: 'fresh',
    studyMode: 'regular',
    instituteRecognised: 'yes',
    annualIncomeInr: '200000',
    prevYearPercent: '72',
    studyingOutsideDomicile: false,
    receivingOtherGovtScholarship: false,
    hasAadhaarSeededBank: true,
  };

  it('flags duplicate government scholarship or distance mode as likely ineligible', () => {
    const dup = evaluateEligibility({ ...baseInput, receivingOtherGovtScholarship: true });
    expect(dup.ok).toBe(true);
    expect(dup.outcome).toBe('likely_ineligible_under_rule');

    const dist = evaluateEligibility({ ...baseInput, studyMode: 'distance' });
    expect(dist.outcome).toBe('likely_ineligible_under_rule');
  });

  it('flags stale jurisdiction (UP) and missing income transparently', () => {
    const up = evaluateEligibility({ ...baseInput, stateCode: 'UP' });
    expect(up.outcome).toBe('missing_info_or_unverified');
    expect(up.freshness.status).toBe('stale');

    const noIncome = evaluateEligibility({ ...baseInput, annualIncomeInr: '' });
    expect(noIncome.outcome).toBe('missing_info_or_unverified');
  });

  it('adds Maharashtra redeem reminder and inter-state check when applicable', () => {
    const res = evaluateEligibility({ ...baseInput, stateCode: 'MH', studyingOutsideDomicile: true });
    expect(res.outcome).toBe('conditional_check_needed');
    expect(res.nextSteps.some((s) => s.toLowerCase().includes('redeem'))).toBe(true);
    expect(res.checks.some((c) => c.rule === 'Domicile vs Study State')).toBe(true);
  });

  it('rejects invalid income or percentage ranges', () => {
    const bad = evaluateEligibility({ ...baseInput, prevYearPercent: '140', annualIncomeInr: '-5' });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);
  });
});

describe('document checklist and correction guidance', () => {
  it('tailors checklist by jurisdiction and tracks completion progress', () => {
    const mh = buildDocumentChecklist({ stateCode: 'MH', applicationType: 'renewal', checkedMap: { 'doc-bonafide': true } });
    expect(mh.items.some((d) => d.id === 'doc-cap-allotment')).toBe(true);
    expect(mh.items.some((d) => d.id === 'doc-sats-uucms')).toBe(false);
    expect(mh.completedCount).toBe(1);
    expect(mh.completionPercent).toBeGreaterThan(0);

    const ka = buildDocumentChecklist({ stateCode: 'KA', applicationType: 'fresh' });
    expect(ka.items.some((d) => d.id === 'doc-sats-uucms')).toBe(true);
    expect(ka.items.some((d) => d.id === 'doc-cap-allotment')).toBe(false);
  });

  it('distinguishes defected (self-editable) from rejected (closed)', () => {
    const defected = evaluateCorrectionGuidance('institute_defected', 'MH');
    expect(defected.canEditSelf).toBe(true);

    const rejected = evaluateCorrectionGuidance('institute_rejected', 'MH');
    expect(rejected.canEditSelf).toBe(false);
    expect(rejected.severity).toBe('error');
  });
});

describe('disbursement reconciliation engine', () => {
  it('handles unavailable status API transparently', () => {
    const res = reconcileDisbursement({
      stateCode: 'MH',
      portalStage: 'pfms_sent',
      pfmsStatus: 'api_unavailable',
      bankStatus: 'not_checked',
    });
    expect(res.ok).toBe(true);
    expect(res.classification).toBe('status_api_unavailable');
    expect(res.sources.some((s) => s.id === 'src-legacy-api')).toBe(true);
  });

  it('detects PFMS success with no bank credit and routes to bank / RBI CMS', () => {
    const res = reconcileDisbursement({
      stateCode: 'KA',
      portalStage: 'pfms_sent',
      pfmsStatus: 'payment_success',
      bankStatus: 'no_credit',
    });
    expect(res.classification).toBe('pfms_success_bank_missing');
    expect(res.recommendedEscalationStep).toBe(2);
    expect(res.sources.some((s) => s.id === 'src-rbi-cms')).toBe(true);
  });

  it('detects Aadhaar-NPCI unseeded bank blocker and PFMS rejection', () => {
    const unseeded = reconcileDisbursement({
      stateCode: 'MH',
      portalStage: 'pfms_sent',
      pfmsStatus: 'payment_rejected',
      bankStatus: 'aadhaar_unseeded',
    });
    expect(unseeded.classification).toBe('bank_dbt_blocker');
    expect(unseeded.severity).toBe('error');

    const rejected = reconcileDisbursement({
      stateCode: 'WB',
      portalStage: 'pfms_sent',
      pfmsStatus: 'payment_rejected',
      bankStatus: 'no_credit',
    });
    expect(rejected.classification).toBe('pfms_rejected');
  });

  it('calculates partial installment gap and flags MahaDBT redeem check', () => {
    const res = reconcileDisbursement({
      stateCode: 'MH',
      portalStage: 'pfms_sent',
      pfmsStatus: 'partial_credit',
      bankStatus: 'partial_credit',
      expectedAmountInr: '12000',
      receivedAmountInr: '5000',
    });
    expect(res.classification).toBe('partial_installment');
    expect(res.discrepancyAmount).toBe(7000);
    expect(res.actions.some((a) => a.toLowerCase().includes('redeem'))).toBe(true);
  });

  it('flags duplicate/overpayment risk, prolonged delays, and clean reconciliation', () => {
    const dup = reconcileDisbursement({
      stateCode: 'KA',
      portalStage: 'credited',
      pfmsStatus: 'payment_success',
      bankStatus: 'full_credit',
      expectedAmountInr: '5000',
      receivedAmountInr: '10000',
    });
    expect(dup.classification).toBe('duplicate_or_overpayment_risk');

    const delay = reconcileDisbursement({
      stateCode: 'UP',
      portalStage: 'district_state_pending',
      pfmsStatus: 'not_checked',
      bankStatus: 'not_checked',
      daysSinceLastUpdate: '75',
    });
    expect(delay.classification).toBe('prolonged_delay_escalate');
    expect(delay.actions.some((a) => a.toLowerCase().includes('stale'))).toBe(true);

    const ok = reconcileDisbursement({
      stateCode: 'KA',
      portalStage: 'credited',
      pfmsStatus: 'payment_success',
      bankStatus: 'full_credit',
      expectedAmountInr: '5000',
      receivedAmountInr: '5000',
    });
    expect(ok.classification).toBe('reconciled_credited');
    expect(ok.severity).toBe('success');
  });
});

describe('drafts and safe exports', () => {
  it('redacts sensitive IDs in escalation drafts, gap reports, CSV, and JSON exports', () => {
    const draft = buildEscalationDraft({
      stateCode: 'MH',
      portalStage: 'pfms_sent',
      pfmsStatus: 'payment_rejected',
      bankStatus: 'aadhaar_unseeded',
      summaryNote: 'Aadhaar 1234 5678 9012 IFSC SBIN0001234 OTP 482910',
    });
    expect(draft).not.toContain('1234 5678 9012');
    expect(draft).not.toContain('SBIN0001234');
    expect(draft).not.toContain('482910');

    const gap = buildGapReportDraft({
      category: 'stale_deadline',
      stateCode: 'UP',
      description: 'Updated circular notice published for 2026-27 cycle, check phone 9876543210.',
      officialUrl: 'https://scholarship.up.gov.in/',
    });
    expect(gap.ok).toBe(true);
    expect(gap.markdown).not.toContain('9876543210');

    const csv = exportMilestonesAsCsv([
      { date: '2026-12-30', stage: 'institute_pending', stateCode: 'MH', note: '=SUM(A1:A2) NSP12345678' },
    ]);
    expect(csv).toContain("'=SUM");
    expect(csv).not.toContain('NSP12345678');

    const json = exportWorkspaceAsJson({
      stateCode: 'MH',
      checkedDocs: { 'doc-bonafide': true, 'doc-income': false },
      milestones: [{ id: '1', date: '2026-12-30', stage: 'pfms_sent', note: 'MH20252600012345' }],
    });
    expect(json).not.toContain('MH20252600012345');
    expect(JSON.parse(json).checkedDocumentIds).toEqual(['doc-bonafide']);
  });
});
