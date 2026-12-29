import { describe, it, expect } from 'vitest';
import guide from './6981.js';

describe('NSOC26 guide #6981', () => {
  it('includes a local-authority workflow and privacy-aware complaint guidance', () => {
    expect(guide.id).toBe('6981');
    expect(guide.title).toContain('Municipal Waste Collection Missed Pickup Reporting');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(6);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
