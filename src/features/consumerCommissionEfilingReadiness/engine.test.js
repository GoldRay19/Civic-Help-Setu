import { describe, expect, it } from 'vitest';
import {
  CRORE_PAISE,
  LAKH_PAISE,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  addCalendarYears,
  buildCorrectionDraft,
  buildProgressCsv,
  buildReadinessSummary,
  computeDocumentReadiness,
  daysBetweenIso,
  evaluateLimitation,
  evaluateSourceFreshness,
  evaluateTerritorialGrounds,
  explainCaseStatus,
  formatRupeesFromPaise,
  getFeeBandForConsideration,
  resolveAuthorityAndJurisdiction,
} from './engine.js';
import {
  isValidIsoDate,
  validateCorrectionDraft,
  validateDecisionInputs,
  validateProgressEntry,
  validateSourceRecord,
} from './schema.js';

describe('schema date and form validators', () => {
  it('validates real ISO calendar dates and rejects impossible dates', () => {
    expect(isValidIsoDate('2026-12-30')).toBe(true);
    expect(isValidIsoDate('2024-02-29')).toBe(true);
    expect(isValidIsoDate('2026-02-29')).toBe(false);
    expect(isValidIsoDate('2026-13-01')).toBe(false);
    expect(isValidIsoDate('30-12-2026')).toBe(false);
  });

  it('validates decision inputs including custom notification ordering', () => {
    expect(
      validateDecisionInputs({ stateId: 'maharashtra', considerationRupees: '150000' }).valid
    ).toBe(true);

    const invalidAmt = validateDecisionInputs({
      stateId: 'maharashtra',
      considerationRupees: '-50',
    });
    expect(invalidAmt.valid).toBe(false);
    expect(invalidAmt.errors.considerationRupees).toBeTruthy();

    const unsureOk = validateDecisionInputs({
      stateId: 'maharashtra',
      amountUnsure: true,
      considerationRupees: '',
    });
    expect(unsureOk.valid).toBe(true);

    const badCustom = validateDecisionInputs({
      stateId: 'delhi',
      considerationRupees: '100000',
      useCustomRule: true,
      customRuleDate: '2026-06-01',
      customDistrictUpToRupees: '5000000',
      customStateUpToRupees: '4000000',
    });
    expect(badCustom.valid).toBe(false);
    expect(badCustom.errors.customStateUpToRupees).toContain('exceed');
  });

  it('validates local progress notes and correction drafts', () => {
    expect(
      validateProgressEntry({ shortLabel: 'TV warranty check', stage: 'under_scrutiny' }).valid
    ).toBe(true);
    expect(validateProgressEntry({ shortLabel: '', stage: 'bad_stage' }).valid).toBe(false);

    expect(
      validateCorrectionDraft({
        issueType: 'stale_link',
        summary: 'Link returned unreachable message during check.',
        officialUrl: 'https://e-jagriti.gov.in/',
      }).valid
    ).toBe(true);
    expect(
      validateCorrectionDraft({
        issueType: 'stale_link',
        summary: 'short',
        officialUrl: 'http://insecure.example.com/',
      }).valid
    ).toBe(false);
  });
});

