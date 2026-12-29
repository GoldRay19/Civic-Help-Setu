// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { ILLUSTRATIVE_SAMPLE_ENTRIES, OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCorrectionDraft,
  buildRoutingPlan,
  evaluateSourceFreshness,
  exportEntriesAsCsv,
  exportEntriesAsJson,
  exportEntriesAsText,
  filterSources,
  summarizeEntries,
  validateAndBuildEntry,
} from './engine.js';
import {
  STORAGE_KEY,
  clearExplorerState,
  loadExplorerState,
  resetMemoryFallbackForTests,
  saveExplorerState,
} from './storage.js';

describe('freshness evaluation & jurisdiction routing (#6951)', () => {
  const ref = '2026-12-28';

  it('classifies verified, aging, stale, incomplete, conflicting, and unavailable sources accurately', () => {
    const byId = Object.fromEntries(OFFICIAL_SOURCES.map((s) => [s.id, s]));
    expect(evaluateSourceFreshness(byId['src-central-mohua'], ref).flag).toBe('verified');
    expect(evaluateSourceFreshness(byId['src-dl-mcd'], ref).flag).toBe('aging');
    expect(evaluateSourceFreshness(byId['src-up-udd'], ref).flag).toBe('stale');
    expect(evaluateSourceFreshness(byId['src-od-hudd'], ref).flag).toBe('incomplete');
    expect(evaluateSourceFreshness(byId['src-ka-eproc'], ref).flag).toBe('conflicting');
    expect(evaluateSourceFreshness(byId['src-rj-lsg'], ref).flag).toBe('unavailable');
  });

  it('routes Cantonment Boards to MoD/DGDE and peri-urban areas to eGramSwaraj', () => {
    const canttPlan = buildRoutingPlan({
      stateCode: 'MH',
      localBodyType: 'cantonment_board',
      budgetHeadId: 'capex_capital',
      categoryId: 'roads_footpaths',
      referenceDate: ref,
    });
    expect(canttPlan.authorityChain.map((t) => t.tier)).toEqual([
      'central',
      'state',
      'district',
      'local_body',
    ]);
    expect(canttPlan.sources.some((s) => s.id === 'src-central-cantt')).toBe(true);
    expect(canttPlan.cautions.some((c) => /Cantonment Boards/i.test(c))).toBe(true);

    const ruralPlan = buildRoutingPlan({
      stateCode: 'KL',
      localBodyType: 'district_panchayat_interface',
      budgetHeadId: 'fc_tied_grant',
      categoryId: 'water_sewerage',
      referenceDate: ref,
    });
    expect(ruralPlan.sources.some((s) => s.id === 'src-central-egramswaraj')).toBe(true);
    expect(ruralPlan.cautions.some((c) => /Panchayati Raj/i.test(c))).toBe(true);
  });

  it('surfaces transparent caution notices for stale/conflicting/incomplete/unavailable states', () => {
    for (const code of ['UP', 'KA', 'OD', 'RJ']) {
      const plan = buildRoutingPlan({ stateCode: code, referenceDate: ref });
      expect(plan.cautionSources.length).toBeGreaterThan(0);
      expect(plan.cautions.some((c) => /Transparent data notice/i.test(c))).toBe(true);
    }
  });

  it('filters sources by tier, state, freshness flag, and query', () => {
    expect(filterSources({ flag: 'stale', referenceDate: ref }).map((s) => s.id)).toContain('src-up-udd');
    expect(filterSources({ flag: 'incomplete', referenceDate: ref }).map((s) => s.id)).toContain('src-od-hudd');
    expect(filterSources({ query: 'nomatch-xyz-999', referenceDate: ref })).toEqual([]);
  });
});

describe('local register, scope separation, exports & storage (#6951)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryFallbackForTests();
  });

  it('validates user notes, redacts PII, warns on spend > sanctioned, and keeps officiallyConfirmed false', () => {
    const built = validateAndBuildEntry({
      maskedRef: 'w09-rd-**12',
      stateCode: 'MH',
      localBodyType: 'municipal_corporation',
      budgetHeadId: 'capex_capital',
      categoryId: 'roads_footpaths',
      financialYear: 'FY 2026-27',
      status: 'in_execution',
      sanctionedAmountInr: '100000',
      reportedSpendInr: '125000',
      notes: 'Observed gap; call 9876543210 for details.',
    });
    expect(built.ok).toBe(true);
    expect(built.entry.maskedRef).toBe('W09-RD-**12');
    expect(built.entry.provenance).toBe('user_entered');
    expect(built.entry.officiallyConfirmed).toBe(false);
    expect(built.entry.notes).not.toContain('9876543210');
    expect(built.warnings.length).toBe(2);
  });

  it('keeps non-comparable budget scopes separated in summary', () => {
    const summary = summarizeEntries(ILLUSTRATIVE_SAMPLE_ENTRIES);
    expect(summary.mixedScopes).toBe(true);
    expect(summary.scopeBuckets.length).toBe(3);
    expect(summary.sampleCount).toBe(3);
    expect(summary.userEnteredCount).toBe(0);
  });

  it('builds a non-transmitted redacted correction draft and rejects unallowlisted URLs', () => {
    const bad = buildCorrectionDraft({
      sourceId: 'src-up-udd',
      issueType: 'outdated_url',
      replacementUrl: 'https://evil.example.com/portal',
      description: 'Portal moved to a new location.',
    });
    expect(bad.ok).toBe(false);

    const good = buildCorrectionDraft({
      sourceId: 'src-up-udd',
      issueType: 'outdated_url',
      replacementUrl: 'https://urbandevelopment.up.gov.in/',
      description: 'Updated circular posted; contact 9876543210 for verification.',
      referenceDate: '2026-12-28',
    });
    expect(good.ok).toBe(true);
    expect(good.draft.transmitted).toBe(false);
    expect(good.draft.description).not.toContain('9876543210');
  });

  it('exports safe JSON, CWE-1236 neutralized CSV, and plain text', () => {
    const tricky = [
      {
        ...ILLUSTRATIVE_SAMPLE_ENTRIES[0],
        notes: '=HYPERLINK("http://evil.example")',
      },
    ];
    expect(exportEntriesAsCsv(tricky)).toContain('"\'=HYPERLINK');
    expect(exportEntriesAsJson(tricky)).toContain('#6951');
    expect(exportEntriesAsText(tricky)).toContain('NOT officially confirmed');
  });

  it('recovers gracefully from corrupt localStorage payloads', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt json');
    const recovered = loadExplorerState();
    expect(recovered.entries).toEqual([]);
    expect(recovered.checkedDocs).toEqual({});

    const saved = saveExplorerState({
      checkedDocs: { 'doc-budget-head': true },
      entries: [{ id: 'x1', maskedRef: 'W01-RD-**01', officiallyConfirmed: true }],
      showSamples: false,
    });
    expect(saved.ok).toBe(true);
    const reloaded = loadExplorerState();
    expect(reloaded.checkedDocs['doc-budget-head']).toBe(true);
    // Even if tampered in storage, entries are never treated as officially confirmed.
    expect(reloaded.entries[0].officiallyConfirmed).toBe(false);

    clearExplorerState();
    expect(loadExplorerState().entries).toEqual([]);
  });
});
