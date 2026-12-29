import { describe, it, expect } from 'vitest';
import {
  ESCALATION_STEPS,
  OFFICIAL_SOURCES,
  STATE_PROFILES,
  SYNTHETIC_SAMPLE_CASES,
} from './catalog.js';
import {
  buildEvidenceChecklist,
  buildRedactedDraft,
  createSanitizedCaseRecord,
  evaluateEscalationDependencies,
  evaluateSourceFreshness,
  exportCasesCsv,
  exportCasesJson,
  exportCasesText,
  filterCases,
  filterSources,
  getEnrichedSources,
  resolveNavigationPlan,
  summarizeSourceHealth,
} from './engine.js';
import { redactSensitiveText, safeOfficialHttpsUrl } from './privacy.js';
import { isValidIsoDate } from './schema.js';

describe('catalog integrity', () => {
  it('ensures every non-empty official source URL passes allowlist HTTPS validation', () => {
    for (const src of OFFICIAL_SOURCES) {
      if (src.sourceUrl) {
        expect(safeOfficialHttpsUrl(src.sourceUrl), src.id).not.toBeNull();
      }
      if (src.statusCheckUrl) {
        expect(safeOfficialHttpsUrl(src.statusCheckUrl), `${src.id} status`).not.toBeNull();
      }
      if (src.lastVerifiedDate) {
        expect(isValidIsoDate(src.lastVerifiedDate), `${src.id} date`).toBe(true);
      }
    }
    for (const state of STATE_PROFILES) {
      expect(safeOfficialHttpsUrl(state.boardUrl), state.code).not.toBeNull();
      expect(safeOfficialHttpsUrl(state.boardStatusUrl), `${state.code} status`).not.toBeNull();
      expect(safeOfficialHttpsUrl(state.stateGrievanceUrl), `${state.code} grievance`).not.toBeNull();
    }
  });

  it('has unique source IDs, valid escalation dependencies, and zero PII in synthetic samples', () => {
    const ids = OFFICIAL_SOURCES.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);

    const stepIds = new Set(ESCALATION_STEPS.map((s) => s.id));
    expect(stepIds.size).toBe(ESCALATION_STEPS.length);
    for (const step of ESCALATION_STEPS) {
      expect(safeOfficialHttpsUrl(step.officialUrl)).not.toBeNull();
      for (const dep of step.dependsOn) {
        expect(stepIds.has(dep)).toBe(true);
      }
    }

    for (const sample of SYNTHETIC_SAMPLE_CASES) {
      expect(sample.isIllustrativeSample).toBe(true);
      expect(sample.officiallySubmitted).toBe(false);
      expect(sample.officiallyVerified).toBe(false);
      expect(redactSensitiveText(sample.observationSummary).hadRedactions).toBe(false);
      expect(redactSensitiveText(sample.localityLabel).hadRedactions).toBe(false);
    }
  });
});

describe('source freshness & health monitoring', () => {
  it('classifies verified, aging, stale, expired, conflicting, missing, and unavailable accurately', () => {
    const ref = '2026-12-29';
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://cpcb.gov.in/', lastVerifiedDate: '2026-12-01', catalogStatus: 'verified' },
        ref,
      ).status,
    ).toBe('verified');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://cpcb.gov.in/', lastVerifiedDate: '2026-08-15', catalogStatus: 'verified' },
        ref,
      ).status,
    ).toBe('aging');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://cpcb.gov.in/', lastVerifiedDate: '2026-04-10', catalogStatus: 'verified' },
        ref,
      ).status,
    ).toBe('stale');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://cpcb.gov.in/', lastVerifiedDate: '2025-10-01', catalogStatus: 'verified' },
        ref,
      ).status,
    ).toBe('expired');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://cpcb.gov.in/', lastVerifiedDate: '2026-12-29', catalogStatus: 'conflicting' },
        ref,
      ).status,
    ).toBe('conflicting');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://cpcb.gov.in/', lastVerifiedDate: '2027-02-01', catalogStatus: 'verified' },
        ref,
      ).status,
    ).toBe('conflicting');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: '', lastVerifiedDate: '', catalogStatus: 'missing' },
        ref,
      ).status,
    ).toBe('missing');
    expect(
      evaluateSourceFreshness(
        { sourceUrl: 'https://pgportal.gov.in/', lastVerifiedDate: '2026-12-29', catalogStatus: 'unavailable' },
        ref,
      ).status,
    ).toBe('unavailable');
  });

  it('summarizes and filters catalog health counts across stale and unavailable states', () => {
    const enriched = getEnrichedSources('2026-12-29');
    const summary = summarizeSourceHealth(enriched);
    expect(summary.total).toBe(OFFICIAL_SOURCES.length);
    expect(summary.verified).toBeGreaterThan(0);
    expect(summary.aging).toBeGreaterThan(0);
    expect(summary.stale).toBeGreaterThan(0);
    expect(summary.expired).toBeGreaterThan(0);
    expect(summary.conflicting).toBeGreaterThan(0);
    expect(summary.missing).toBeGreaterThan(0);
    expect(summary.unavailable).toBeGreaterThan(0);

    const staleOnly = filterSources(enriched, { freshnessStatus: 'stale' });
    expect(staleOnly.every((s) => s.freshness.status === 'stale')).toBe(true);
    const rtiOnly = filterSources(enriched, { query: 'RTI Act' });
    expect(rtiOnly.some((s) => s.id === 'src-rti-online')).toBe(true);
  });
});

