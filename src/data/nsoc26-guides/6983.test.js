import { describe, it, expect } from 'vitest';
import guide from './6983.js';

describe('NSOC26 guide #6983', () => {
  it('provides transport-authority steps and a privacy-safe application workflow', () => {
    expect(guide.id).toBe('6983');
    expect(guide.title).toContain('Driving Licence Address Change and Document Checklist');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(6);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
