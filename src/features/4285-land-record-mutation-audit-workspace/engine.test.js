import { describe, expect, it } from 'vitest';
import { EMPTY_EVENT, EMPTY_SOURCE, validateEvent, validateSource, sortEvents, sourceIsStale, buildCaseSummary } from './engine.js';

describe('land mutation audit helpers', () => {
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
