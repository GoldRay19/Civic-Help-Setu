import { describe, expect, it } from 'vitest';
import guide from './residential-noise-complaint-guide.js';

describe('Noise Complaint Filing for Residential Areas', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('residential-noise-complaint-guide');
    expect(guide.title).toBe('Noise Complaint Filing for Residential Areas');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
