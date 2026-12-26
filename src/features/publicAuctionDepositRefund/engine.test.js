import { describe, expect, it } from 'vitest';
import {
  buildSourceCsv,
  filterTasks,
  sourceFreshness,
  summarizeChecklist,
  validateSource,
} from './engine.js';
import { FEATURE } from './data.js';

describe('Public Auction Notice Deposit, Bidder Refund and Forfeiture Rule Explainer engine', () => {
  it('exposes a non-empty, feature-specific checklist', () => {
    expect(FEATURE.tasks.length).toBeGreaterThanOrEqual(10);
    expect(FEATURE.tasks.some((task) => /deposit|refund|forfeiture/i.test(task.label))).toBe(true);
  });

  it('filters checklist prompts without mutating source data', () => {
    const original = FEATURE.tasks.length;
    const results = filterTasks(FEATURE.tasks, 'refund');
    expect(results.length).toBeGreaterThan(0);
    expect(FEATURE.tasks).toHaveLength(original);
  });

  it('requires an HTTPS authority source and jurisdiction metadata', () => {
    const invalid = validateSource({ authority: 'Office', jurisdiction: '', noticeReference: 'N-1', url: 'http://example.org' });
    expect(invalid.valid).toBe(false);
    expect(invalid.errors.length).toBeGreaterThan(0);
    const valid = validateSource({ authority: 'Office', jurisdiction: 'District X', noticeReference: 'N-1', url: 'https://example.gov.in/notice' });
    expect(valid.valid).toBe(true);
  });

  it('does not label missing verification as current', () => {
    expect(sourceFreshness({ url: 'https://example.gov.in' })).toBe('unverified');
  });

  it('calculates required prompt completion separately', () => {
    const required = FEATURE.tasks.filter((task) => task.required).map((task) => task.id);
    const result = summarizeChecklist(FEATURE.tasks, required);
    expect(result.readyForReview).toBe(true);
    expect(result.completedRequired).toBe(result.required);
  });

  it('neutralises spreadsheet formula prefixes in CSV output', () => {
    const csv = buildSourceCsv([{ authority: '=IMPORTXML(1)', jurisdiction: 'State', noticeReference: 'N', url: 'https://example.gov.in', publishedAt: '', verifiedAt: '', pageReference: '', state: 'unverified' }]);
    expect(csv).toContain("'=IMPORTXML(1)");
  });
});
