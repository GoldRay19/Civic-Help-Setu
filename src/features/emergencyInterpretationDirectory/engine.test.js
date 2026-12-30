import { describe, it, expect } from 'vitest';
import { DESKS, LANGUAGE_CATALOG, OFFICIAL_SOURCES } from './catalog.js';
import {
  buildCorrectionPacket,
  buildDatasetAudit,
  buildPrintableDeskBrief,
  detectConflictingContacts,
  evaluateFreshness,
  filterDesks,
  getDeskFreshness,
  getTextAlternativeSummary,
  normalizeSearchText,
  resolveQueryLanguageCodes,
  sortDesks,
} from './engine.js';

describe('transliteration & language-first search', () => {
  it('strips diacritics and normalizes scripts consistently', () => {
    expect(normalizeSearchText('ōḍiā')).toBe('odia');
    expect(normalizeSearchText('baṅglā')).toBe('bangla');
    expect(normalizeSearchText('Hindī / हिंदी!')).toBe('hindi हिंदी');
  });

  it('resolves native scripts, diacritics, and romanized aliases to canonical codes', () => {
    expect(resolveQueryLanguageCodes('oriya')).toContain('or');
    expect(resolveQueryLanguageCodes('ōḍiā')).toContain('or');
    expect(resolveQueryLanguageCodes('ଓଡ଼ିଆ')).toContain('or');
    expect(resolveQueryLanguageCodes('bangla')).toContain('bn');
    expect(resolveQueryLanguageCodes('বাংলা')).toContain('bn');
    expect(resolveQueryLanguageCodes('tamizh')).toContain('ta');
    expect(resolveQueryLanguageCodes('தமிழ்')).toContain('ta');
    expect(resolveQueryLanguageCodes('മലയാളം')).toContain('ml');
    expect(resolveQueryLanguageCodes('asomiya')).toContain('as');
    expect(resolveQueryLanguageCodes('অসমীয়া')).toContain('as');
    expect(resolveQueryLanguageCodes('हिन्दी')).toContain('hi');
    expect(resolveQueryLanguageCodes('sanketik bhasha')).toContain('ins');
    expect(resolveQueryLanguageCodes('deaf')).toContain('ins');
    expect(resolveQueryLanguageCodes('ISL')).toContain('ins');
  });

  it('filters desks using transliterated and native-script queries', () => {
    const odiaByAlias = filterDesks(DESKS, { query: 'oriya' });
    const odiaByScript = filterDesks(DESKS, { query: 'ଓଡ଼ିଆ' });
    expect(odiaByAlias.some((d) => d.id === 'odisha-seoc-1070-ref')).toBe(true);
    expect(odiaByScript.some((d) => d.id === 'odisha-seoc-1070-ref')).toBe(true);

    const banglaResults = filterDesks(DESKS, { query: 'bangla' });
    expect(banglaResults.some((d) => d.id === 'telemanas-14416')).toBe(true);
    expect(banglaResults.some((d) => d.id === 'assam-stale-demo')).toBe(true);

    const islResults = filterDesks(DESKS, { query: 'sanketik bhasha' });
    expect(islResults.some((d) => d.id === 'islrtc-reference-resource')).toBe(true);
    expect(islResults.some((d) => d.id === 'erss-112-national')).toBe(true);
  });

  it('handles confirmed-only, official-only, and text-alternative filters', () => {
    const confirmed = filterDesks(DESKS, { confirmedOnly: true });
    expect(confirmed.map((d) => d.id)).toEqual(['islrtc-reference-resource']);

    const official = filterDesks(DESKS, { officialOnly: true });
    expect(official.every((d) => d.dataKind === 'official_reference')).toBe(true);

    const textAlt = filterDesks(DESKS, { requireTextAlternative: true });
    expect(textAlt.some((d) => d.id === 'erss-112-national')).toBe(true);
    expect(textAlt.some((d) => d.id === 'sample-incomplete-desk')).toBe(false);
  });
});

