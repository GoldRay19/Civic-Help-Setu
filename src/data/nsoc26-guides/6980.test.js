import { describe, it, expect } from 'vitest';
import guide from './6980.js';

describe('NSOC26 guide #6980', () => {
  it('includes a utility-specific workflow and official-source safeguards', () => {
    expect(guide.id).toBe('6980');
    expect(guide.title).toContain('Water Connection Transfer and Consumer Detail Update');
    expect(guide.steps).toHaveLength(6);
    expect(guide.checklist.length).toBeGreaterThanOrEqual(8);
    expect(guide.scenarios).toHaveLength(3);
    expect(guide.workflow.fields.length).toBeGreaterThanOrEqual(7);
    expect(guide.maintainerVerification.liveStatusConnected).toBe(false);
  });
});
