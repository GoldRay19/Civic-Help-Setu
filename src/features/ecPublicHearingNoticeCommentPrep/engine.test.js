import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_CHECKLIST,
  ILLUSTRATIVE_EDGE_CASES,
  OFFICIAL_SOURCES,
  REFERENCE_DATE,
} from './catalog.js';
import {
  buildChecklistCsv,
  buildFormattedCommentDraft,
  buildPrintableSummary,
  daysBetweenUtc,
  evaluateFreshness,
  evaluateNoticeReadiness,
  filterOfficialSources,
  getCatalogHealth,
  getChecklistForTrack,
  resolveAuthorityRoute,
} from './engine.js';

describe('ecPublicHearingNoticeCommentPrep engine', () => {
  it('computes UTC day differences and rejects invalid dates', () => {
    expect(daysBetweenUtc('2026-12-18', '2026-12-28')).toBe(10);
    expect(daysBetweenUtc('2026-12-28', '2026-12-18')).toBe(-10);
    expect(daysBetweenUtc('2026-02-30', '2026-12-28')).toBeNull();
    expect(daysBetweenUtc('', '2026-12-28')).toBeNull();
  });

  it('classifies freshness tiers accurately using UTC math', () => {
    expect(evaluateFreshness('2026-12-20', REFERENCE_DATE).status).toBe('fresh');
    expect(evaluateFreshness('2026-09-29', REFERENCE_DATE).status).toBe('fresh'); // exactly 90 days
    expect(evaluateFreshness('2026-09-28', REFERENCE_DATE).status).toBe('aging'); // 91 days
    expect(evaluateFreshness('2026-07-01', REFERENCE_DATE).status).toBe('aging'); // exactly 180 days
    expect(evaluateFreshness('2026-06-30', REFERENCE_DATE).status).toBe('stale'); // 181 days
    expect(evaluateFreshness(null, REFERENCE_DATE).status).toBe('unknown');
    expect(evaluateFreshness('2027-01-10', REFERENCE_DATE).status).toBe('unknown'); // future date
  });

  it('summarizes catalog health using official sources only', () => {
    const health = getCatalogHealth(OFFICIAL_SOURCES, REFERENCE_DATE);
    expect(health.total).toBe(OFFICIAL_SOURCES.length);
    expect(health.fresh + health.aging + health.stale + health.unknown).toBe(OFFICIAL_SOURCES.length);
    expect(health.unknown).toBeGreaterThanOrEqual(2);
    expect(health.stale).toBeGreaterThanOrEqual(2);
    expect(health.aging).toBeGreaterThanOrEqual(2);
  });

  it('resolves 4-tier authority routing for Category A, B1, B2, and PESA contexts', () => {
    const catA = resolveAuthorityRoute({
      stateId: 'maharashtra',
      localBodyType: 'scheduled_pesa',
      projectCategory: 'cat_a',
    });
    expect(catA.tiers).toHaveLength(4);
    expect(catA.tiers[0].authority).toContain('EAC');
    expect(catA.tiers[1].source?.sourceUrl).toBe('https://mpcb.gov.in/');
    expect(catA.tiers[3].source?.sourceUrl).toBe('https://tribal.gov.in/');
    expect(catA.decisionNotes.some((n) => n.includes('PESA'))).toBe(true);

    const catB2 = resolveAuthorityRoute({
      stateId: 'delhi',
      localBodyType: 'urban_local_body',
      projectCategory: 'cat_b2',
    });
    expect(catB2.tiers[1].source?.sourceUrl).toBe('https://dpcc.delhi.gov.in/');
    expect(catB2.decisionNotes.some((n) => n.includes('Category B2'))).toBe(true);
  });

  it('handles unlisted states/UTs safely without fabricating local PCB URLs', () => {
    const unlisted = resolveAuthorityRoute({
      stateId: 'nonexistent-state',
      localBodyType: 'gram_panchayat',
      projectCategory: 'unknown',
    });
    expect(unlisted.isUnlistedState).toBe(true);
    expect(unlisted.tiers[1].source).toBeNull();
    expect(unlisted.tiers[1].missingLinkNote).toContain('Unlisted State/UT');
    expect(unlisted.rtiSource?.sourceUrl).toBe('https://rtionline.gov.in/');
  });

  it('evaluates notice completeness and 30-day span neutrally across edge cases', () => {
    const emptyCheck = evaluateNoticeReadiness({});
    expect(emptyCheck.windowDays).toBeNull();
    expect(emptyCheck.flags.some((f) => f.text.includes('unknown'))).toBe(true);

    const shortSpan = evaluateNoticeReadiness({
      noticeDate: '2026-12-01',
      hearingDate: '2026-12-15',
      hasCorrigendum: 'yes',
      hasLocalSummary: 'no',
      hasVenueAndChannel: 'no',
      hasDraftEiaAccess: 'no',
    });
    expect(shortSpan.windowDays).toBe(14);
    expect(shortSpan.flags.some((f) => f.text.includes('30-day'))).toBe(true);
    expect(shortSpan.flags.some((f) => f.text.includes('corrigendum'))).toBe(true);
    expect(shortSpan.flags.some((f) => f.text.includes('Executive Summary'))).toBe(true);

    const inverted = evaluateNoticeReadiness({
      noticeDate: '2026-12-20',
      hearingDate: '2026-12-10',
    });
    expect(inverted.windowDays).toBe(-10);
    expect(inverted.flags[0].tone).toBe('danger');

    const okSpan = evaluateNoticeReadiness({
      noticeDate: '2026-11-01',
      hearingDate: '2026-12-10',
      hasCorrigendum: 'no',
      hasLocalSummary: 'yes',
      hasVenueAndChannel: 'yes',
      hasDraftEiaAccess: 'yes',
    });
    expect(okSpan.windowDays).toBe(39);
    expect(okSpan.flags[0].tone).toBe('success');
  });

  it('filters official sources by tier, freshness, and query', () => {
    const stateStale = filterOfficialSources(OFFICIAL_SOURCES, {
      tier: 'state',
      freshness: 'stale',
    }, REFERENCE_DATE);
    expect(stateStale.every((s) => s.tier === 'state')).toBe(true);
    expect(stateStale.some((s) => s.id === 'src-tnpcb-tn')).toBe(true);

    const none = filterOfficialSources(OFFICIAL_SOURCES, { query: 'zz-no-match-term' }, REFERENCE_DATE);
    expect(none).toHaveLength(0);
  });

  it('keeps checklist filtering, CSV formula protection, comment drafts, and print summary safe', () => {
    expect(getChecklistForTrack('all')).toHaveLength(DOCUMENT_CHECKLIST.length);
    expect(getChecklistForTrack('minutes_followup').length).toBeGreaterThan(0);

    const csv = buildChecklistCsv(
      [{ id: '=cmd', label: '+SUM(1,2)', why: '@formula' }],
      ['=cmd']
    );
    expect(csv).toContain(`"'=cmd"`);
    expect(csv).toContain(`"'+SUM(1,2)"`);
    expect(csv).toContain(`"'@formula"`);

    const draft = buildFormattedCommentDraft({
      stateId: 'karnataka',
      topic: 'water',
      submissionMode: 'collective',
      documentRef: 'Draft EIA Report',
      pageOrSection: 'Ch. 3 p. 45',
      proposalRef: 'IA/KA/MIN/987654/2026',
      concern: 'Reach me at resident@example.com or 9876543210 regarding Survey No. 45/2.',
      question: 'Will baseline water sampling cover post-monsoon wells?',
    });
    expect(draft).toContain('KSPCB');
    expect(draft).toContain('••••2026');
    expect(draft).not.toContain('resident@example.com');
    expect(draft).not.toContain('9876543210');
    expect(draft).not.toContain('Survey No. 45/2');

    const route = resolveAuthorityRoute({ stateId: 'maharashtra' });
    const summary = buildPrintableSummary({ route, checkedDocIds: ['doc-notice-copies'], commentDrafts: [] });
    expect(summary).toContain('Information and navigation aid only');
    expect(summary).toContain('https://mpcb.gov.in/');
    expect(ILLUSTRATIVE_EDGE_CASES).toHaveLength(5);
  });
});
