import { describe, it, expect } from 'vitest';
import guide from './6995.js';

describe('NSOC26 guide #6995', () => {
  it('provides an authority-specific process and privacy-safe workflow', () => {
    expect(guide.id).toBe('6995');
    expect(guide.title).toContain('Government Hospital OPD Registration and Appointment Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(6);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
