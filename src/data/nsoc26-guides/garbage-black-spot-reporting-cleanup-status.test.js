import { describe, expect, it } from 'vitest';
import guide from './garbage-black-spot-reporting-cleanup-status.js';

describe('Garbage Black Spot Reporting and Cleanup Status Guide', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('garbage-black-spot-reporting-cleanup-status');
    expect(guide.title).toBe('Garbage Black Spot Reporting and Cleanup Status Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
