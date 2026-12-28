import { describe, expect, it, beforeEach } from 'vitest';
import { ILLUSTRATIVE_SAMPLES, OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCorrectionDraft,
  buildJurisdictionPlan,
  buildQueryDraftText,
  buildSanitizedEntry,
  evaluateSourceFreshness,
  exportEntriesCsv,
  exportEntriesJson,
  filterSources,
  summarizeEntriesByScope,
} from './engine.js';
import {
  clearLocalState,
  loadLocalState,
  resetMemoryFallbackForTests,
  saveLocalState,
} from './storage.js';

const REF_DATE = '2026-12-28';

describe('evaluateSourceFreshness', () => {
  it('distinguishes verified, aging, stale, incomplete, conflicting, and unavailable sources', () => {
    const byId = Object.fromEntries(OFFICIAL_SOURCES.map((s) => [s.id, s]));

    expect(evaluateSourceFreshness(byId['src-cppp'], REF_DATE).status).toBe('verified');
    expect(evaluateSourceFreshness(byId['src-dl-eproc'], REF_DATE).status).toBe('aging');
    expect(evaluateSourceFreshness(byId['src-up-etender'], REF_DATE).status).toBe('stale');
    expect(evaluateSourceFreshness(byId['src-od-tenders'], REF_DATE).status).toBe('incomplete');
    expect(evaluateSourceFreshness(byId['src-ka-kppp'], REF_DATE).status).toBe('conflicting');
    expect(evaluateSourceFreshness(byId['src-rj-eproc'], REF_DATE).status).toBe('unavailable');
  });
});

describe('buildJurisdictionPlan', () => {
  it('routes central tier to CPPP, RTI Online, CPGRAMS, CVC, and CAG', () => {
    const plan = buildJurisdictionPlan(
      { tier: 'central', stateCode: 'central', category: 'works', queryGoal: 'verify_award_details' },
      REF_DATE,
    );
    const ids = plan.recommendedSources.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(['src-cppp', 'src-cppp-eproc', 'src-rti-online', 'src-cpgrams']));
    expect(plan.primaryAuthority).toContain('Union Ministry');
  });

  it('routes Cantonment Boards under MoD/DGDE/eChhawani rather than state municipal departments', () => {
    const plan = buildJurisdictionPlan(
      { tier: 'local_body', stateCode: 'mh', localBodyType: 'cantonment_board', category: 'goods' },
      REF_DATE,
    );
    const ids = plan.recommendedSources.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(['src-dgde', 'src-echhawani', 'src-cppp', 'src-gem']));
    expect(plan.primaryAuthority).toContain('Ministry of Defence');
  });

  it('routes Gram Panchayat works to eGramSwaraj', () => {
    const plan = buildJurisdictionPlan(
      { tier: 'local_body', stateCode: 'rj', localBodyType: 'gram_panchayat', category: 'works' },
      REF_DATE,
    );
    const ids = plan.recommendedSources.map((s) => s.id);
    expect(ids).toContain('src-egramswaraj');
    expect(plan.warnings.some((w) => w.includes('caution flags'))).toBe(true);
  });

  it('flags Karnataka migration conflict and emergency single-source caution', () => {
    const plan = buildJurisdictionPlan(
      {
        tier: 'state',
        stateCode: 'ka',
        category: 'emergency_single_source',
        queryGoal: 'flag_conflict_or_single_bid',
        dataCondition: 'conflicting_portals',
      },
      REF_DATE,
    );
    expect(plan.warnings.some((w) => w.includes('Karnataka migrated records'))).toBe(true);
    expect(plan.warnings.some((w) => w.includes('Emergency/single-source'))).toBe(true);
    expect(plan.dataConditionGuidance.heading).toContain('Conflicting');
  });
});

