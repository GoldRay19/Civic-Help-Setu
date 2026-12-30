import { describe, expect, it } from 'vitest';
import { LAKE_REVIEW_DIMENSIONS, LAKE_AUTHORITY_ROUTES, evaluateLakeReview, getLakeAuthorityRoute } from './lake-jurisdiction-review.js';
describe('lake restoration jurisdiction review', () => {
  it('defines public evidence and privacy review dimensions', () => { expect(LAKE_REVIEW_DIMENSIONS.length).toBeGreaterThanOrEqual(7); expect(LAKE_REVIEW_DIMENSIONS.some((item) => item.id === 'privacy')).toBe(true); });
  it('maps common concerns to a relevant authority for confirmation', () => { expect(LAKE_AUTHORITY_ROUTES.length).toBeGreaterThanOrEqual(5); LAKE_AUTHORITY_ROUTES.forEach((item) => expect(getLakeAuthorityRoute(item.value).office).toBeTruthy()); });
  it('calculates progress and missing evidence checks', () => { const empty=evaluateLakeReview({}); expect(empty.completed).toBe(0); expect(empty.percent).toBe(0); const all=Object.fromEntries(LAKE_REVIEW_DIMENSIONS.map((item)=>[item.id,true])); expect(evaluateLakeReview(all).complete).toBe(true); expect(evaluateLakeReview(all).percent).toBe(100); });
});
