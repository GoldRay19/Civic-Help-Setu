import { describe, expect, it } from 'vitest';
import { CHECKLIST_REQUIREMENTS, GUIDE_STEPS, SOURCES, sourceFlags } from './sources.js';

const today = new Date('2026-12-26T00:00:00Z');
const official = /(^|\.)(gov\.in|nic\.in|nhsrcindia\.org)$/;

describe('sources', () => {
  it('links only to https pages on official domains, with a checked date', () => {
    for (const source of Object.values(SOURCES)) {
      const url = new URL(source.url);
      expect(url.protocol).toBe('https:');
      expect(url.hostname).toMatch(official);
      expect(source.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(source.title && source.publisher).toBeTruthy();
    }
  });

  it('backs every guide step and official requirement with a listed source', () => {
    for (const step of GUIDE_STEPS) {
      expect(step.sourceIds.length, step.id).toBeGreaterThan(0);
      step.sourceIds.forEach((id) => expect(SOURCES[id], id).toBeDefined());
    }
    for (const [label, entry] of Object.entries(CHECKLIST_REQUIREMENTS)) {
      if (entry.type === 'required') expect(entry.source.url, label).toMatch(/^https:/);
    }
  });

  it('flags old, long unchecked and unreachable sources', () => {
    const fresh = { published: '2025-02-04', checked: '2026-12-26' };
    expect(sourceFlags(fresh, today)).toEqual([]);
    expect(sourceFlags({ ...fresh, published: '2016-08-29' }, today)[0]).toMatch(/years old/);
    expect(sourceFlags({ ...fresh, checked: '2026-01-01' }, today)[0]).toMatch(/not been re-checked/);
    expect(sourceFlags({ ...fresh, unreachable: true }, today)[0]).toMatch(/did not respond/);
    expect(sourceFlags({ ...fresh, published: null }, today)[0]).toMatch(/no date/i);
  });
});
