import { describe, expect, it } from 'vitest';
import guide from './senior-citizen-tribunal-filing-checklist.js';

describe('Senior Citizen Tribunal Filing Document Checklist', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('senior-citizen-tribunal-filing-checklist');
    expect(guide.title).toBe('Senior Citizen Tribunal Filing Document Checklist');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
