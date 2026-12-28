import { describe, expect, it } from 'vitest';
import guide from './public-cemetery-record-search-correction.js';

describe('Public Cemetery Record Search and Correction Guide', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('public-cemetery-record-search-correction');
    expect(guide.title).toBe('Public Cemetery Record Search and Correction Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
