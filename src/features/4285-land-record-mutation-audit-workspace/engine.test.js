import { describe, expect, it } from 'vitest';
import {
  EMPTY_EVENT, EMPTY_SOURCE, validateEvent, validateSource, sortEvents, sourceIsStale, buildCaseSummary,
  compareTimeline, findSources, ingestSources, mapAuthorities, privateTextSafe, sourceState, validDate,
} from './engine.js';
import { MUTATION_SOURCES } from './catalog.js';

describe('land mutation audit helpers', () => {
  it('validates catalog versions and deduplicates identical records', () => {
    expect(ingestSources([...MUTATION_SOURCES, MUTATION_SOURCES[0]])).toHaveLength(MUTATION_SOURCES.length);
    expect(() => ingestSources([MUTATION_SOURCES[0], { ...MUTATION_SOURCES[0], title: 'Conflict' }])).toThrow();
    expect(() => ingestSources([{ ...MUTATION_SOURCES[0], stages: ['unknown'] }])).toThrow();
  });

  it('matches scoped sources without routing an unlisted state to Odisha', () => {
    expect(findSources({ jurisdiction: 'Uttar Pradesh', query: 'bhulekh' }).map((s) => s.id)).toEqual(['LRM-UP-BHULEKH']);
    expect(mapAuthorities('Other / unlisted', 'objection').sources).toEqual([]);
    expect(mapAuthorities('Odisha', 'objection').sources.map((s) => s.id)).toEqual(['LRM-OD-RDM']);
    expect(mapAuthorities('Odisha', 'unknown').authority).toBe('Unknown');
  });

  it('rejects invalid dates, future checks, unsafe links and personal identifiers', () => {
    expect(validDate('2025-02-29')).toBe(false);
    const source = { ...EMPTY_SOURCE, title: 'Portal', authority: 'Revenue', jurisdiction: 'Odisha',
      url: 'https://example.com/', verifiedOn: '2027-01-01' };
    expect(validateSource(source, '2026-12-29').valid).toBe(false);
    expect(validateSource({ ...source, url: 'https://bhulekh.ori.nic.in/', verifiedOn: '2026-12-29', publishedOn: '2027-01-01' }, '2026-12-29').valid).toBe(false);
    expect(validateEvent({ ...EMPTY_EVENT, date: '2026-12-01', description: 'Call 9876543210' }, '2026-12-29').valid).toBe(false);
    expect(privateTextSafe('password: secret')).toBe(false);
    expect(validateEvent(null).valid).toBe(false);
    expect(validateSource(null).valid).toBe(false);
    expect(() => ingestSources(null)).toThrow();
    expect(findSources(null)).toEqual([]);
    expect(buildCaseSummary(null)).toContain('No events recorded.');
  });

  it('labels stale, unavailable and conflicting references and calculates elapsed days without deciding deadlines', () => {
    const source = MUTATION_SOURCES[1];
    expect(sourceState(source, new Date('2027-02-01'))).toBe('Stale');
    expect(sourceState({ ...source, status: 'needs_review' })).toBe('Needs review');
    expect(sourceState({ ...source, status: 'needs_review', reviewReason: 'conflict' })).toContain('Conflicting');
    expect(sourceState({ ...source, url: 'javascript:alert(1)' })).toBe('Unavailable');
    const events = [{ id: 'b', date: '2026-12-05' }, { id: 'a', date: '2026-12-01', evidence: 'Difference observed' }];
    expect(compareTimeline(events).map((e) => e.gapDays)).toEqual([null, 4]);
    expect(compareTimeline(events)[0].comparison).toBe('Difference observed');
    expect(buildCaseSummary({ events: [{ ...events[1], stage: 'Notice issued', description: 'Copy received' }], sources: [source] }, '2026-12-29')).toContain('Prepared: 2026-12-29');
    expect(privateTextSafe(buildCaseSummary({ sources: MUTATION_SOURCES }, '2026-12-29'))).toBe(true);
  });
  it('rejects an event without a date or description', () => {
    expect(validateEvent(EMPTY_EVENT).valid).toBe(false);
  });

  it('accepts a complete, non-future event', () => {
    expect(validateEvent({ ...EMPTY_EVENT, date: '2024-01-12', description: 'Acknowledgement received' }).valid).toBe(true);
  });

  it('requires HTTPS source URLs and a review date', () => {
    expect(validateSource({ ...EMPTY_SOURCE, title: 'Rules', authority: 'Revenue office', jurisdiction: 'District', url: 'http://example.gov', verifiedOn: '2024-01-01' }).valid).toBe(false);
  });

  it('sorts events chronologically without mutating the input', () => {
    const events = [{ id: 'b', date: '2024-02-01' }, { id: 'a', date: '2024-01-01' }];
    expect(sortEvents(events).map((event) => event.id)).toEqual(['a', 'b']);
    expect(events[0].id).toBe('b');
  });

  it('marks sources older than the review window as stale', () => {
    expect(sourceIsStale({ verifiedOn: '2023-01-01' }, new Date('2024-01-01'))).toBe(true);
  });

  it('exports a clear empty-state summary without inventing details', () => {
    const summary = buildCaseSummary({ parcelLabel: '', jurisdiction: '', events: [], sources: [], notes: '' });
    expect(summary).toContain('No events recorded.');
    expect(summary).toContain('No sources recorded.');
    expect(summary).toContain('not a title opinion');
  });
});
