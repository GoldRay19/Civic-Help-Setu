import { describe, expect, it } from 'vitest';
import {
  buildCitationMarkdown,
  buildCsvExport,
  buildExplorerState,
  buildTimelineEvents,
  filterExplorerItems,
  formatInr,
  formatShortDate,
} from './explorerEngine.js';
import {
  CATALOG_REFERENCE_DATE,
  INITIAL_PUBLIC_SUBMISSIONS,
  OFFICIAL_CATALOG_RECORDS,
} from './catalog.js';

describe('library acquisition explorer engine', () => {
  const state = buildExplorerState(OFFICIAL_CATALOG_RECORDS, {
    referenceDate: CATALOG_REFERENCE_DATE,
    submissions: INITIAL_PUBLIC_SUBMISSIONS,
  });

  it('computes health breakdown including healthy, warning, stale, conflicting, and unavailable', () => {
    expect(state.healthCounts.healthy).toBeGreaterThan(0);
    expect(state.healthCounts.review_warning).toBeGreaterThan(0);
    expect(state.healthCounts.stale).toBeGreaterThan(0);
    expect(state.healthCounts.conflicting).toBeGreaterThan(0);
    expect(state.healthCounts.unavailable).toBeGreaterThan(0);
    expect(state.derivedNotices.every((n) => n.dataLayer === 'derived')).toBe(true);
  });

  it('filters across data layers, districts, health states, and search text', () => {
    const onlyOfficial = filterExplorerItems(state, { dataLayer: 'official' });
    expect(onlyOfficial.every((i) => i.dataLayer === 'official')).toBe(true);

    const onlySubmissions = filterExplorerItems(state, { dataLayer: 'public_submission' });
    expect(onlySubmissions.length).toBe(INITIAL_PUBLIC_SUBMISSIONS.length);

    const brailleMatches = filterExplorerItems(state, { query: 'braille' });
    expect(brailleMatches.length).toBeGreaterThan(0);

    const staleOnly = filterExplorerItems(state, { healthStatus: 'stale' });
    expect(staleOnly.length).toBeGreaterThan(0);
    expect(staleOnly.every((i) => i.healthStatus === 'stale')).toBe(true);

    const chennaiConflicts = filterExplorerItems(state, {
      locationId: 'loc-chennai-anna',
      healthStatus: 'conflicting',
    });
    expect(chennaiConflicts.length).toBeGreaterThan(0);
  });

  it('builds reverse-chronological timeline events', () => {
    const events = buildTimelineEvents(state);
    expect(events.length).toBeGreaterThan(0);
    for (let i = 1; i < events.length; i += 1) {
      expect(Date.parse(events[i - 1].date)).toBeGreaterThanOrEqual(Date.parse(events[i].date));
    }
  });

  it('formats INR amounts and ISO dates gracefully', () => {
    expect(formatInr(14500000)).toBe('₹1,45,00,000');
    expect(formatInr('bad')).toBe('Unavailable');
    expect(formatShortDate('2026-12-25T10:00:00Z')).toBe('2026-12-25');
    expect(formatShortDate('')).toBe('Unavailable');
  });

  it('exports formula-safe CSV and official-only Markdown citations', () => {
    const items = filterExplorerItems(state, { dataLayer: 'all' });
    const csv = buildCsvExport([
      {
        ...items[0],
        title: '=HYPERLINK("https://evil.example")',
      },
    ]);
    expect(csv).toContain("'=HYPERLINK");

    const md = buildCitationMarkdown(items);
    expect(md).toContain('# Public District Library Disclosure References');
    expect(md).not.toContain('corr-seed-1');
    expect(md).toContain('https://dpl.gov.in');
  });
});
