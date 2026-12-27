import { describe, expect, it } from 'vitest';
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
import { FEATURE } from './data.js';

describe("Municipal stray animal sterilization and vaccination contact guide workspace helpers", () => {
  it('normalizes Unicode and case for search', () => {
    expect(normalize('  OFFICIAL Notice ')).toBe('official notice');
  });

  it('filters checklist items by text and section', () => {
    const tasks = [{ id: 'a', label: 'Official portal', group: 'Access' }, { id: 'b', label: 'Fee schedule', group: 'Costs' }];
    expect(filterTasks(tasks, 'portal')).toHaveLength(1);
    expect(filterTasks(tasks, '', 'Costs')[0].id).toBe('b');
  });

  it('calculates completion and required progress', () => {
    const tasks = [{ id: 'a', required: true }, { id: 'b', required: false }];
    expect(getProgress(tasks, ['a'])).toMatchObject({ complete: 1, percent: 50, requiredComplete: 1 });
    expect(getProgress([], []).percent).toBe(0);
  });

  it('requires an authority, jurisdiction, title and HTTPS source', () => {
    expect(validateSource({ authority: '', jurisdiction: '', title: '', url: 'http://example.org' }).valid).toBe(false);
    expect(validateSource({ authority: 'Department', jurisdiction: 'District', title: 'Notice', url: 'https://example.gov.in/notice' }).valid).toBe(true);
  });

  it('marks missing and old verification dates as unverified or stale', () => {
    expect(sourceFreshness({ url: '' })).toBe('unverified');
    expect(sourceFreshness({ url: 'https://example.gov.in', verifiedAt: '2020-01-01' }, Date.now())).toBe('stale');
  });

  it('summarizes source freshness without inventing status', () => {
    expect(summarizeSources([])).toEqual({ current: 0, stale: 0, unverified: 0, superseded: 0 });
  });

  it('recovers safely from invalid local draft JSON', () => {
    expect(readDraft({ getItem: () => '{broken' }, 'draft')).toEqual({ checked: [], sources: [], notes: '' });
  });

  it('escapes spreadsheet formula prefixes in CSV exports', () => {
    const csv = sourcesToCsv([{ authority: '=cmd', jurisdiction: 'District' }]);
    expect(csv).toContain("'=cmd");
  });

  it('builds a summary that clearly remains non-official', () => {
    const summary = buildPreparationSummary(FEATURE, { checked: [], sources: [], notes: '' });
    expect(summary).toContain('not an official record');
    expect(summary).toContain(FEATURE.title);
  });

  it('contains feature-specific tasks and a privacy warning', () => {
    expect(FEATURE.tasks.length).toBeGreaterThanOrEqual(12);
    expect(FEATURE.warning.length).toBeGreaterThan(40);
  });
});
