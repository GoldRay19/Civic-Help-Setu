import { describe, expect, it } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import {
  addDaysIso,
  buildCorrectionReportDraft,
  buildEvidenceChecklist,
  buildExportJson,
  buildExportText,
  diffDaysIso,
  estimateFollowUpMilestones,
  evaluateSourceStatus,
  filterOfficialSources,
  resolveAnganwadiPathway,
  summarizeSourceHealth,
  validateDraftPrivacy,
} from './engine.js';

describe('evaluateSourceStatus and date helpers', () => {
  it('computes ISO date differences and additions safely', () => {
    expect(diffDaysIso('2026-12-01', '2026-12-29')).toBe(28);
    expect(diffDaysIso('invalid', '2026-12-29')).toBeNull();
    expect(addDaysIso('2026-12-29', 3)).toBe('2027-01-01');
    expect(addDaysIso('2026-02-30', 5)).toBe('');
  });

  it('promotes verified records older than 180 days to outdated and future dates to conflict', () => {
    const base = {
      id: 's1',
      freshnessState: 'verified',
      dataKind: 'official_reference',
      lastVerifiedAt: '2026-01-01',
      summary: 'Test',
    };
    expect(evaluateSourceStatus(base, '2026-12-29').status).toBe('outdated');
    expect(evaluateSourceStatus(base, '2026-12-29').badge).toBe('[OUTDATED]');

    const future = { ...base, lastVerifiedAt: '2027-06-01' };
    expect(evaluateSourceStatus(future, '2026-12-29').status).toBe('conflicting');
    expect(evaluateSourceStatus(future, '2026-12-29').badge).toBe('[CONFLICT]');

    expect(evaluateSourceStatus(null).badge).toBe('[UNAVAILABLE]');
  });
});

describe('resolveAnganwadiPathway branching and jurisdiction variations', () => {
  it('distinguishes statutory entitlement from live availability for all resolutions', () => {
    const res = resolveAnganwadiPathway({
      jurisdictionId: 'maharashtra',
      tierId: 'district',
      pathwayId: 'service_eligibility',
      beneficiaryId: 'child_3y_6y',
    });
    expect(res.entitlement.caloriesKcal).toBe('500 kcal / day');
    expect(res.entitlement.proteinGrams).toBe('12–15 g / day');
    expect(res.availability.liveIntegrated).toBe(false);
    expect(res.availability.badge).toBe('[UNAVAILABLE]');
    expect(res.feeNote).toContain('₹0');
    expect(res.competentAuthority).toContain('CDPO');
  });

  it('flags outdated, conflicting, and incomplete state jurisdictions transparently', () => {
    const dl = resolveAnganwadiPathway({ jurisdictionId: 'delhi_nct' });
    expect(dl.provenance.freshnessBadge).toBe('[OUTDATED]');
    expect(dl.warnings.some((w) => w.includes('[OUTDATED]'))).toBe(true);

    const br = resolveAnganwadiPathway({ jurisdictionId: 'bihar' });
    expect(br.provenance.freshnessBadge).toBe('[CONFLICT]');
    expect(br.warnings.some((w) => w.includes('[CONFLICT]'))).toBe(true);

    const other = resolveAnganwadiPathway({ jurisdictionId: 'tamil_nadu_other' });
    expect(other.provenance.freshnessBadge).toBe('[INCOMPLETE]');
    expect(other.warnings.some((w) => w.includes('[INCOMPLETE]'))).toBe(true);
  });

  it('falls back safely when unknown jurisdiction ID is passed', () => {
    const res = resolveAnganwadiPathway({ jurisdictionId: 'non_existent_ut' });
    expect(res.jurisdiction.id).toBe('national_central');
    expect(res.warnings.length).toBeGreaterThan(0);
  });

  it('triggers NFSA Section 8 Food Security Allowance check for missed services and escalation', () => {
    const missed = resolveAnganwadiPathway({ pathwayId: 'missed_services' });
    expect(missed.foodAllowanceNotice).toContain('NFSA Section 8');

    const elig = resolveAnganwadiPathway({ pathwayId: 'service_eligibility' });
    expect(elig.foodAllowanceNotice).toBe('');
  });

  it('gates adolescent girl (14–18) nutrition support by Aspirational District / NER scope', () => {
    const outside = resolveAnganwadiPathway({
      beneficiaryId: 'adolescent_girl_14_18',
      aspirationalDistrict: 'no',
    });
    expect(outside.entitlement.scopeLimited).toBe(true);
    expect(outside.entitlement.aspirationalNote).toContain('Aspirational Districts');

    const inside = resolveAnganwadiPathway({
      beneficiaryId: 'adolescent_girl_14_18',
      aspirationalDistrict: 'yes',
    });
    expect(inside.entitlement.scopeLimited).toBe(false);
  });

  it('includes maternity benefit reference for pregnant/lactating women and higher norms for SAM children', () => {
    const pw = resolveAnganwadiPathway({ beneficiaryId: 'pregnant_lactating' });
    expect(pw.entitlement.caloriesKcal).toBe('600 kcal / day');
    expect(pw.entitlement.maternityLink).toBe(true);
    expect(pw.entitlement.additionalEntitlement).toContain('₹6,000');

    const sam = resolveAnganwadiPathway({ beneficiaryId: 'sam_child_6m_6y' });
    expect(sam.entitlement.caloriesKcal).toBe('800 kcal / day');
    expect(sam.entitlement.proteinGrams).toBe('20–25 g / day');
  });
});

