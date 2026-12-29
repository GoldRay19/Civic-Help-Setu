import { describe, expect, it } from 'vitest';
import guide from './shop-establishment-registration-guidance.js';

describe('Shop and Establishment Registration Guidance', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('shop-establishment-registration-guidance');
    expect(guide.title).toBe('Shop and Establishment Registration Guidance');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
