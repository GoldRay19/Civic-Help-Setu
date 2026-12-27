import { describe, expect, it } from 'vitest';
import guide from './5443.js';

describe('NSOC26 guide catalogue entry for issue #5443', () => {
  it('registers a dedicated workspace in the existing guide catalogue without bundled example notices', () => {
    expect(guide.id).toBe('5443');
    expect(guide.workspace).toBeTypeOf('function');
    expect(guide.checklist).toEqual([]);
    expect(guide.jurisdictionNote).toContain('does not infer');
  });
});
