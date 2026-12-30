import { describe, it, expect } from 'vitest';
import {
  HELP_DESKS,
  LANGUAGE_REGISTRY,
  OFFICIAL_SOURCES,
} from './catalog.js';
import {
  buildCorrectionPacket,
  buildDatasetAudit,
  buildDirectorySummary,
  buildPrintableDeskBrief,
  evaluateFreshness,
  filterHelpDesks,
  foldTransliteration,
  getHelpDeskFreshness,
  hasTextAlternative,
  matchLanguageCodes,
  normalizeSearchText,
  resolveAuthority,
  sortHelpDesks,
} from './engine.js';

describe('engine — dataset integrity', () => {
  it('passes full dataset audit across official sources, languages, conflicts, and help desks', () => {
    const audit = buildDatasetAudit(HELP_DESKS, OFFICIAL_SOURCES, LANGUAGE_REGISTRY);
    expect(audit.sourceErrors).toEqual([]);
    expect(audit.deskErrors).toEqual([]);
    expect(audit.valid).toBe(true);
  });
});

describe('engine — transliteration and language-first search', () => {
  it('normalizes case, punctuation, and Latin diacritics without breaking Indic scripts', () => {
    expect(normalizeSearchText('Malayāḷam (ML)')).toBe('malayalam ml');
    expect(normalizeSearchText('हिन्दी')).toBe('हिन्दी');
    expect(foldTransliteration('Oriya')).toBe('odia');
    expect(foldTransliteration('Bangla')).toBe('bengali');
    expect(foldTransliteration('Tamizh')).toBe('tamil');
    expect(foldTransliteration('Oxomiya')).toBe('assamese');
    expect(foldTransliteration('Sanketik Bhasha')).toBe('isl');
  });

  it('matches Roman transliterations, aliases, ISO codes, and native scripts', () => {
    expect(matchLanguageCodes('oriya')).toContain('or');
    expect(matchLanguageCodes('bangla')).toContain('bn');
    expect(matchLanguageCodes('tamizh')).toContain('ta');
    expect(matchLanguageCodes('asomiya')).toContain('as');
    expect(matchLanguageCodes('oxomiya')).toContain('as');
    expect(matchLanguageCodes('hindustani')).toContain('hi');
    expect(matchLanguageCodes('telgu')).toContain('te');
    expect(matchLanguageCodes('kanada')).toContain('kn');
    expect(matchLanguageCodes('marati')).toContain('mr');
    expect(matchLanguageCodes('sanketik bhasha')).toContain('ins');
    expect(matchLanguageCodes('हिन्दी')).toContain('hi');
    expect(matchLanguageCodes('বাংলা')).toContain('bn');
    expect(matchLanguageCodes('ଓଡ଼ିଆ')).toContain('or');
    expect(matchLanguageCodes('മലയാളം')).toContain('ml');
    expect(matchLanguageCodes('অসমীয়া')).toContain('as');
    expect(matchLanguageCodes('தமிழ்')).toContain('ta');
    expect(matchLanguageCodes('zzzz-no-such-language')).toEqual([]);
  });

  it('distinguishes confirmed supported languages from unconfirmed matches when filtering', () => {
    const withUnconfirmed = filterHelpDesks(HELP_DESKS, {
      languageCode: 'ta',
      includeUnconfirmedMatches: true,
    });
    const confirmedOnly = filterHelpDesks(HELP_DESKS, {
      languageCode: 'ta',
      includeUnconfirmedMatches: false,
    });

    expect(withUnconfirmed.some((d) => d.id === 'ksdma-wayanad-deoc-demo')).toBe(true);
    expect(confirmedOnly.some((d) => d.id === 'ksdma-wayanad-deoc-demo')).toBe(false);
    expect(confirmedOnly.some((d) => d.id === 'sachet-cap-text-alerts')).toBe(true);
  });

  it('matches desks by transliterated free-text search query', () => {
    const oriyaHits = filterHelpDesks(HELP_DESKS, {
      query: 'oriya',
      includeUnconfirmedMatches: false,
    });
    expect(oriyaHits.some((d) => d.id === 'osdma-state-control-demo')).toBe(true);

    const banglaHits = filterHelpDesks(HELP_DESKS, {
      query: 'bangla',
      includeUnconfirmedMatches: false,
    });
    expect(banglaHits.some((d) => d.id === 'asdma-kamrup-helpdesk-demo')).toBe(true);
  });
});

