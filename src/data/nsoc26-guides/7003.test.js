import { describe, it, expect } from 'vitest';
import guide from './7003.js';

describe('NSOC26 guide #7003', () => {
  it('exposes a complete, issue-specific guide through the NSOC26 catalogue schema', () => {
    expect(guide.id).toBe('7003');
    expect(guide.title).toContain('Skill Training Centre Enrolment and Course Verification');
    expect(guide.steps.length).toBeGreaterThanOrEqual(5);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(6);
    expect(guide.scenarios.length).toBeGreaterThanOrEqual(2);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(5);
    expect(guide.sourceHints.some((source) => source.startsWith('https://') || source.includes('https://'))).toBe(true);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
