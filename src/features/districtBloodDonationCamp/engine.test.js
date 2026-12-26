import { describe, expect, it } from 'vitest';
import { FEATURE } from './data.js';
import { filterTasks, freshness, progress, sourceCsv, validateSource } from './engine.js';

describe('District Blood Donation Camp Schedule and Eligibility Information Directory', () => {
  it('provides a specific preparation checklist', () => {
    expect(FEATURE.tasks.length).toBeGreaterThanOrEqual(10);
    expect(FEATURE.tasks[0].label.toLowerCase()).toContain('district');
  });
  it('searches and filters without mutating checklist data', () => {
    const before = FEATURE.tasks.length;
    expect(filterTasks(FEATURE.tasks, 'official').length).toBeGreaterThan(0);
    expect(filterTasks(FEATURE.tasks, '', 'Authority and scope').length).toBeGreaterThan(0);
    expect(FEATURE.tasks).toHaveLength(before);
  });
  it('rejects incomplete or non-HTTPS source records', () => {
    const result = validateSource({ authority: '', jurisdiction: '', reference: '', url: 'http://example.org' });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });
  it('marks missing verification as unverified', () => {
    expect(freshness({ url: 'https://example.gov.in' })).toBe('unverified');
  });
  it('tracks required checklist completion', () => {
    const required = FEATURE.tasks.filter((task) => task.required).map((task) => task.id);
    expect(progress(FEATURE.tasks, required).requiredComplete).toBe(required.length);
  });
  it('escapes CSV formula prefixes', () => {
    expect(sourceCsv([{ authority: '=SUM(1)', state: 'unverified' }])).toContain("'=SUM(1)");
  });
});