describe('checklists, milestones, sources, exports, and correction drafts', () => {
  it('adapts evidence checklist items by pathway', () => {
    const recordList = buildEvidenceChecklist('record_correction');
    expect(recordList.some((i) => i.id === 'doc_poshan_error_type')).toBe(true);

    const escList = buildEvidenceChecklist('escalation_grievance');
    expect(escList.some((i) => i.id === 'doc_prior_representation')).toBe(true);
    expect(escList.some((i) => i.id === 'doc_poshan_error_type')).toBe(false);
  });

  it('handles empty, invalid, and valid milestone dates cleanly', () => {
    expect(estimateFollowUpMilestones('').status).toBe('empty');
    expect(estimateFollowUpMilestones('2026-02-31').status).toBe('invalid');
    const tech = estimateFollowUpMilestones('2026-12-01', 'record_correction');
    expect(tech.status).toBe('ok');
    expect(tech.milestones[0].suggestedDate).toBe('2026-12-03');
    expect(tech.disclaimer).toContain('Non-binding');
  });

  it('filters official sources and summarizes health accurately', () => {
    const health = summarizeSourceHealth();
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.verified).toBeGreaterThan(5);
    expect(health.outdated).toBeGreaterThanOrEqual(1);
    expect(health.conflicting).toBeGreaterThanOrEqual(1);
    expect(health.incomplete).toBeGreaterThanOrEqual(1);
    expect(health.unavailable).toBeGreaterThanOrEqual(1);
    expect(health.illustrativeDemo).toBe(1);

    expect(filterOfficialSources({ status: 'outdated' }).length).toBeGreaterThanOrEqual(1);
    expect(filterOfficialSources({ query: 'zzzz_no_match_xyz' })).toEqual([]);
  });

  it('redacts sensitive data in privacy checks and txt/json exports', () => {
    const privacy = validateDraftPrivacy({
      notes: 'Child: Aarav, phone 9876543210, Aadhaar 1234 5678 9012',
    });
    expect(privacy.safe).toBe(false);

    const routing = resolveAnganwadiPathway({ jurisdictionId: 'uttar_pradesh' });
    const txt = buildExportText({
      routing,
      checklist: buildEvidenceChecklist('missed_services'),
      checkedDocIds: ['doc_awc_ref'],
      notes: 'Mother: Meera, Aadhaar 1234 5678 9012, OTP 456789',
    });
    expect(txt).not.toContain('1234 5678 9012');
    expect(txt).not.toContain('456789');
    expect(txt).toContain('[REDACTED_AADHAAR]');
    expect(txt).toContain('NOT VERIFIED LIVE');

    const json = JSON.parse(
      buildExportJson({
        routing,
        notes: 'RCH ID: RCH123456',
      })
    );
    expect(json.redactedLocalNotes.redactedFields).toContain('notes');
    expect(json.availability.liveIntegrated).toBe(false);
  });

  it('validates and generates local unsent correction drafts', () => {
    const invalid = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      sourceUrl: 'http://insecure.example.com',
      summary: 'too short',
    });
    expect(invalid.ok).toBe(false);
    expect(invalid.errors.length).toBeGreaterThanOrEqual(2);

    const sensitive = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'Maharashtra',
      sourceUrl: 'https://icds.gov.in/',
      summary: 'Please check record for phone 9876543210 regarding THR delay.',
    });
    expect(sensitive.ok).toBe(false);
    expect(sensitive.errors.join(' ')).not.toContain('9876543210');

    const valid = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      geography: 'NCT of Delhi',
      sourceUrl: 'https://wcd.delhi.gov.in/',
      summary: 'Updated state portal circular date needs review for the Delhi WCD profile.',
    });
    expect(valid.ok).toBe(true);
    expect(valid.draft.sent).toBe(false);
  });
});