describe('filtering, entries, correction drafts, and exports', () => {
  beforeEach(() => {
    resetMemoryFallbackForTests();
    clearLocalState();
  });

  it('filters sources accurately by condition and search keyword', () => {
    const conflicting = filterSources(OFFICIAL_SOURCES, { condition: 'conflicting' }, REF_DATE);
    expect(conflicting.some((s) => s.id === 'src-ka-kppp')).toBe(true);

    const gemOnly = filterSources(OFFICIAL_SOURCES, { query: 'marketplace' }, REF_DATE);
    expect(gemOnly.some((s) => s.id === 'src-gem')).toBe(true);

    const empty = filterSources(OFFICIAL_SOURCES, { query: 'zzzz-no-such-portal' }, REF_DATE);
    expect(empty).toHaveLength(0);
  });

  it('redacts sensitive details when building local entries and separates provenance', () => {
    const bad = buildSanitizedEntry({ maskedAwardRef: '9876543210', summary: 'Valid note text here.' });
    expect(bad.ok).toBe(false);

    const good = buildSanitizedEntry({
      maskedAwardRef: 'AOC-WARD04-XXXX',
      tier: 'local_body',
      stateCode: 'mh',
      category: 'works',
      queryGoal: 'compare_award_vs_estimate',
      dataCondition: 'incomplete_missing_fields',
      summary: 'BOQ missing. officer: Amit Shah, phone 9876543210, email test@example.com',
    });
    expect(good.ok).toBe(true);
    expect(good.entry.officiallyConfirmed).toBe(false);
    expect(good.entry.provenance).toBe('user_entered');
    expect(good.entry.redactionApplied).toBe(true);
    expect(good.entry.summary).not.toContain('9876543210');
    expect(good.entry.summary).not.toContain('test@example.com');

    const metrics = summarizeEntriesByScope([good.entry, ...ILLUSTRATIVE_SAMPLES]);
    expect(metrics.userEnteredCount).toBe(1);
    expect(metrics.illustrativeSampleCount).toBe(ILLUSTRATIVE_SAMPLES.length);
    expect(metrics.officiallyConfirmedCount).toBe(0);
  });

  it('creates non-transmitted redacted correction drafts and rejects non-official URLs', () => {
    const badUrl = buildCorrectionDraft({
      sourceId: 'src-cppp',
      issueType: 'outdated_url',
      replacementUrl: 'https://evil.example/fake',
      description: 'Portal link appears to have changed to a new official page.',
    });
    expect(badUrl.ok).toBe(false);

    const goodDraft = buildCorrectionDraft({
      sourceId: 'src-up-etender',
      issueType: 'rule_update',
      replacementUrl: 'https://etender.up.nic.in/nicgep/app',
      description: 'Updated circular verified; contact email desk@example.com removed.',
    });
    expect(goodDraft.ok).toBe(true);
    expect(goodDraft.draft.transmitted).toBe(false);
    expect(goodDraft.draft.issueRef).toBe('#6950');
    expect(goodDraft.draft.description).not.toContain('desk@example.com');
  });

  it('exports neutralized CSV, JSON, and non-transmitted query draft text', () => {
    const entry = {
      ...ILLUSTRATIVE_SAMPLES[0],
      summary: '=cmd|"/C calc"!A0',
    };
    const csv = exportEntriesCsv([entry]);
    expect(csv).toContain(`"'=cmd|""/C calc""!A0"`);
    const json = JSON.parse(exportEntriesJson([entry], []));
    expect(json.summary.officiallyConfirmedCount).toBe(0);

    const draftText = buildQueryDraftText(entry);
    expect(draftText).toContain('NOT TRANSMITTED');
    expect(draftText).toContain('112'.slice(0, 0) + 'PRIVACY & SAFETY REMINDER');
  });

  it('persists safely with memory fallback when window.localStorage is absent', () => {
    const loaded = loadLocalState();
    expect(loaded.usingMemoryFallback).toBe(true);
    const saved = saveLocalState({
      entries: [ILLUSTRATIVE_SAMPLES[0]],
      correctionDrafts: [],
      checklistState: { 'doc-tender-id': true },
    });
    expect(saved.saved).toBe(true);
    expect(loadLocalState().state.entries).toHaveLength(1);
    expect(loadLocalState().state.checklistState['doc-tender-id']).toBe(true);
  });
});
