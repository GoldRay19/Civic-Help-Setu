import { describe, expect, it } from 'vitest';
import { FEATURE } from './data.js';
import { filterTasks, freshness, progress, sourceCsv, validateSource } from './engine.js';
import { REVIEW_GUIDE, groupReviewGuide, reviewCoverage } from './reviewGuide.js';
import { classifySource, summarizeSourceRegister } from './sourceAudit.js';
describe('Public University Migration Certificate Application Checklist', () => {
  it('provides a specific checklist and grouped review guide', () => { expect(FEATURE.tasks.length).toBeGreaterThanOrEqual(10); expect(REVIEW_GUIDE).toHaveLength(FEATURE.tasks.length); expect(Object.keys(groupReviewGuide()).length).toBeGreaterThan(1); });
  it('filters checklist prompts without mutating source data', () => { const count = FEATURE.tasks.length; expect(filterTasks(FEATURE.tasks, 'official').length).toBeGreaterThan(0); expect(FEATURE.tasks).toHaveLength(count); });
  it('rejects incomplete or non-HTTPS source records', () => { expect(validateSource({ authority: '', jurisdiction: '', reference: '', url: 'http://example.org' }).valid).toBe(false); });
  it('keeps missing verification unverified', () => { expect(freshness({ url: 'https://example.gov.in' })).toBe('unverified'); });
  it('tracks required checklist completion', () => { const ids = FEATURE.tasks.filter((task) => task.required).map((task) => task.id); expect(progress(FEATURE.tasks, ids).requiredComplete).toBe(ids.length); });
  it('calculates review coverage', () => { expect(reviewCoverage(REVIEW_GUIDE, []).percentage).toBe(0); expect(reviewCoverage(REVIEW_GUIDE, FEATURE.tasks.map((task) => task.id)).percentage).toBe(100); });
  it('flags incomplete source metadata and never overstates verification', () => { const audit = classifySource({ url: 'https://example.gov.in' }); expect(audit.canBePresentedAsVerified).toBe(false); expect(audit.reviewReasons.length).toBeGreaterThan(0); });
  it('summarises source quality states', () => { expect(summarizeSourceRegister([]).total).toBe(0); });
  it('escapes spreadsheet formula prefixes', () => { expect(sourceCsv([{ authority: '=SUM(1)' }])).toContain("'=SUM(1)"); });

  it('rejects credential-bearing source URLs and future verification dates', () => {
    const base = { authority: 'University registrar', jurisdiction: 'University', reference: 'Migration certificate rules' };
    expect(validateSource({ ...base, url: 'https://user:secret@example.edu.in' }).valid).toBe(false);
    expect(validateSource({ ...base, url: 'https://example.edu.in', verifiedAt: '2035-01-01' }).valid).toBe(false);
  });
  it('rejects malformed source dates without treating the record as verified', () => {
    expect(validateSource({ authority: 'Registrar', jurisdiction: 'University', reference: 'Rules', url: 'https://example.edu.in', publishedAt: 'yesterday-ish' }).valid).toBe(false);
    expect(freshness({ url: 'https://example.edu.in', verifiedAt: '2035-01-01' }, Date.parse('2030-01-01'))).toBe('unverified');
  });
  it('handles unknown checked task IDs without overstating checklist progress', () => {
    expect(progress([{ id: 'application', required: true }], ['unknown'])).toMatchObject({ complete: 0, requiredComplete: 0 });
  });

});
