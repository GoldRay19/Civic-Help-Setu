import { it, expect } from 'vitest';
import { entry, followUp, recover, validate } from './history';
import { records, indexRecords, search, status, citation } from './catalog';
const rows = indexRecords(records);
const sample = rows.find((r) => r.id === 'tn-report');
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
it('matches city, category, authority and source id and warns on stale records', () => {
  expect(search(rows, 'TN', 'Report', 'chennai broken light')).toEqual([sample]);
  expect(search(rows, 'MH', 'Service level', 'mh-source pole')[0].url).toContain('mcgm.gov.in');
  expect(search(rows, 'XX', '', '')).toHaveLength(0);
  expect(status(sample, 'approved', '2027-05-20')).toContain('Stale');
  expect(status(sample, 'pending', sample.checked)).toContain('Disputed');
  expect(status(sample, null, sample.checked)).toContain('unverified');
  expect(citation(sample, 'Stale')).toContain(sample.url);
});
const first = {
  ...entry(),
  date: '2025-01-01T18:30',
  kind: 'Complaint lodged',
  category: 'Streetlight pole repair',
};
const record = {
  ...first,
  date: '2025-01-02T18:31',
  kind: 'Official repair record checked',
  proof: 'Municipal status record',
};
const later = { ...first, date: '2025-01-03T20:00', kind: 'Outage observed' };
it('compares IST timestamps and applies only the pole complaint reference', () => {
  expect(followUp([first], true, Date.parse('2025-01-02T13:00Z')).clock).toContain(
    'reference reached',
  );
  expect(followUp([first, record], true).clock).toContain('exceeds');
  expect(followUp([first, record], false).clock).toContain('No current');
  expect(followUp([{ ...first, category: 'Light out' }], true).clock).toContain('No current');
  expect(followUp(validate([later, first, record])).state).toBe('Repeat outage');
  expect(followUp([record, { ...later, date: record.date }]).state).toBe('Conflict');
  expect(followUp([later, { ...later, date: '2025-01-03T21:00' }]).days).toBe(1);
});
it('rejects duplicates, malformed dates, missing proof and invalid draft scope', () => {
  const d = { version: 1, area: 'TN', site: 'N', ward: 'A-2', note: '', entries: [first] };
  expect(recover(d).entries).toEqual([first]);
  for (const patch of [
    { version: 2 },
    { site: 'home' },
    { area: 'XX' },
    { ward: '1234567890' },
    { note: 'OTP 123456' },
    { entries: [first, first] },
    { entries: [{ ...record, proof: 'Dated note' }] },
    { entries: [{ ...first, date: '2025-02-29T11:00' }] },
  ])
    expect(() => recover({ ...d, ...patch })).toThrow();
});

it('stops on the first matching municipal repair time and resets for a new complaint', () => {
  const different = { ...record, category: 'Dark stretch' };
  const end = Date.parse('2025-01-04T13:00Z');
  expect(followUp([first, different], true, end).clock).toContain('category differs');
  expect(followUp([first, record, { ...record, date: later.date }], true, end).clock).toContain(
    '24 h 1 min',
  );
  expect(followUp([first, record, { ...first, date: later.date }], true, end).clock).toContain(
    'to now',
  );
});
