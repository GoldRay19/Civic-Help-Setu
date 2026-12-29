import { describe, expect, it } from 'vitest';
import guide from './legal-heir-certificate-application-status.js';

describe('Legal Heir Certificate Application and Status Guide', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('legal-heir-certificate-application-status');
    expect(guide.title).toBe('Legal Heir Certificate Application and Status Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
