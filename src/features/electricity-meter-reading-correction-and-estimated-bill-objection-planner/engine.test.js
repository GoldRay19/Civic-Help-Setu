import { describe, expect, it } from 'vitest';
import { FEATURE } from './data.js';
import {
  buildPreparationSummary,
  filterTasks,
  getProgress,
  normalize,
  readDraft,
  sourceFreshness,
  sourcesToCsv,
  summarizeSources,
  validateSource,
} from './engine.js';

describe('electricity meter name transfer and account correction workspace helpers', () => {
  it('normalizes text for case-insensitive search', () => {
    expect(normalize('  OFFICIAL Notice ')).toBe('official notice');
  });

  it('filters checklist items by text and group', () => {
    const tasks = [
      { id: 'a', label: 'Appointment portal', group: 'Before' },
      { id: 'b', label: 'Fee details', group: 'Costs' },
    ];
    expect(filterTasks(tasks, 'portal')).toHaveLength(1);
    expect(filterTasks(tasks, '', 'Costs')[0].id).toBe('b');
  });

  it('calculates total and required progress', () => {
    const tasks = [{ id: 'a', required: true }, { id: 'b', required: false }];
    expect(getProgress(tasks, ['a'])).toMatchObject({
      complete: 1,
      percent: 50,
      requiredComplete: 1,
    });
  });

  it('handles an empty checklist', () => {
    expect(getProgress([], []).percent).toBe(0);
  });

  it('requires authority, jurisdiction, title and HTTPS', () => {
    expect(validateSource({ url: 'http://bad.example' }).valid).toBe(false);
    expect(validateSource({
      authority: 'Department',
      jurisdiction: 'State',
      title: 'Official notice',
      url: 'https://example.gov.in',
    }).valid).toBe(true);
  });

  it('rejects URLs containing embedded credentials', () => {
    const result = validateSource({
      authority: 'Department',
      jurisdiction: 'State',
      title: 'Official notice',
      url: 'https://user:secret@example.gov.in',
    });
    expect(result.valid).toBe(false);
  });

  it('identifies stale, unverified and superseded sources', () => {
    expect(sourceFreshness({ url: 'https://example.gov.in', verifiedAt: '2020-01-01' })).toBe('stale');
    expect(sourceFreshness({ url: 'https://example.gov.in', status: 'superseded' })).toBe('superseded');
    expect(sourceFreshness({ url: 'https://example.gov.in' })).toBe('unverified');
  });

  it('summarizes an empty source register', () => {
    expect(summarizeSources([])).toEqual({
      current: 0,
      stale: 0,
      unverified: 0,
      superseded: 0,
    });
  });

  it('recovers from invalid saved JSON', () => {
    expect(readDraft({ getItem: () => '{bad' }, 'draft')).toEqual({
      checked: [],
      sources: [],
      notes: '',
    });
  });

  it('protects CSV formula prefixes and uses real line breaks', () => {
    const csv = sourcesToCsv([{ authority: '=formula' }, { authority: 'safe' }]);
    expect(csv).toContain("'=formula");
    expect(csv.split('\n')).toHaveLength(3);
  });

  it('exports a clearly non-official preparation summary', () => {
    const summary = buildPreparationSummary(FEATURE, {
      checked: [],
      sources: [],
      notes: '',
    });
    expect(summary).toContain('not an official confirmation');
    expect(summary).toContain(FEATURE.title);
  });

  it('includes a substantive feature checklist', () => {
    expect(FEATURE.tasks.length).toBeGreaterThanOrEqual(18);
  });

  it('includes consumer name transfer and account correction checks', () => {
    const transferTasks = FEATURE.tasks.filter((task) => task.group === 'Consumer name transfer and account correction');
    expect(transferTasks).toHaveLength(4);
    expect(transferTasks.every((task) => task.required)).toBe(true);
    expect(transferTasks.map((task) => task.label).join(' ')).toMatch(/ownership|occupancy|DISCOM|acknowledgement/i);
  });

describe('consumer account correction edge cases', () => {
  it('normalizes full-width and mixed-case search text', () => {
    expect(normalize('  ＯＦＦＩＣＩＡＬ Meter NOTICE ')).toBe('official meter notice');
  });
  it('does not mark unknown checklist IDs as complete', () => {
    expect(getProgress([{ id: 'transfer', required: true }], ['other'])).toMatchObject({ complete: 0, requiredComplete: 0, percent: 0 });
  });
  it('rejects embedded URL credentials and future verification dates', () => {
    const base = { authority: 'Distribution utility', jurisdiction: 'Supply area', title: 'Name transfer schedule' };
    expect(validateSource({ ...base, url: 'https://user:secret@example.gov.in' }).valid).toBe(false);
    expect(validateSource({ ...base, url: 'https://example.gov.in', verifiedAt: '2035-01-01' }).valid).toBe(false);
  });
  it('keeps source freshness deterministic at the exact age boundary', () => {
    const now = Date.parse('2030-01-01T00:00:00Z');
    const boundary = new Date(now - 180 * 86400000).toISOString();
    expect(sourceFreshness({ url: 'https://example.gov.in', verifiedAt: boundary }, now, 180)).toBe('current');
    expect(sourceFreshness({ url: 'https://example.gov.in', verifiedAt: boundary }, now + 1, 180)).toBe('stale');
  });
  it('recovers from storage exceptions and protects spreadsheet exports', () => {
    expect(readDraft({ getItem: () => { throw new Error('storage disabled'); } }, 'draft')).toEqual({ checked: [], sources: [], notes: '' });
    expect(sourcesToCsv([{ title: '=HYPERLINK("x")' }])).toContain("'=HYPERLINK(");
  });
});

});
