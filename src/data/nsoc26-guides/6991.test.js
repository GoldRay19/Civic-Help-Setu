import { describe, it, expect } from 'vitest';
import guide from './6991.js';

describe('NSOC26 guide #6991', () => {
  it('separates scheme guidance from personal status data and authority decisions', () => {
    expect(guide.id).toBe('6991');
    expect(guide.title).toContain('Disability Pension Application Status and Follow-Up Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(6);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
