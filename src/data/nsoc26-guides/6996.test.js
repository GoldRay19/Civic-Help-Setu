import { describe, it, expect } from 'vitest';
import guide from './6996.js';

describe('NSOC26 guide #6996', () => {
  it('contains safe, issue-specific guidance and an interactive catalogue workflow', () => {
    expect(guide.id).toBe('6996');
    expect(guide.title).toContain('Jan Aushadhi Kendra Availability and Location Directory');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(6);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