describe('jurisdiction routing and escalation dependencies', () => {
  it('routes Ganga-basin states with NMCG channel and reflects 2024 Amendment applicability', () => {
    const upPlan = resolveNavigationPlan({
      stateCode: 'UP',
      district: 'Varanasi',
      issueCategory: 'polluted_outfall_discoloration',
      serviceVariation: 'urban_municipal_corporation',
      frequency: 'recurring_daily',
    });
    expect(upPlan.channels.some((c) => c.role === 'basin_specific')).toBe(true);
    expect(upPlan.stateProfile.waterAmendment2024Status).toBe('depends_on_state_resolution');

    const hpPlan = resolveNavigationPlan({
      stateCode: 'HP',
      district: 'Solan',
      issueCategory: 'foam_odor_chemical_sheen',
      serviceVariation: 'industrial_corridor_boundary',
      frequency: 'continuous_24x7',
    });
    expect(hpPlan.stateProfile.waterAmendment2024Status).toBe('applicable_direct');
    expect(hpPlan.parallelDepartments.some((d) => d.id === 'industrial_estate_cetp')).toBe(true);
  });

  it('falls back safely to OTHER when an unknown state code is supplied', () => {
    const fallback = resolveNavigationPlan({
      stateCode: 'ZZ',
      issueCategory: 'emergency_fish_kill_or_hazard',
    });
    expect(fallback.isFallbackState).toBe(true);
    expect(fallback.flags.some((f) => f.includes('national fallback'))).toBe(true);
    expect(fallback.flags.some((f) => f.includes('personal safety'))).toBe(true);
  });

  it('evaluates parallel and sequential escalation prerequisites accurately', () => {
    const initial = evaluateEscalationDependencies([]);
    expect(initial.find((n) => n.id === 'step-safe-doc').dependencyStatus).toBe('ready');
    expect(initial.find((n) => n.id === 'step-ulb-primary').dependencyStatus).toBe('blocked');
    expect(initial.find((n) => n.id === 'step-agency-handoff').dependencyStatus).toBe('blocked');

    const afterDoc = evaluateEscalationDependencies(['step-safe-doc']);
    expect(afterDoc.find((n) => n.id === 'step-ulb-primary').dependencyStatus).toBe('ready');
    expect(afterDoc.find((n) => n.id === 'step-spcb-parallel').dependencyStatus).toBe('ready');
    expect(afterDoc.find((n) => n.id === 'step-agency-handoff').dependencyStatus).toBe('blocked');

    const afterBoth = evaluateEscalationDependencies([
      'step-safe-doc',
      'step-ulb-primary',
      'step-spcb-parallel',
    ]);
    expect(afterBoth.find((n) => n.id === 'step-agency-handoff').dependencyStatus).toBe('ready');
  });

  it('prioritizes mandatory safety items in tailored evidence checklists', () => {
    const list = buildEvidenceChecklist('emergency_fish_kill_or_hazard');
    expect(list[0].priority).toBe('mandatory_safety');
    expect(list.some((item) => item.id === 'ev-emergency-alert')).toBe(true);
  });
});

describe('case sanitization, draft generation, and exports', () => {
  it('sanitizes PII on case creation and generates non-submitted drafts and safe exports', () => {
    const created = createSanitizedCaseRecord(
      {
        title: '=Bad Formula Culvert',
        stateCode: 'KA',
        district: 'Bengaluru Urban',
        localityLabel: 'Public footpath near Lake Culvert',
        issueCategory: 'recurring_contamination',
        frequency: 'recurring_daily',
        serviceVariation: 'urban_municipal_corporation',
        observedDate: '2026-12-22',
        observationSummary:
          'Grey foam seen at 07:00 IST. Call 9876543210 or complainant: Anita Rao.',
        maskedReference: 'KSPCB-***21',
        approxLat: '12.972',
        approxLng: '77.595',
      },
      { referenceDate: '2026-12-29' },
    );

    expect(created.ok).toBe(true);
    expect(created.record.officiallySubmitted).toBe(false);
    expect(created.record.officiallyVerified).toBe(false);
    expect(created.record.redactionCount).toBe(2);
    expect(created.record.observationSummary).toContain('[REDACTED-PHONE]');
    expect(created.record.observationSummary).toContain('[REDACTED-PARTY]');

    const plan = resolveNavigationPlan({ stateCode: 'KA', district: 'Bengaluru Urban' });
    const draft = buildRedactedDraft(created.record, plan);
    expect(draft).toContain('NOT SUBMITTED TO ANY GOVERNMENT AUTHORITY');
    expect(draft).not.toContain('9876543210');

    const csv = exportCasesCsv([created.record]);
    expect(csv).toContain('"\'=Bad Formula Culvert"');

    const json = JSON.parse(exportCasesJson([created.record]));
    expect(json.disclaimer).toContain('Not an official government filing');
    expect(json.records).toHaveLength(1);

    const text = exportCasesText([created.record]);
    expect(text).toContain('NOT submitted to or verified by any government agency');

    const withoutSamples = filterCases([...SYNTHETIC_SAMPLE_CASES, created.record], {
      includeSamples: false,
    });
    expect(withoutSamples).toHaveLength(1);
    expect(withoutSamples[0].id).toBe(created.record.id);
  });
});
