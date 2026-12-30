import { describe, expect, it } from 'vitest';
import {
  ACCESSIBILITY_REVIEW_AREAS,
  buildAccessibilityEnquiry,
  buildAccessibilityReviewSummary,
  scoreAccessibilityReview,
} from './accessibility-review.js';

describe('public building accessibility review', () => {
  it('covers multiple public access and information areas', () => {
    expect(ACCESSIBILITY_REVIEW_AREAS.length).toBeGreaterThanOrEqual(9);
  });

  it('provides check questions and a safe evidence prompt for every area', () => {
    for (const area of ACCESSIBILITY_REVIEW_AREAS) {
      expect(area.checks.length).toBeGreaterThanOrEqual(3);
      expect(area.evidence.length).toBeGreaterThan(10);
    }
  });

  it('starts with zero completed checks', () => {
    expect(scoreAccessibilityReview({})).toEqual({
      total: ACCESSIBILITY_REVIEW_AREAS.reduce((sum, area) => sum + area.checks.length, 0),
      completed: 0,
      percentage: 0,
    });
  });

  it('calculates progress from checked review items', () => {
    const answers = { 'approach:0': true, 'approach:1': true, 'entrance:0': true };
    const result = scoreAccessibilityReview(answers);
    expect(result.completed).toBe(3);
    expect(result.percentage).toBeGreaterThan(0);
  });

  it('summarises unchecked questions for an enquiry', () => {
    const summary = buildAccessibilityReviewSummary({ 'approach:0': true });
    expect(summary.find((area) => area.id === 'approach').openQuestions.length).toBe(2);
  });

  it('builds a neutral enquiry and sanitises the facility name', () => {
    const summary = buildAccessibilityReviewSummary({});
    const enquiry = buildAccessibilityEnquiry(summary, '<script>Town Hall');
    expect(enquiry).not.toContain('<script>');
    expect(enquiry).toContain('not requesting security-sensitive layouts');
  });

  it('does not add completed areas to the open-question section', () => {
    const answers = {};
    for (const area of ACCESSIBILITY_REVIEW_AREAS) {
      area.checks.forEach((_, index) => { answers[`${area.id}:${index}`] = true; });
    }
    const summary = buildAccessibilityReviewSummary(answers);
    expect(summary.every((area) => area.openQuestions.length === 0)).toBe(true);
  });
});
