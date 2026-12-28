import { describe, it, expect } from 'vitest';
import guide from './6979.js';

describe('NSOC26 guide #6979', () => {
  it('includes a utility-specific workflow and official-source safeguards', () => {
    expect(guide.id).toBe('6979');
    expect(guide.title).toContain('Electricity New Connection Application Preparation Guide');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(7);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
