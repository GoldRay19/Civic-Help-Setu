import { describe, expect, it } from 'vitest';
import { FEATURE } from './data.js';
import { filterTasks, freshness, progress, sourceCsv, validateSource } from './engine.js';
import { REVIEW_GUIDE, groupReviewGuide, reviewCoverage } from './reviewGuide.js';
describe('Public District Skill Competition Registration Notice Finder', () => {
  it('provides a feature-specific checklist and review guide', () => {
    expect(FEATURE.tasks.length).toBeGreaterThanOrEqual(10);
    expect(REVIEW_GUIDE).toHaveLength(FEATURE.tasks.length);
    expect(Object.keys(groupReviewGuide()).length).toBeGreaterThan(1);
  });
  it('filters without mutating source data', () => {
    const count = FEATURE.tasks.length;
    expect(filterTasks(FEATURE.tasks, 'official').length).toBeGreaterThan(0);
    expect(FEATURE.tasks).toHaveLength(count);
  });
  it('rejects incomplete or non-HTTPS sources', () => {
    expect(validateSource({ authority: '', jurisdiction: '', reference: '', url: 'http://example.org' }).valid).toBe(false);
  });
  it('keeps missing verification unverified', () => {
    expect(freshness({ url: 'https://example.gov.in' })).toBe('unverified');
  });
  it('tracks required checklist completion', () => {
    const ids = FEATURE.tasks.filter((task) => task.required).map((task) => task.id);
    expect(progress(FEATURE.tasks, ids).requiredComplete).toBe(ids.length);
  });
  it('calculates review coverage', () => {
    expect(reviewCoverage(REVIEW_GUIDE, []).percentage).toBe(0);
    expect(reviewCoverage(REVIEW_GUIDE, FEATURE.tasks.map((task) => task.id)).percentage).toBe(100);
  });
  it('escapes spreadsheet formula prefixes', () => {
    expect(sourceCsv([{ authority: '=SUM(1)' }])).toContain("'=SUM(1)");
  });
});
