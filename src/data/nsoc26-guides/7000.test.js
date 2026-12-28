import { describe, it, expect } from 'vitest';
import guide from './7000.js';

describe('NSOC26 guide #7000', () => {
  it('provides an issue-specific catalogue workflow and verification safeguards', () => {
    expect(guide.id).toBe('7000');
    expect(guide.title).toContain('School Transfer Certificate Request and Follow-Up Guide');
    expect(guide.steps.length).toBeGreaterThanOrEqual(5);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(6);
    expect(guide.scenarios.length).toBeGreaterThanOrEqual(2);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(5);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