describe('pecuniary, territorial, fee, and limitation checks', () => {
  it('switches pecuniary limits between enacted CPA 2019 and G.S.R. 912(E) by filing date', () => {
    const pre2021 = resolveAuthorityAndJurisdiction(
      {
        stateId: 'maharashtra',
        considerationRupees: '7500000', // ₹75 lakh
        plannedFilingDate: '2021-12-20',
        complainantLivesHere: true,
      },
      '2026-12-30'
    );
    expect(pre2021.forumLevel).toBe('district');
    expect(pre2021.limitVersion.id).toBe('cpa_2019_enacted');

    const post2021 = resolveAuthorityAndJurisdiction(
      {
        stateId: 'maharashtra',
        considerationRupees: '7500000', // ₹75 lakh
        plannedFilingDate: '2026-12-30',
        complainantLivesHere: true,
      },
      '2026-12-30'
    );
    expect(post2021.forumLevel).toBe('state');
    expect(post2021.limitVersion.id).toBe('gsr_912e_2021');
  });

  it('routes unfair-contract disputes to State (≤₹10 Cr) and National (>₹10 Cr)', () => {
    const stateLevel = resolveAuthorityAndJurisdiction({
      stateId: 'karnataka',
      disputeType: 'unfair_contract',
      considerationRupees: '100000',
    });
    expect(stateLevel.forumLevel).toBe('state');

    const nationalLevel = resolveAuthorityAndJurisdiction({
      stateId: 'karnataka',
      disputeType: 'unfair_contract',
      considerationRupees: '110000000', // ₹11 crore
    });
    expect(nationalLevel.forumLevel).toBe('national');
  });

  it('flags near-boundary, mixed compensation, forum mismatch, J&K UT, custom rule, and safety', () => {
    const result = resolveAuthorityAndJurisdiction(
      {
        stateId: 'jammu_kashmir',
        considerationRupees: '4900000', // within 10% of ₹50 lakh
        compensationMixedIn: true,
        plannedForum: 'state',
        urgentSafetyOrLoss: true,
        multipleOppositeParties: true,
        onlySomeOpInDistrict: true,
        complainantLivesHere: true,
      },
      '2026-12-30'
    );
    const kinds = result.warnings.map((w) => w.kind);
    expect(kinds).toContain('boundary');
    expect(kinds).toContain('conflicting');
    expect(kinds).toContain('unverified');
    expect(kinds).toContain('safety');
    expect(result.territorial.requiresPermission).toBe(true);
    expect(result.territorial.statusLabel).toBe('Commission permission may be required');
    expect(result.findingSources.forum.freshness.status).toBe('verified');
    expect(result.authorityHierarchy.every((t) => Boolean(t.source?.freshness))).toBe(true);
    expect(result.authorityHierarchy.map((t) => t.level)).toEqual([
      'central',
      'state',
      'district',
      'local',
    ]);

    const incompleteCustom = resolveAuthorityAndJurisdiction(
      {
        stateId: 'delhi',
        considerationRupees: '100000',
        useCustomRule: true,
        customRuleDate: '',
        customDistrictUpToRupees: '5000000',
        customStateUpToRupees: '4000000',
      },
      '2026-12-30'
    );
    expect(incompleteCustom.limitVersion.builtIn).toBe(true);
    expect(
      incompleteCustom.warnings.some(
        (w) => w.kind === 'incomplete' && w.text.includes('Custom Gazette notification')
      )
    ).toBe(true);
  });

  it('supports user-entered newer notifications while flagging them unverified', () => {
    const result = resolveAuthorityAndJurisdiction(
      {
        stateId: 'delhi',
        considerationRupees: '8000000', // ₹80 lakh
        plannedFilingDate: '2027-01-15',
        useCustomRule: true,
        customRuleTitle: 'Hypothetical 2027 Amendment',
        customRuleDate: '2027-01-01',
        customDistrictUpToRupees: '10000000',
        customStateUpToRupees: '50000000',
      },
      '2026-12-30'
    );
    expect(result.forumLevel).toBe('district');
    expect(result.limitVersion.builtIn).toBe(false);
    expect(result.warnings.some((w) => w.text.includes('not verified'))).toBe(true);
  });

  it('calculates Rule 7(2) inclusive fee bands accurately and flags pre-2022 gap', () => {
    expect(getFeeBandForConsideration(5 * LAKH_PAISE, '2026-12-30')?.feePaise).toBe(0);
    expect(getFeeBandForConsideration(5 * LAKH_PAISE + 100, '2026-12-30')?.feePaise).toBe(20000);
    expect(getFeeBandForConsideration(50 * LAKH_PAISE, '2026-12-30')?.feePaise).toBe(100000);
    expect(getFeeBandForConsideration(2 * CRORE_PAISE, '2026-12-30')?.feePaise).toBe(250000);
    expect(getFeeBandForConsideration(10 * CRORE_PAISE, '2026-12-30')?.feePaise).toBe(600000);
    expect(getFeeBandForConsideration(10 * CRORE_PAISE + 100, '2026-12-30')?.feePaise).toBe(750000);
    expect(getFeeBandForConsideration(5 * LAKH_PAISE, '2022-01-01')).toBeNull();
    expect(formatRupeesFromPaise(0)).toBe('₹0 (Nil)');
  });

  it('handles leap-year limitation math and flags conflicting start dates', () => {
    expect(addCalendarYears('2024-02-29', 2)).toBe('2026-02-28');
    expect(daysBetweenIso('2026-01-01', '2026-01-11')).toBe(10);

    const conflict = evaluateLimitation('2024-01-10', '2025-05-01', '2026-12-30');
    expect(conflict.status).toBe('conflicting');
    expect(conflict.hasConflict).toBe(true);

    const urgent = evaluateLimitation('2025-01-20', '', '2026-12-30');
    expect(urgent.status).toBe('urgent_window');

    const outside = evaluateLimitation('2023-01-01', '', '2026-12-30');
    expect(outside.status).toBe('outside_window');

    const futureCause = evaluateLimitation('2027-02-01', '', '2026-12-30');
    expect(futureCause.status).toBe('conflicting');
    expect(futureCause.hasConflict).toBe(true);
    expect(futureCause.headline).toContain('after the planned filing date');
  });

  it('evaluates territorial states for district and higher tiers', () => {
    expect(evaluateTerritorialGrounds({}, 'district').status).toBe('incomplete');
    expect(evaluateTerritorialGrounds({}, 'district').statusLabel).toBe('Territorial link needed');
    expect(evaluateTerritorialGrounds({}, 'state').status).toBe('verify_higher_tier');
    expect(evaluateTerritorialGrounds({}, 'state').statusLabel).toBe(
      'Confirm State / National bench rules'
    );
    expect(evaluateTerritorialGrounds({ causeAroseHere: true }, 'district').status).toBe('matched');
    expect(evaluateTerritorialGrounds({ causeAroseHere: true }, 'district').statusLabel).toBe(
      'Territorial link matched'
    );
  });
});

