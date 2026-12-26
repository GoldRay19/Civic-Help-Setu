import { describe, expect, it } from 'vitest';
import { FEATURE } from './data.js';
import { filterTasks, freshness, progress, sourceCsv, validateSource } from './engine.js';
import { REVIEW_GUIDE, groupReviewGuide, reviewCoverage } from './reviewGuide.js';
import { classifySource, summarizeSources } from './sourceAudit.js';

describe('Government Senior Citizen Helpline Service Scope and Escalation Guide', () => {
  it('provides a feature-specific checklist and review guide', () => {
    expect(FEATURE.tasks.length).toBeGreaterThanOrEqual(10);
    expect(REVIEW_GUIDE).toHaveLength(FEATURE.tasks.length);
    expect(Object.keys(groupReviewGuide()).length).toBeGreaterThan(1);
  });

  it('filters checklist prompts without mutating the source list', () => {
    const before = FEATURE.tasks.length;
    expect(filterTasks(FEATURE.tasks, 'official').length).toBeGreaterThan(0);
    expect(FEATURE.tasks).toHaveLength(before);
  });

  it('rejects missing authority details and non-HTTPS URLs', () => {
    const result = validateSource({ authority: '', jurisdiction: '', reference: '', url: 'http://example.org' });
    expect(result.valid).toBe(false);
    expect(result.errors.length).toBeGreaterThan(0);
  });

  it('does not treat an unverified source as current', () => {
    expect(freshness({ url: 'https://example.gov.in' })).toBe('unverified');
  });

  it('calculates required prompt completion', () => {
    const required = FEATURE.tasks.filter((task) => task.required).map((task) => task.id);
    expect(progress(FEATURE.tasks, required).requiredComplete).toBe(required.length);
  });

  it('reports review coverage for empty and completed sets', () => {
    expect(reviewCoverage(REVIEW_GUIDE, []).percentage).toBe(0);
    expect(reviewCoverage(REVIEW_GUIDE, FEATURE.tasks.map((task) => task.id)).percentage).toBe(100);
  });

  it('flags incomplete source records', () => {
    expect(classifySource({ url: 'https://example.gov.in' }).complete).toBe(false);
    expect(summarizeSources([]).total).toBe(0);
  });

  it('escapes spreadsheet formula prefixes', () => {
    expect(sourceCsv([{ authority: '=SUM(1)' }])).toContain("'=SUM(1)");
  });
});
