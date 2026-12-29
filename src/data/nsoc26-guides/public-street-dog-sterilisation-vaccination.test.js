import { describe, expect, it } from 'vitest';
import guide from './public-street-dog-sterilisation-vaccination.js';

describe('Public Street Dog Sterilisation and Vaccination Request Guide', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('public-street-dog-sterilisation-vaccination');
    expect(guide.title).toBe('Public Street Dog Sterilisation and Vaccination Request Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
