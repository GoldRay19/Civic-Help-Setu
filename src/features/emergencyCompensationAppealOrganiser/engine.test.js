import { describe, expect, it } from 'vitest';
import {
  ALLOW_ELIGIBILITY_DECISION,
  ALLOW_LEGAL_DETERMINATION,
  ALLOW_PAYOUT_PROMISE,
  buildEvidenceChecklist,
  buildSummaryCsv,
  buildSummaryPayload,
  buildSummaryText,
  computeSourceHealth,
  evaluateDeadlineVariation,
  evaluateReferenceEntries,
  filterSources,
  parseStrictIsoDate,
  resolveAppealPathway,
  validateCatalogIntegrity,
} from './engine.js';

const REF_DATE = '2026-12-30';

describe('emergencyCompensationAppealOrganiser engine (#8060)', () => {
  it('passes catalog integrity with official HTTPS URLs, valid dates, and no fabricated contacts', () => {
    const check = validateCatalogIntegrity();
    expect(check.errors).toEqual([]);
    expect(check.ok).toBe(true);
  });

  it('enforces non-adjudication and no-payout-promise invariants', () => {
    expect(ALLOW_LEGAL_DETERMINATION).toBe(false);
    expect(ALLOW_ELIGIBILITY_DECISION).toBe(false);
    expect(ALLOW_PAYOUT_PROMISE).toBe(false);
  });

  it('rejects impossible calendar dates including 2026-02-30 and non-leap 2025-02-29', () => {
    expect(parseStrictIsoDate('2026-02-30')).toBeNull();
    expect(parseStrictIsoDate('2025-02-29')).toBeNull();
    expect(parseStrictIsoDate('2024-02-29')).not.toBeNull();
    expect(parseStrictIsoDate('30-12-2026')).toBeNull();
    expect(parseStrictIsoDate('2026-12-30')).not.toBeNull();
  });

  it('separates government relief from PMFBY crop insurance and applies All-India fallback', () => {
    const relief = resolveAppealPathway({
      schemeId: 'sdrf_ndrf_ex_gratia',
      stateId: 'other',
      issueId: 'delayed',
      referenceDate: REF_DATE,
    });
    expect(relief.isInsuranceChannel).toBe(false);
    expect(relief.isFallback).toBe(true);
    expect(relief.warnings.some((w) => w.kind === 'fallback')).toBe(true);
    expect(relief.flags).toEqual({
      isLegalDetermination: false,
      isEligibilityDecision: false,
      guaranteesOutcome: false,
    });

    const insurance = resolveAppealPathway({
      schemeId: 'pmfby_crop_insurance',
      stateId: 'kl',
      issueId: 'rejected',
      referenceDate: REF_DATE,
    });
    expect(insurance.isInsuranceChannel).toBe(true);
    expect(insurance.appealSteps.some((s) => s.title.includes('DGRC'))).toBe(true);
    expect(insurance.appealSteps.some((s) => s.title.includes('SLGRC'))).toBe(true);
  });

  it('surfaces conflicting guidance for UP and Odisha without picking a winner', () => {
    const up = resolveAppealPathway({
      schemeId: 'sdrf_ndrf_ex_gratia',
      stateId: 'up',
      issueId: 'delayed',
      referenceDate: REF_DATE,
    });
    expect(up.deadlineProfile.kind).toBe('conflicting');
    expect(up.deadlineProfile.conflictingOptions).toHaveLength(2);
    expect(up.warnings.some((w) => w.kind === 'conflicting')).toBe(true);

    const od = resolveAppealPathway({
      schemeId: 'house_damage_assistance',
      stateId: 'od',
      issueId: 'rejected',
      referenceDate: REF_DATE,
    });
    expect(od.deadlineProfile.kind).toBe('conflicting');
    expect(od.deadlineProfile.conflictingOptions).toHaveLength(2);
  });

  it('auto-promotes stale (>180 days) and surfaces unavailable sources', () => {
    const dl = resolveAppealPathway({
      schemeId: 'sdrf_ndrf_ex_gratia',
      stateId: 'dl',
      issueId: 'delayed',
      referenceDate: REF_DATE,
    });
    expect(dl.staleSources.length).toBeGreaterThan(0);
    expect(dl.warnings.some((w) => w.kind === 'stale')).toBe(true);

    const as = resolveAppealPathway({
      schemeId: 'sdrf_ndrf_ex_gratia',
      stateId: 'as',
      issueId: 'delayed',
      referenceDate: REF_DATE,
    });
    expect(as.unavailableSources.length).toBeGreaterThan(0);
    expect(as.warnings.some((w) => w.kind === 'unavailable')).toBe(true);

    const health = computeSourceHealth(REF_DATE);
    expect(health.stale).toBeGreaterThan(0);
    expect(health.unavailable).toBeGreaterThan(0);
    expect(health.conflicting).toBeGreaterThan(0);
    expect(filterSources({ status: 'stale' }, REF_DATE).length).toBe(health.stale);
  });

  it('evaluates deadline variations, user-supplied circular days, missing anchor, and bad chronology', () => {
    const badChrono = evaluateDeadlineVariation({
      schemeId: 'sdrf_ndrf_ex_gratia',
      stateId: 'kl',
      eventDate: '2026-10-10',
      applicationDate: '2026-10-05',
      decisionDate: '2026-10-01',
      appealFiledDate: '2026-09-25',
      referenceDate: REF_DATE,
    });
    expect(badChrono.errors.length).toBeGreaterThanOrEqual(3);

    const missingAnchor = evaluateDeadlineVariation({
      schemeId: 'house_damage_assistance',
      stateId: 'kl',
      decisionDate: '',
      statedWindowDays: '15',
      referenceDate: REF_DATE,
    });
    expect(missingAnchor.userWindowStatus).toBe('missing_anchor_date');

    const passed = evaluateDeadlineVariation({
      schemeId: 'house_damage_assistance',
      stateId: 'kl',
      decisionDate: '2026-11-01',
      statedWindowDays: '15',
      referenceDate: REF_DATE,
    });
    expect(passed.indicativeUserWindowDate).toBe('2026-11-16');
    expect(passed.userWindowStatus).toBe('passed_indicative');
    expect(passed.isLegalDetermination).toBe(false);

    const conflicting = evaluateDeadlineVariation({
      schemeId: 'sdrf_ndrf_ex_gratia',
      stateId: 'od',
      referenceDate: REF_DATE,
    });
    expect(conflicting.deadlineKind).toBe('conflicting');
    expect(conflicting.conflictingOptions).toHaveLength(2);
  });

  it('adapts evidence checklist when reference is missing or issue is recorded_incorrectly', () => {
    const withRef = buildEvidenceChecklist({
      schemeId: 'house_damage_assistance',
      issueId: 'recorded_incorrectly',
      hasReference: true,
      referenceDate: REF_DATE,
    });
    const withoutRef = buildEvidenceChecklist({
      schemeId: 'house_damage_assistance',
      issueId: 'recorded_incorrectly',
      hasReference: false,
      referenceDate: REF_DATE,
    });
    expect(withRef.some((i) => i.id === 'record_mismatch_sheet')).toBe(true);
    expect(withRef.some((i) => i.id === 'missing_ref_diary_request')).toBe(false);
    expect(withoutRef.some((i) => i.id === 'missing_ref_diary_request')).toBe(true);
  });

  it('handles missing references, duplicate hints, sensitive text, and reversed dates in tracker', () => {
    const result = evaluateReferenceEntries(
      [
        { id: '1', maskedReference: '', filedDate: '2026-10-10', lastUpdateDate: '2026-10-01' },
        { id: '2', maskedReference: 'EX-****-12', filedDate: '2026-10-10', lastUpdateDate: '2026-10-20' },
        { id: '3', maskedReference: 'ex-****-12', filedDate: '2026-02-30', note: 'Call 9876543210' },
      ],
      REF_DATE,
    );
    expect(result.summary.missingReferenceCount).toBe(1);
    expect(result.summary.duplicateHintCount).toBe(1);
    expect(result.summary.chronologyErrorCount).toBe(1);
    expect(result.summary.invalidDateCount).toBe(1);
    expect(result.entries[0].origin).toBe('user_entered');
    expect(result.entries[0].officiallyConfirmed).toBe(false);
    expect(result.entries[2].note).not.toContain('9876543210');
  });

  it('exports redacted TXT, JSON, and formula-safe CSV summaries with disclaimers', () => {
    const params = {
      schemeId: 'sdrf_ndrf_ex_gratia',
      stateId: 'up',
      issueId: 'rejected',
      hasReference: false,
      checkedIds: ['masked_app_receipt'],
      references: [
        {
          id: 'r1',
          maskedReference: '',
          stageLabel: 'Rejected / closed',
          authorityOffice: '=SUM(A1)',
          filedDate: '2026-11-01',
          note: 'Aadhaar 1234 5678 9012',
        },
      ],
      referenceDate: REF_DATE,
    };

    const json = buildSummaryPayload(params);
    expect(json.nonAdjudicationFlags.isLegalDetermination).toBe(false);
    expect(json.referenceLog.entries[0].maskedReference).toBe('[MISSING_REFERENCE]');
    expect(json.referenceLog.entries[0].note).not.toContain('1234 5678 9012');

    const txt = buildSummaryText(params);
    expect(txt).toContain('NOT a legal determination');
    expect(txt).toContain('[MISSING_REFERENCE]');
    expect(txt).not.toContain('1234 5678 9012');

    const csv = buildSummaryCsv(params);
    expect(csv).toContain("'=SUM(A1)");
    expect(csv).not.toContain('1234 5678 9012');
  });
});
