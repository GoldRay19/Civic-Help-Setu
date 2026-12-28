import { describe, expect, it } from 'vitest';
import guide from './public-library-membership-digital-resources.js';

describe('Public Library Membership and Digital Resource Access Guide', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('public-library-membership-digital-resources');
    expect(guide.title).toBe('Public Library Membership and Digital Resource Access Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
