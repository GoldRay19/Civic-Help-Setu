import { describe, it, expect } from 'vitest';
import guide from './6993.js';

describe('NSOC26 guide #6993', () => {
  it('provides an authority-specific process and privacy-safe workflow', () => {
    expect(guide.id).toBe('6993');
    expect(guide.title).toContain('Old Age Pension Bank Account Update Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(6);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
