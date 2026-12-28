import { describe, expect, it } from 'vitest';
import guide from './government-iti-admission-counselling.js';

describe('Government ITI Admission Counselling Preparation Guide', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('government-iti-admission-counselling');
    expect(guide.title).toBe('Government ITI Admission Counselling Preparation Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
