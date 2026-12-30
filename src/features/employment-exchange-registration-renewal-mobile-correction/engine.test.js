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

describe('employment exchange registration and renewal workspace helpers', () => {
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

describe('employment exchange renewal edge cases', () => {
  it('handles empty and Unicode checklist searches without mutating tasks', () => {
    const tasks = [{ id: 'a', label: 'नवीनीकरण', group: 'Renewal' }, { id: 'b', label: 'Mobile correction', group: 'Profile' }];
    expect(filterTasks(tasks, '').map((task) => task.id)).toEqual(['a', 'b']);
    expect(filterTasks(tasks, 'नवीनीकरण')).toHaveLength(1);
    expect(tasks).toHaveLength(2);
  });
  it('rejects unknown completion IDs and preserves required task counts', () => {
    expect(getProgress([{ id: 'registration', required: true }, { id: 'optional' }], ['missing'])).toMatchObject({ complete: 0, required: 1, requiredComplete: 0, percent: 0 });
  });
  it('rejects credential-bearing source links and future verification timestamps', () => {
    const base = { authority: 'State employment department', jurisdiction: 'State', title: 'Renewal instructions' };
    expect(validateSource({ ...base, url: 'https://person:password@example.gov.in' }).valid).toBe(false);
    expect(validateSource({ ...base, url: 'https://example.gov.in', verifiedAt: '2035-01-01' }).valid).toBe(false);
  });
  it('handles malformed storage and protects spreadsheet formulas in exports', () => {
    expect(readDraft({ getItem: () => '{not-json' }, 'draft')).toEqual({ checked: [], sources: [], notes: '' });
    expect(sourcesToCsv([{ title: '@SUM(A1)' }, { title: '-2+3' }])).toContain("'@SUM(A1)");
    expect(sourcesToCsv([{ title: '-2+3' }])).toContain("'-2+3");
  });
});

});
