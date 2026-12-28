import { describe, expect, it } from 'vitest';
import guide from './public-water-tanker-request-schedule.js';

describe('Public Water Tanker Request and Supply Schedule Directory', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('public-water-tanker-request-schedule');
    expect(guide.title).toBe('Public Water Tanker Request and Supply Schedule Directory');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
