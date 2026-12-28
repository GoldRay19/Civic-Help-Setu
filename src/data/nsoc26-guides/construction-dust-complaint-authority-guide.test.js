import { describe, expect, it } from 'vitest';
import guide from './construction-dust-complaint-authority-guide.js';

describe('Construction Dust Complaint and Local Authority Contact Guide', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('construction-dust-complaint-authority-guide');
    expect(guide.title).toBe('Construction Dust Complaint and Local Authority Contact Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