describe('engine — text alternatives, conflicting details, freshness, and routing', () => {
  it('filters voice/all desks by presence of verified text alternatives', () => {
    const withAlt = filterHelpDesks(HELP_DESKS, { requireTextAlternative: true });
    expect(withAlt.every((d) => hasTextAlternative(d))).toBe(true);
    expect(withAlt.some((d) => d.id === 'balasore-deoc-unavailable-demo')).toBe(false);
  });

  it('filters, sorts, summarizes, and prints conflicting contact details accurately', () => {
    const conflicting = filterHelpDesks(HELP_DESKS, { onlyConflicts: true });
    expect(conflicting).toHaveLength(1);
    expect(conflicting[0].id).toBe('osdma-state-control-demo');
    expect(conflicting[0].conflicts.length).toBeGreaterThanOrEqual(2);

    const sorted = sortHelpDesks(HELP_DESKS, 'conflicts_first');
    expect(sorted[0].id).toBe('osdma-state-control-demo');

    const summary = buildDirectorySummary(HELP_DESKS);
    expect(summary.conflictRecordCount).toBe(1);
    expect(summary.totalConflicts).toBe(2);
    expect(summary.unconfirmedInterpCount).toBeGreaterThanOrEqual(2);
    expect(summary.unavailableCount).toBe(1);

    const brief = buildPrintableDeskBrief(conflicting[0], OFFICIAL_SOURCES);
    expect(brief).toContain('CONFLICT [Operating hours & language desk shift]');
    expect(brief).toContain('https://www.osdma.org/emergency-contacts/');
    expect(brief).toContain('does not dispatch emergency help');
  });

  it('propagates stale linked official sources and handles missing dates', () => {
    const staleDesk = HELP_DESKS.find((d) => d.id === 'asdma-kamrup-helpdesk-demo');
    const staleFreshness = getHelpDeskFreshness(staleDesk, {
      sources: OFFICIAL_SOURCES,
      referenceDate: '2026-12-30',
    });
    expect(staleFreshness.state).toBe('stale');
    expect(staleFreshness.hasStaleLinkedSource).toBe(true);
    expect(staleFreshness.staleSources[0].id).toBe('archived-interpretation-circular');

    const undatedDesk = HELP_DESKS.find((d) => d.id === 'balasore-deoc-unavailable-demo');
    const undated = getHelpDeskFreshness(undatedDesk, {
      sources: OFFICIAL_SOURCES,
      referenceDate: '2026-12-30',
    });
    expect(undated.effectiveState).toBe('unknown');

    expect(evaluateFreshness('2026-12-30', { referenceDate: '2026-12-30' }).label).toBe(
      'Verified today',
    );
  });

  it('resolves authority portals and produces deterministic redacted correction packets', () => {
    const auth = resolveAuthority({ stateId: 'odisha', sources: OFFICIAL_SOURCES });
    expect(auth.primaryPortal?.url).toBe('https://www.osdma.org/emergency-contacts/');
    expect(auth.grievancePortal?.url).toBe('https://pgportal.gov.in/');

    const desk = HELP_DESKS[0];
    const draft = {
      deskId: desk.id,
      submitterRole: 'citizen',
      section: 'conflicting_contact',
      observedDate: '2026-12-30',
      referenceId: 'DEOC-2026-9911',
      currentIssue: 'Conflicting landline 0674-2534177 and mobile 9876543210 listed.',
      proposedCorrection: 'Verify updated channel at https://112.gov.in/?utm_source=test#top',
      evidenceUrl: 'https://112.gov.in/?utm_source=test#top',
    };
    const p1 = buildCorrectionPacket(draft, desk);
    const p2 = buildCorrectionPacket(draft, desk);
    expect(p1.checksum).toBe(p2.checksum);
    expect(p1.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(p1.referenceIdMasked).toBe('••••9911');
    expect(p1.currentIssue).not.toContain('9876543210');
    expect(p1.currentIssue).not.toContain('0674-2534177');
    expect(p1.evidenceUrl).toBe('https://112.gov.in/');
  });
});
