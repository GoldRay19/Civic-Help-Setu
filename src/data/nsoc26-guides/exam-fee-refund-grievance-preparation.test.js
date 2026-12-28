import { describe, expect, it } from 'vitest';
import guide from './exam-fee-refund-grievance-preparation.js';

describe('Exam Fee Refund Request and Grievance Preparation', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('exam-fee-refund-grievance-preparation');
    expect(guide.title).toBe('Exam Fee Refund Request and Grievance Preparation');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
