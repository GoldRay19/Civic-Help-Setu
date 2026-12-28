import { describe, it, expect } from 'vitest';
import guide from './6988.js';

describe('NSOC26 guide #6988', () => {
  it('contains jurisdiction-specific certificate steps and a safe preparation workflow', () => {
    expect(guide.id).toBe('6988');
    expect(guide.title).toContain('Caste Certificate Document Checklist and Correction Workflow');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(6);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
