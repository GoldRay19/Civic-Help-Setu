import { describe, it, expect } from 'vitest';
import { OFFICIAL_SOURCES, GUIDE_META, SOURCE_INDEX } from './catalog.js';
import {
  evaluateSourceStatus,
  resolveGuidancePlan,
  buildRedactedExport,
  buildCorrectionReportDraft,
  getAllCatalogSources,
} from './engine.js';

describe('engine — source freshness & degraded states', () => {
  it('promotes verified records >180 days old to [OUTDATED] and 91-180 days old to [AGING]', () => {
    const outdated = evaluateSourceStatus(SOURCE_INDEX.src_old_recruitment_notice_snapshot, '2026-12-28');
    expect(outdated.status).toBe('outdated');
    expect(outdated.badge).toBe('[OUTDATED]');
    expect(outdated.ageDays).toBeGreaterThan(180);

    const aging = evaluateSourceStatus(SOURCE_INDEX.src_dopt_provisional_dv, '2026-12-28');
    expect(aging.status).toBe('aging');
    expect(aging.badge).toBe('[AGING]');
    expect(aging.ageDays).toBeGreaterThan(90);
    expect(aging.ageDays).toBeLessThanOrEqual(180);
  });

  it('preserves [CONFLICT], [INCOMPLETE], [UNAVAILABLE], and [ILLUSTRATIVE DEMO] distinctly', () => {
    expect(evaluateSourceStatus(SOURCE_INDEX.src_obc_ews_cutoff_conflict).badge).toBe('[CONFLICT]');
    expect(evaluateSourceStatus(SOURCE_INDEX.src_incomplete_state_dv_slas).badge).toBe('[INCOMPLETE]');
    expect(evaluateSourceStatus(null).badge).toBe('[UNAVAILABLE]');
    expect(evaluateSourceStatus(SOURCE_INDEX.src_illustrative_dv_scenario).badge).toBe('[ILLUSTRATIVE DEMO]');
  });

  it('evaluates every catalog source without crashing', () => {
    const all = getAllCatalogSources(GUIDE_META.referenceDate);
    expect(all.length).toBe(OFFICIAL_SOURCES.length);
    for (const src of all) {
      expect(src.evaluation.badge).toMatch(/^\[[A-Z ]+\]$/);
    }
  });
});

describe('engine — jurisdiction tiers, state mapping & urban/rural desks', () => {
  it('returns four distinct tiers covering central, state, district, and local body', () => {
    const plan = resolveGuidancePlan({ stateId: 'maharashtra', pathwayId: 'upsc_central', areaType: 'urban' });
    expect(plan.authorityMatrix.map((row) => row.tier)).toEqual([
      'central',
      'state',
      'district',
      'local_body',
    ]);
    expect(plan.authorityMatrix[0].authority).toContain('UPSC');
    expect(plan.authorityMatrix[1].authority).toContain('MPSC');
    expect(plan.authorityMatrix[3].authority).toContain('Municipal');
  });

  it('switches local body desk between urban and rural correctly', () => {
    const rural = resolveGuidancePlan({ stateId: 'tamil_nadu', areaType: 'rural' });
    const urban = resolveGuidancePlan({ stateId: 'tamil_nadu', areaType: 'urban' });
    expect(rural.authorityMatrix[3].authority).toContain('Village Administrative Officer');
    expect(urban.authorityMatrix[3].authority).toContain('Corporation');
  });

  it('flags partial states as [INCOMPLETE] and unmapped State/UT as [UNAVAILABLE] fallback', () => {
    const incomplete = resolveGuidancePlan({ stateId: 'delhi', pathwayId: 'state_psc' });
    expect(incomplete.authorityMatrix[1].mappingBadge).toBe('[INCOMPLETE]');
    expect(incomplete.degradedAlerts.some((a) => a.level === 'incomplete')).toBe(true);

    const unavailable = resolveGuidancePlan({ stateId: 'unmapped_state_ut', pathwayId: 'state_psc' });
    expect(unavailable.authorityMatrix[1].mappingBadge).toBe('[UNAVAILABLE]');
    expect(unavailable.authorityMatrix[1].url).toBe('https://services.india.gov.in/');
    expect(unavailable.degradedAlerts.some((a) => a.level === 'unavailable')).toBe(true);
  });
});

