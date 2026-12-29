import { describe, expect, it } from 'vitest';
import { buildTimeline, emptyFilters, exportReport, search } from './timeline';
import { tenders } from './records';
import { restore, looksLikePdf } from './followUp.js';

const today = '2026-12-28';
const records = tenders.map(r => buildTimeline(r, today));
const original = tenders[0].events[0];
// Synthetic mutations of historical entries are test-only.
const sample = events => buildTimeline({ ...tenders[0], events }, today);

describe('document history', () => {
  it('orders versions, compares explicit predecessors across intervening amendments and preserves timestamps', () => {
    const timeline = sample([...tenders[0].events].reverse());
    expect(timeline.events.map(e => e.version)).toEqual([1,2,3,4,5,6,7]);
    expect(timeline.events[5].changes[0]).toEqual({
      key: 'closing', before: '2025-03-10 18:00', after: '2025-03-17 18:00',
    });
    expect(timeline.events[6].published).toBe('2025-06-03 12:54');
    expect(timeline.events[3].revisedBy).toBe(6);
    expect(timeline.status).toBe('Cancellation');
    expect(timeline.events[0].flags).toContain('Attachment unavailable in this index');
  });

  it('collapses identical notices and warns on differing copies and absent sources', () => {
    expect(sample([original, original]).events).toHaveLength(1);
    expect(sample([original, { ...original, title: 'Synthetic duplicate' }]).status).toBe('Needs review');
    expect(sample([null, { ...original, checked: null }, { ...original, url: 'https://example.org' }]).events).toEqual([]);
  });

  it('flags broken links between versions, inconsistent dates and changes after cancellation', () => {
    const amendment = tenders[0].events[1];
    expect(sample([amendment]).status).toBe('Needs review');
    expect(sample([{ ...original, fields: { closing: '2025-01-23 16:59' } }]).status).toBe('Needs review');
    expect(sample([{ ...original, published: '2025-02-29 15:00' }]).events).toHaveLength(0);
    const extra = { ...amendment, id: 'later', published: '2025-09-12', version: 8 };
    expect(sample([...tenders[0].events, extra]).status).toBe('Needs review');
  });

  it('marks missing originals, stale sources and unknown outcomes without guessing dates', () => {
    expect(records[2].warnings).toContain('Original notice unavailable.');
    expect(records[1].status).toBe('Outcome unknown');
    expect(records[1].events[0].published).toBeUndefined();
    expect(buildTimeline(tenders[1], '2027-03-28').events[0].flags).toContain('Stale source');
    expect(() => buildTimeline({ ...tenders[0], agency: 'unknown' }, today)).toThrow();
  });

  it('combines scope, dates, status and plain terms on the same notice', () => {
    const filter = { ...emptyFilters, query: 'radar extra time', from: '2025-03-10', until: '2025-03-10',
      type: 'extension', locality: 'New Delhi', agency: 'imd', area: 'Central government', status: 'Cancellation' };
    expect(search(records, filter)[0].hits).toEqual(['imd-extension-4']);
    expect(search(records, { ...filter, area: 'Assam' })).toEqual([]);
    expect(search(records, { ...emptyFilters, query: 'blackout' })[0].id).toBe('assam-millet');
  });

  it('exports full public methodology and contact caveats without local state', () => {
    const report = exportReport({ ...records[1], note: 'synthetic secret' }, today);
    expect(report).toContain('Methodology');
    expect(report).toContain('Clause 12(a)');
    expect(report).not.toContain('synthetic secret');
    expect(exportReport(records[0], today)).toContain('changed from 2025-02-17 17:00');
  });

  it('validates local reminders and rejects unsupported, oversized or unreadable files', async () => {
    const value = { schema: 1, done: [true, false, false], reminder: '2028-02-29' };
    expect(restore(JSON.stringify(value)).reminder).toBe(value.reminder);
    expect(() => restore(JSON.stringify({ ...value, reminder: '2027-02-29' }))).toThrow();
    const fake = new File(['<html>not a document</html>'], 'fake.pdf', { type: 'application/pdf' });
    expect(await looksLikePdf(fake)).toBe(false);
    expect(await looksLikePdf({ type: 'application/pdf', name: 'test.pdf', size: 6000000 })).toBe(false);
    expect(await looksLikePdf({ type: 'application/pdf', name: 'test.pdf', size: 512 })).toBe(false);
  });
});
