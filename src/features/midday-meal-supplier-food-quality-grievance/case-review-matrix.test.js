import { describe, expect, it } from 'vitest';
import { CASE_REVIEW_ITEMS, evaluateCaseReview, suggestedCaseChecks } from './case-review-matrix.js';
describe('feature case review matrix', () => {
  it('contains a useful domain-specific review list', () => { expect(CASE_REVIEW_ITEMS.length).toBeGreaterThanOrEqual(7); expect(CASE_REVIEW_ITEMS.every((item) => item.label && item.detail)).toBe(true); });
  it('starts with no checks completed', () => { const result=evaluateCaseReview({}); expect(result.completed).toBe(0); expect(result.percent).toBe(0); expect(result.complete).toBe(false); });
  it('calculates progress and missing items', () => { const checked=Object.fromEntries(CASE_REVIEW_ITEMS.slice(0,2).map((item)=>[item.id,true])); const result=evaluateCaseReview(checked); expect(result.completed).toBe(2); expect(result.missing).toHaveLength(CASE_REVIEW_ITEMS.length-2); expect(result.percent).toBe(Math.round(200/CASE_REVIEW_ITEMS.length)); });
  it('returns next checks and recognises a completed review', () => { expect(suggestedCaseChecks({}).length).toBeLessThanOrEqual(4); const all=Object.fromEntries(CASE_REVIEW_ITEMS.map((item)=>[item.id,true])); expect(evaluateCaseReview(all).complete).toBe(true); expect(suggestedCaseChecks(all)).toHaveLength(0); });
});
