import { describe, it, expect } from 'vitest';
import guide from './6999.js';

describe('NSOC26 guide #6999', () => {
  it('has issue-specific steps, checklist, scenarios and source safeguards', () => {
    expect(guide.id).toBe('6999');
    expect(guide.title).toContain('Government School Admission Age and Document Checklist');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(6);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