describe('conflicting contact details & text alternatives', () => {
  it('flags conflicting contact variants without hiding either source', () => {
    const conflictingDesk = DESKS.find((d) => d.id === 'kerala-seoc-conflicting-demo');
    const result = detectConflictingContacts(conflictingDesk);
    expect(result.hasConflict).toBe(true);
    expect(result.variantCount).toBe(2);
    expect(result.variants[0].contact).toContain('SMS fallback');
    expect(result.variants[1].contact).toContain('voice only');
  });

  it('identifies desks with conflicting contacts even if status is not set to conflicting', () => {
    const implicit = {
      status: 'verified',
      contactVariants: [
        { sourceLabel: 'Notice A', contact: '1077', hours: '24x7' },
        { sourceLabel: 'Notice B', contact: '1070', hours: '09:00-18:00' },
      ],
    };
    expect(detectConflictingContacts(implicit).hasConflict).toBe(true);
  });

  it('warns when a voice desk lacks a direct text alternative', () => {
    const incompleteDesk = DESKS.find((d) => d.id === 'sample-incomplete-desk');
    const summary = getTextAlternativeSummary(incompleteDesk);
    expect(summary.hasVoice).toBe(true);
    expect(summary.hasDirectTextAlternative).toBe(false);
    expect(summary.warning).toContain('112 India App');

    const erss = DESKS.find((d) => d.id === 'erss-112-national');
    expect(getTextAlternativeSummary(erss).hasDirectTextAlternative).toBe(true);
  });
});

describe('freshness, stale-source propagation, audit, sorting & packet', () => {
  it('evaluates fresh, aging, stale, and invalid dates accurately', () => {
    expect(evaluateFreshness('2026-12-30', { referenceDate: '2026-12-30' }).state).toBe('fresh');
    expect(evaluateFreshness('2026-12-10', { referenceDate: '2026-12-30' }).state).toBe('aging');
    expect(evaluateFreshness('2026-08-15', { referenceDate: '2026-12-30' }).state).toBe('stale');
    expect(evaluateFreshness('not-a-date', { referenceDate: '2026-12-30' }).state).toBe('unknown');
  });

  it('propagates linked stale official sources onto desk freshness', () => {
    const staleDesk = DESKS.find((d) => d.id === 'assam-stale-demo');
    const freshness = getDeskFreshness(staleDesk, {
      sources: OFFICIAL_SOURCES,
      referenceDate: '2026-12-30',
    });
    expect(freshness.state).toBe('stale');
    expect(freshness.staleSourceCount).toBe(1);
    expect(freshness.needsAttention).toBe(true);
  });

  it('computes dataset audit counts and deterministic sorting', () => {
    const audit = buildDatasetAudit(DESKS, OFFICIAL_SOURCES, '2026-12-30');
    expect(audit.totalDesks).toBe(DESKS.length);
    expect(audit.conflictingContactCount).toBeGreaterThanOrEqual(1);
    expect(audit.staleSourceCount).toBeGreaterThanOrEqual(1);
    expect(audit.unconfirmedCount).toBeGreaterThanOrEqual(1);
    expect(audit.missingTextAlternativeCount).toBeGreaterThanOrEqual(1);

    const sortedConfirmed = sortDesks(DESKS, 'confirmed_first');
    expect(sortedConfirmed[0].id).toBe('islrtc-reference-resource');

    const sortedFresh = sortDesks(DESKS, 'freshness');
    expect(sortedFresh[sortedFresh.length - 1].id).toBe('assam-stale-demo');
  });

  it('builds a redacted checksummed packet and printable plain-text brief', () => {
    const desk = DESKS.find((d) => d.id === 'kerala-seoc-conflicting-demo');
    const packet = buildCorrectionPacket(
      {
        deskId: desk.id,
        submitterRole: 'citizen_reviewer',
        section: 'contact',
        languageCode: 'ml',
        observedDate: '2026-12-30',
        referenceId: 'SEOC-2026-9981',
        currentIssue: 'Caller 9876543210 emailed help@example.org about OTP 445566',
        proposedCorrection: 'Update notice per official portal without personal numbers',
        evidenceUrl: 'https://sdma.kerala.gov.in/?token=secret',
      },
      desk,
      OFFICIAL_SOURCES,
    );
    expect(packet.submissionState).toBe('NOT_SUBMITTED_LOCAL_ONLY');
    expect(packet.referenceIdMasked).toBe('••••9981');
    expect(packet.currentIssue).not.toContain('9876543210');
    expect(packet.currentIssue).not.toContain('help@example.org');
    expect(packet.currentIssue).not.toContain('445566');
    expect(packet.evidenceUrl).toBe('https://sdma.kerala.gov.in/');
    expect(packet.checksum).toMatch(/^[0-9a-f]{8}$/);

    const brief = buildPrintableDeskBrief(desk, OFFICIAL_SOURCES, '2026-12-30');
    expect(brief).toContain('CONFLICTING CONTACTS');
    expect(brief).toContain('https://sdma.kerala.gov.in/');
    expect(LANGUAGE_CATALOG.length).toBeGreaterThan(10);
  });
});
