import { describe, expect, it } from 'vitest';
import { SOURCES, emptyDraft, validateDraft, validateSource, sourceState, searchSources, routeFor, makeSummary, citationText } from './model';

describe('exam leak guide model', () => {
  it('validates official provenance and distinguishes historical, undated and stale references', () => {
    expect(SOURCES.flatMap(s => validateSource(s, '2026-08-09'))).toEqual([]);
    expect(validateSource({ ...SOURCES[0], url: 'https://example.org' })).not.toEqual([]);
    expect(validateSource({ ...SOURCES[0], verifiedOn: '2099-01-01' }, '2026-08-09')).not.toEqual([]);
    expect(sourceState(SOURCES[0], '2026-08-09')).toBe('reference');
    expect(sourceState(SOURCES[0], '2027-08-09')).toBe('stale');
    expect(sourceState(SOURCES[2], '2026-08-09')).toBe('undated');
    expect(sourceState({ ...SOURCES[0], status: 'conflicting' }, '2026-08-09')).toBe('conflicting');
    expect(sourceState({ ...SOURCES[0], status: 'unavailable' })).toBe('unavailable');
  });
  it('combines filters deterministically and avoids mismatched authority routing', () => {
    expect(searchSources(SOURCES, { scope: 'up', kind: 'legal', query: 'unfair' })).toHaveLength(1);
    expect(searchSources(SOURCES, { body: 'cbse', kind: 'directory' })[0].id).toBe('cbse-regional-directory');
    expect(routeFor('cbse', 'up').uncertain).toBe(true);
    expect(routeFor('state', 'national').uncertain).toBe(true);
    expect(routeFor('invalid', 'national')).toBeNull();
  });
  it('rejects identifiers, links, invalid dates and duplicate checklist items', () => {
    const d = emptyDraft();
    expect(validateDraft(d)).toEqual([]);
    for (const summary of ['email me at a@example.com', 'https://example.org', 'roll number: 123456789']) {
      expect(validateDraft({ ...d, summary })).not.toEqual([]);
    }
    expect(validateDraft({ ...d, observedOn: '2026-02-30' })).not.toEqual([]);
    expect(validateDraft({ ...d, checked: ['stop', 'stop'] })).not.toEqual([]);
  });
  it('produces an editable non-content summary and separate citations', () => {
    const summary = makeSummary(emptyDraft(), '2026-08-09');
    expect(validateDraft({ ...emptyDraft(), summary })).toEqual([]);
    expect(summary).toContain('Unverified observation');
    expect(summary).toContain('No report has been submitted');
    expect(citationText(SOURCES, '2026-08-09')).toContain(SOURCES[0].url);
  });
});
