import { describe, it, expect } from 'vitest';
import guide from './6987.js';

describe('NSOC26 guide #6987', () => {
  it('contains jurisdiction-specific certificate steps and a safe preparation workflow', () => {
    expect(guide.id).toBe('6987');
    expect(guide.title).toContain('Domicile Certificate Application and Renewal Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(6);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
