import { describe, expect, it } from 'vitest';
import {
  buildCorrectionReportDraft,
  buildRoutingPlan,
  createSanitizedRegisterEntry,
  evaluateSourceFreshness,
  exportRegisterAsCsv,
  exportRegisterAsJson,
  exportRegisterAsText,
  filterOfficialSources,
  filterRegisterEntries,
  isEntryOverdue,
  summarizeRegister,
} from './engine.js';
import { ILLUSTRATIVE_SAMPLE_ENTRIES, OFFICIAL_SOURCES } from './catalog.js';

const REF_DATE = '2026-12-28';

describe('source freshness & quality transparency (#6952)', () => {
  it('evaluates verified, aging, stale, incomplete, conflicting, and unavailable states', () => {
    const byId = Object.fromEntries(OFFICIAL_SOURCES.map((s) => [s.id, s]));

    expect(evaluateSourceFreshness(byId['src-mgnrega-sa-reports'], REF_DATE).status).toBe('verified');
    expect(evaluateSourceFreshness(byId['src-pmposhan'], REF_DATE).status).toBe('aging');
    expect(evaluateSourceFreshness(byId['src-up-sau-stale'], REF_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness(byId['src-od-ossaat'], REF_DATE).status).toBe('incomplete');
    expect(evaluateSourceFreshness(byId['src-ka-rdpr-conflict'], REF_DATE).status).toBe('conflicting');
    expect(evaluateSourceFreshness(byId['src-rj-portal-unavail'], REF_DATE).status).toBe('unavailable');
  });

  it('filters official sources by tier, quality, scheme, and text query', () => {
    const stale = filterOfficialSources({ quality: 'stale', referenceDate: REF_DATE });
    expect(stale.some((s) => s.id === 'src-up-sau-stale')).toBe(true);

    const kerala = filterOfficialSources({ tier: 'state', query: 'kerala', referenceDate: REF_DATE });
    expect(kerala).toHaveLength(1);
    expect(kerala[0].id).toBe('src-kl-mgnsask');

    const none = filterOfficialSources({ query: 'nonexistent-portal-xyz', referenceDate: REF_DATE });
    expect(none).toEqual([]);
  });
});

describe('jurisdiction routing planner (#6952)', () => {
  it('routes rural Gram Panchayat vs urban municipal corporation accurately', () => {
    const ruralPlan = buildRoutingPlan({
      stateCode: 'TN',
      localBodyType: 'gram_panchayat',
      schemeId: 'mgnrega_works',
      categoryId: 'quality_or_incomplete_work',
      referenceDate: REF_DATE,
    });
    expect(ruralPlan.primaryAuthority).toContain('Gram Panchayat Secretary');
    expect(ruralPlan.sauAuthority).toContain('SASTA');
    expect(ruralPlan.checklist.some((d) => d.id === 'doc-work-order-mb' && d.recommended)).toBe(true);

    const urbanPlan = buildRoutingPlan({
      stateCode: 'MH',
      localBodyType: 'municipal_corporation',
      schemeId: 'urban_municipal_works',
      categoryId: 'records_missing_or_denied',
      referenceDate: REF_DATE,
    });
    expect(urbanPlan.primaryAuthority).toContain('Municipal Commissioner');
    expect(urbanPlan.checklist.some((d) => d.id === 'doc-rti-request' && d.recommended)).toBe(true);
  });

  it('surfaces caution sources for stale, incomplete, conflicting, and unavailable states', () => {
    for (const code of ['UP', 'OD', 'KA', 'RJ']) {
      const plan = buildRoutingPlan({ stateCode: code, referenceDate: REF_DATE });
      expect(plan.cautionSources.length, `state ${code}`).toBeGreaterThan(0);
    }
  });
});

describe('register entries, summaries, correction drafts & exports (#6952)', () => {
  it('validates inputs and auto-redacts PII on entry creation', () => {
    const bad = createSanitizedRegisterEntry({
      maskedFindingRef: '9876543210',
      stateCode: 'TN',
      schemeId: 'mgnrega_works',
      categoryId: 'quality_or_incomplete_work',
      observedDate: '2026-12-01',
      targetDueDate: '2026-11-01',
      shortTitle: 'Bad',
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.length).toBeGreaterThanOrEqual(2);

    const good = createSanitizedRegisterEntry({
      maskedFindingRef: 'sa-tn-2026-099',
      stateCode: 'TN',
      localBodyType: 'gram_panchayat',
      districtLabel: 'Block X',
      schemeId: 'mgnrega_works',
      categoryId: 'wage_or_entitlement_delay',
      severity: 'high',
      statusId: 'atr_overdue',
      stageId: 'stage-4',
      responsibleTier: 'local_body',
      observedDate: '2026-10-01',
      targetDueDate: '2026-11-01',
      shortTitle: 'Delayed wage muster verification',
      correctiveActionNotes: 'Call worker: Arun Das at 9876543210 for muster copy',
    });
    expect(good.ok).toBe(true);
    expect(good.entry.maskedFindingRef).toBe('SA-TN-2026-099');
    expect(good.entry.officiallyConfirmed).toBe(false);
    expect(good.entry.correctiveActionNotes).toContain('[REDACTED-NAME]');
    expect(good.entry.correctiveActionNotes).toContain('[REDACTED-PHONE]');
    expect(good.redactions.length).toBeGreaterThanOrEqual(2);
  });

  it('computes overdue checks, summaries, and provenance filters', () => {
    expect(isEntryOverdue(ILLUSTRATIVE_SAMPLE_ENTRIES[0], REF_DATE)).toBe(true);
    expect(isEntryOverdue(ILLUSTRATIVE_SAMPLE_ENTRIES[2], REF_DATE)).toBe(false);

    const summary = summarizeRegister(ILLUSTRATIVE_SAMPLE_ENTRIES, REF_DATE);
    expect(summary.total).toBe(3);
    expect(summary.illustrativeSamples).toBe(3);
    expect(summary.userEntered).toBe(0);
    expect(summary.closedWithProof).toBe(1);
    expect(summary.overdue).toBeGreaterThanOrEqual(1);

    expect(filterRegisterEntries(ILLUSTRATIVE_SAMPLE_ENTRIES, { provenanceFilter: 'user_only' })).toEqual([]);
    expect(filterRegisterEntries(ILLUSTRATIVE_SAMPLE_ENTRIES, { severityFilter: 'high' })).toHaveLength(1);
  });

  it('builds PII-redacted non-transmitted correction report drafts', () => {
    const rejected = buildCorrectionReportDraft({
      sourceId: 'src-up-sau-stale',
      suggestedUrl: 'https://bit.ly/bad-link',
      description: 'Updated circular available at state desk.',
    });
    expect(rejected.ok).toBe(false);

    const accepted = buildCorrectionReportDraft({
      sourceId: 'src-up-sau-stale',
      issueType: 'outdated_url',
      suggestedUrl: 'https://rural.nic.in/',
      description: 'New link confirmed; contact email admin@example.org removed.',
      referenceDate: REF_DATE,
    });
    expect(accepted.ok).toBe(true);
    expect(accepted.draft.transmitted).toBe(false);
    expect(accepted.draft.issueNumber).toBe(6952);
    expect(accepted.draft.redactedDescription).toContain('[REDACTED-EMAIL]');
    expect(accepted.draft.piiPatternsRedacted).toContain('Email address');
  });

  it('exports sanitized JSON, CWE-1236 safe CSV, and plain-text disclaimers', () => {
    const riskyEntry = {
      ...ILLUSTRATIVE_SAMPLE_ENTRIES[0],
      shortTitle: '=1+1 risky title',
      correctiveActionNotes: 'email test@example.org',
    };
    const json = JSON.parse(exportRegisterAsJson([riskyEntry], REF_DATE));
    expect(json.officiallyConfirmed).toBe(false);
    expect(json.disclaimer).toContain('NOT AN OFFICIAL GOVERNMENT RECORD');
    expect(json.entries[0].correctiveActionNotes).toContain('[REDACTED-EMAIL]');

    const csv = exportRegisterAsCsv([riskyEntry]);
    expect(csv).toContain('"\'=1+1 risky title"');

    const txt = exportRegisterAsText([riskyEntry], REF_DATE);
    expect(txt).toContain('NOT AN OFFICIAL GOVERNMENT RECORD');
    expect(txt).toContain('SAMPLE-SA-TN-014');
  });
});
