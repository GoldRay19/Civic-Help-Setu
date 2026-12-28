import { describe, it, expect } from 'vitest';
import guide from './6989.js';

describe('NSOC26 guide #6989', () => {
  it('provides certificate-specific preparation and authority verification', () => {
    expect(guide.id).toBe('6989');
    expect(guide.title).toContain('Income Certificate Renewal and Validity Reminder');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(7);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
