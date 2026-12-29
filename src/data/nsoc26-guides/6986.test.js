import { describe, it, expect } from 'vitest';
import guide from './6986.js';

describe('NSOC26 guide #6986', () => {
  it('provides authority-specific status guidance and a safe preparation workflow', () => {
    expect(guide.id).toBe('6986');
    expect(guide.title).toContain('Passport Police Verification Status Guidance');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(6);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
