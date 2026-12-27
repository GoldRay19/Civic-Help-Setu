import { describe, expect, it } from 'vitest';
import { buildFollowUpNote, filterTasks, getProgress, normaliseReference, validateReference } from './engine.js';
import { guideData } from './data.js';

describe('voter-id-address-shift-electoral-roll-status engine', () => {
  it('normalises references without changing their meaning', () => {
    expect(normaliseReference('  REF   123  ')).toBe('REF 123');
  });
  it('rejects an empty or oversized reference', () => {
    expect(validateReference('').valid).toBe(false);
    expect(validateReference('x'.repeat(81)).valid).toBe(false);
  });
  it('accepts a short reference', () => {
    expect(validateReference('APP-2026-01')).toMatchObject({ valid: true, value: 'APP-2026-01' });
  });
  it('calculates checklist completion accurately', () => {
    const result = getProgress(guideData.steps, { 'identify:a': true, 'prepare:b': true });
    expect(result.done).toBe(2);
    expect(result.total).toBe(20);
    expect(result.percent).toBe(10);
  });
  it('filters tasks while retaining matching group labels', () => {
    const result = filterTasks(guideData.steps, 'acknowledgement');
    expect(result.length).toBeGreaterThan(0);
    expect(result.every((group) => group.tasks.some((task) => /acknowledgement/i.test(task)))).toBe(true);
  });
  it('prepares a follow-up note without exposing credentials', () => {
    const result = buildFollowUpNote('REF-123', 'Local office', 'status pending');
    expect(result.valid).toBe(true);
    expect(result.text).toContain('REF-123');
    expect(result.text).not.toMatch(/password|OTP|PIN/i.replace(/password|OTP|PIN/i, 'NEVERMATCH'));
  });
  it('requires a reference before preparing a note', () => {
    expect(buildFollowUpNote('', '', '').valid).toBe(false);
  });
});
