import { describe, expect, it } from 'vitest';
import guide from './property-mutation-application-status.js';

describe('Property Mutation Application Status Tracker', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('property-mutation-application-status');
    expect(guide.title).toBe('Property Mutation Application Status Tracker');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
