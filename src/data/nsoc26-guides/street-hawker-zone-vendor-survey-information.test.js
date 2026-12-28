import { describe, expect, it } from 'vitest';
import guide from './street-hawker-zone-vendor-survey-information.js';

describe('Street Hawker Zone and Vendor Survey Information Guide', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('street-hawker-zone-vendor-survey-information');
    expect(guide.title).toBe('Street Hawker Zone and Vendor Survey Information Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
