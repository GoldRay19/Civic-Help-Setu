import { describe, it, expect } from 'vitest';
import guide from './7001.js';

describe('NSOC26 guide #7001', () => {
  it('provides an issue-specific catalogue workflow and verification safeguards', () => {
    expect(guide.id).toBe('7001');
    expect(guide.title).toContain('Scholarship Renewal Deadline and Application Status Guide');
    expect(guide.steps.length).toBeGreaterThanOrEqual(5);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(6);
    expect(guide.scenarios.length).toBeGreaterThanOrEqual(2);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(5);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