describe('source freshness, checklists, status explanations, and exports', () => {
  it('classifies verified, stale, superseded, unavailable, conflicting, and incomplete sources', () => {
    const byId = Object.fromEntries(OFFICIAL_SOURCES.map((s) => [s.id, s]));
    expect(evaluateSourceFreshness(byId['src-ejagriti'], '2026-12-30').status).toBe('verified');
    expect(evaluateSourceFreshness(byId['src-state-stale-example'], '2026-12-30').status).toBe('stale');
    expect(evaluateSourceFreshness(byId['src-edaakhil-legacy'], '2026-12-30').status).toBe('superseded');
    expect(evaluateSourceFreshness(byId['src-confonet-legacy'], '2026-12-30').status).toBe('unavailable');
    expect(evaluateSourceFreshness(byId['src-conflict-example'], '2026-12-30').status).toBe('conflicting');
    expect(evaluateSourceFreshness(byId['src-incomplete-local-example'], '2026-12-30').status).toBe(
      'incomplete'
    );

    const insecure = {
      ...byId['src-ejagriti'],
      url: 'javascript:alert(1)',
    };
    expect(evaluateSourceFreshness(insecure, '2026-12-30').status).toBe('incomplete');

    const futureVerified = {
      ...byId['src-ejagriti'],
      lastVerifiedDate: '2027-02-15',
    };
    expect(evaluateSourceFreshness(futureVerified, '2026-12-30').status).toBe('incomplete');
    expect(evaluateSourceFreshness(futureVerified, '2026-12-30').label).toBe('Future date');

    expect(validateSourceRecord(byId['src-ejagriti']).valid).toBe(true);
    expect(validateSourceRecord(byId['src-incomplete-local-example']).valid).toBe(false);
  });

  it('adapts document readiness checklist to dispute type and explains stages', () => {
    const ecom = computeDocumentReadiness('ecommerce', 'efiling_ejagriti', ['chk-ecommerce-grievance']);
    expect(ecom.applicable.some((i) => i.id === 'chk-ecommerce-grievance')).toBe(true);
    expect(ecom.applicable.some((i) => i.id === 'chk-contract-clause')).toBe(false);
    expect(ecom.completed).toBe(1);

    const defect = explainCaseStatus('defect_raised');
    expect(defect.title).toContain('Defect');
    expect(defect.explanation).toContain('NOT a decision on merits');
  });

  it('builds redacted summaries, formula-safe CSV, and correction drafts', () => {
    const result = resolveAuthorityAndJurisdiction({
      stateId: 'maharashtra',
      considerationRupees: '250000',
      complainantLivesHere: true,
    });
    const readiness = computeDocumentReadiness('goods_defect', 'efiling_ejagriti', []);
    const summary = buildReadinessSummary(
      result,
      readiness,
      [],
      'Call me at 9876543210 about CC/2026/12345'
    );
    expect(summary).toContain('[REDACTED_PHONE]');
    expect(summary).toContain('[REDACTED_CASE_REF]');
    expect(summary).not.toContain('9876543210');

    const csv = buildProgressCsv([
      {
        shortLabel: '=SUM(A1:A2)',
        stateId: '9876543210',
        forumLevel: 'district',
        stage: 'Case No. 44/2026',
        notes: 'Contact user@example.com',
      },
    ]);
    expect(csv).toContain(`"'=SUM(A1:A2)"`);
    expect(csv).toContain('[REDACTED_PHONE]');
    expect(csv).toContain('[REDACTED_CASE_REF]');
    expect(csv).toContain('[REDACTED_EMAIL]');

    const draft = buildCorrectionDraft({
      issueType: 'stale_link',
      summary: 'Old portal failed; email me at test@example.org',
      officialUrl: 'https://e-jagriti.gov.in/?session=secret123#frag',
    });
    expect(draft).toContain('https://e-jagriti.gov.in/');
    expect(draft).not.toContain('session=secret123');
    expect(draft).not.toContain('test@example.org');
  });
});
