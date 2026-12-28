import { describe, expect, it } from 'vitest';
import guide from './encumbrance-certificate-online-search.js';

describe('Encumbrance Certificate Online Search Walkthrough', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('encumbrance-certificate-online-search');
    expect(guide.title).toBe('Encumbrance Certificate Online Search Walkthrough');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
