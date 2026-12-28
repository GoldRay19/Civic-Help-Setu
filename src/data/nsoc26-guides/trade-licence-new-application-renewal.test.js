import { describe, expect, it } from 'vitest';
import guide from './trade-licence-new-application-renewal.js';

describe('Trade Licence New Application and Renewal Checklist', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('trade-licence-new-application-renewal');
    expect(guide.title).toBe('Trade Licence New Application and Renewal Checklist');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
