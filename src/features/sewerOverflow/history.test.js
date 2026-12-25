import { it, expect } from 'vitest';
import { entry, coarseTag, routeTopic, followUp, recover, summary, validate } from './history';
import { records, indexRecords, search, status, citation } from './catalog';
const rows = indexRecords(records);
const sample = rows.find((r) => r.id === 'dl-report');
it('deduplicates identical imports and rejects conflicts', () => {
  expect(indexRecords([...rows, ...rows])).toEqual(rows);
  expect(() => indexRecords([...rows, { ...sample, title: 'Other' }])).toThrow(/Conflicting/);
});
it.each([
  { id: '' },
  { url: 'http://erp.chennaicorporation.gov.in' },
  { url: 'https://example.com' },
  { checked: '2026-02-29' },
  { authority: undefined },
  { published: '2027-01-01' },
  { area: 'XX' },
  { topic: 'Fake' },
  { days: -1 },
  { version: 2 },
  { next: 'missing' },
  { next: 'mh-status' },
])('rejects invalid sources %o', (change) => {
  expect(() => indexRecords(rows.map((r) => (r === sample ? { ...r, ...change } : r)))).toThrow();
});
it('routes reports and filters by authority, issue and jurisdiction', () => {
  expect(search(rows, 'DL', 'Report', 'delhi backup')).toEqual([sample]);
  expect(search(rows, 'MH', 'Pollution', 'industrial')[0].url).toContain('mpcb.gov.in');
  expect(search(rows, 'unknown', '', '')).toEqual([]);
  expect(routeTopic('Suspected wastewater discharge', [])).toBe('Pollution');
  expect(
    routeTopic('Sewer overflow', [{ kind: 'Complaint lodged', category: 'Sewer overflow' }]),
  ).toBe('Follow-up');
  expect(status(sample, 'approved', '2027-04-01')).toContain('Stale');
  expect(status(sample, 'pending', sample.checked)).toContain('Disputed');
  expect(status(sample, null, sample.checked)).toContain('unverified');
  expect(citation(sample, 'Stale')).toContain(sample.url);
});
const first = { ...entry(), date: '2025-01-01' };
const closure = {
  ...first,
  date: '2025-01-02',
  kind: 'Closure record checked',
  proof: 'Municipal reply',
};
const later = { ...first, date: '2025-01-03' };
it('distinguishes a closure record from later recurrence or a conflicting observation', () => {
  expect(followUp([first, closure]).advice).toContain('document');
  expect(followUp([later, closure, first]).advice).toContain('Repeat incident');
  expect(followUp([closure, { ...first, date: closure.date }]).advice).toContain('conflict');
  expect(followUp([first, { ...first, category: 'Sewer backup' }]).days).toBe(1);
  expect(() => validate([{ ...closure, proof: 'Dated note' }])).toThrow();
  expect(() => validate([first, first])).toThrow();
});
it('rounds opt-in coordinates and rejects precision, invalid dates and sensitive drafts', () => {
  const tag = coarseTag(28.61397, 77.20901);
  expect(tag).toEqual([28.61, 77.21]);
  const d = { version: 1, area: 'DL', site: 'Site A', entries: [first], note: '', tag };
  expect(summary(recover(d), ['source'])).toContain('28.61, 77.21');
  expect(() => coarseTag(91, 0)).toThrow();
  for (const patch of [
    { version: 2 },
    { area: 'ZZ' },
    { tag: [12.345, 77] },
    { tag: [null, 77] },
    { note: 'OTP 123456' },
    { entries: [{ ...first, date: '2025-02-29' }] },
  ])
    expect(() => recover({ ...d, ...patch })).toThrow();
});
