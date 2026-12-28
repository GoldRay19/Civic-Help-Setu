import { describe, expect, it } from 'vitest';
import guide from './building-plan-approval-document-preparation.js';

describe('Building Plan Approval Document Preparation Guide', () => {
  it('provides a complete, uniquely identified public-service guide', () => {
    expect(guide.id).toBe('building-plan-approval-document-preparation');
    expect(guide.title).toBe('Building Plan Approval Document Preparation Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(5);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.sourceHints.length).toBeGreaterThan(0);
    expect(new Set(guide.checklist.map((item) => item.id)).size).toBe(guide.checklist.length);
  });
});
