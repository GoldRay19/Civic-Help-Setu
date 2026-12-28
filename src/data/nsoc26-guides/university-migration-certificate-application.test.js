import { describe, expect, it } from 'vitest';
import guide from './university-migration-certificate-application.js';

describe('University Migration Certificate Application Guide', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('university-migration-certificate-application');
    expect(guide.title).toBe('University Migration Certificate Application Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
