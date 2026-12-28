import { describe, it, expect } from 'vitest';
import guide from './6998.js';

describe('NSOC26 guide #6998', () => {
  it('has issue-specific steps, checklist, scenarios and source safeguards', () => {
    expect(guide.id).toBe('6998');
    expect(guide.title).toContain('Blood Donation Camp Verification and Volunteer Information Hub');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(6);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