describe('engine — checklist tailoring, cross-links & safe escalation', () => {
  it('includes conditional documents matching the selected issue type and cross-links photo guide', () => {
    const categoryPlan = resolveGuidancePlan({ issueTypeId: 'category_certificate' });
    expect(categoryPlan.documentChecklist.some((d) => d.id === 'doc_category_cert')).toBe(true);
    expect(categoryPlan.crossLinkPhotoGuide).toBe(false);

    const photoPlan = resolveGuidancePlan({ issueTypeId: 'photo_signature_defect' });
    expect(photoPlan.documentChecklist.some((d) => d.id === 'doc_photo_sig_bundle')).toBe(true);
    expect(photoPlan.crossLinkPhotoGuide).toBe(true);
  });

  it('bypasses local desk and highlights 1930/15100 when risk flags are enabled', () => {
    const plan = resolveGuidancePlan({
      suspectedFraudOrBribery: true,
      needsAnonymousOrRetaliationSafe: true,
    });
    expect(plan.escalationLadder[0].bypassed).toBe(true);
    expect(plan.priorityHelplines.find((h) => h.id === 'hl_1930').highlighted).toBe(true);
    expect(plan.priorityHelplines.find((h) => h.id === 'hl_15100').highlighted).toBe(true);
  });
});

describe('engine — redacted exports & correction drafts', () => {
  it('exports redacted TXT, JSON, and CSV with disclaimer', () => {
    const txt = buildRedactedExport({ stateId: 'karnataka', checkedDocIds: ['doc_class10_dob'] }, 'txt');
    expect(txt.content).toContain('NOT a government service');
    expect(txt.content).toContain('Karnataka');
    expect(txt.content).toContain('[x]');

    const json = buildRedactedExport({ stateId: 'uttar_pradesh' }, 'json');
    const parsed = JSON.parse(json.content);
    expect(parsed.authorities).toHaveLength(4);
    expect(parsed.selections.state).toBe('Uttar Pradesh');

    const csv = buildRedactedExport({ stateId: 'maharashtra' }, 'csv');
    expect(csv.content.split('\n')).toHaveLength(5);
    expect(csv.content).toContain('OfficialURL');
  });

  it('blocks sensitive PII in correction report drafts without echoing raw values', () => {
    const secretRoll = 'ROLL-99887766';
    const secretPhone = '9876543210';
    const res = buildCorrectionReportDraft({
      issueType: 'outdated_url',
      affectedScope: 'Maharashtra MPSC portal',
      sourceUrl: 'https://mpsc.gov.in/',
      summary: `My roll is ${secretRoll} and phone is ${secretPhone}, please update this link.`,
    });
    expect(res.ok).toBe(false);
    expect(res.blockedForPrivacy).toBe(true);
    expect(res.draft).toBeNull();
    const joined = res.errors.join(' ');
    expect(joined).not.toContain(secretRoll);
    expect(joined).not.toContain(secretPhone);
  });

  it('creates an unsent local JSON draft for clean factual input', () => {
    const res = buildCorrectionReportDraft({
      issueType: 'wrong_rule_version',
      affectedScope: 'SSC regional DV checklist',
      sourceUrl: 'https://ssc.gov.in/?token=secret123#frag',
      summary: 'A newer corrigendum updated the document verification notice version for 2026.',
    });
    expect(res.ok).toBe(true);
    expect(res.draft.status).toBe('unsent_local_draft');
    expect(res.draft.officialSourceUrl).toBe('https://ssc.gov.in/');
  });
});
