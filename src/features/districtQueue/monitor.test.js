import { expect, it } from 'vitest';
import rows, { directory } from './catalog';
import {
  validate,
  sourceState,
  search,
  blank,
  addVisit,
  emptyVisit,
  describe,
  metrics,
  log,
  stage,
  safeWords,
  summary,
  tasks,
} from './monitor';
const now = '2026-12-25T12:00',
  today = now.slice(0, 10);
const visit = {
  ...emptyVisit(),
  date: '2026-12-24',
  slot: '09:00',
  arrived: '08:55',
  served: '09:05',
};
it('separates delays from walk-ins, late arrivals and cancellations', () => {
  const visits = [
    visit,
    { ...visit, served: '09:00' },
    { ...visit, slot: '' },
    { ...visit, slot: '08:50' },
    { ...emptyVisit(), outcome: 'Cancelled', slot: '08:00' },
  ];
  expect(metrics(visits)).toEqual([
    '4 booked records · 1 cancelled or rescheduled',
    '1 of 2 comparable visits started by the booked time',
    'Mean wait for service · 8.8 minutes across 4 served visits',
  ]);
  expect(describe(visit)).toContain('Wait 10 min');
  expect(metrics([]).join()).not.toContain('NaN');
});
it('orders observations, rejects duplicates and flags access barriers', () => {
  const d = addVisit(blank(), visit, now);
  expect(() => addVisit(d, visit, now)).toThrow();
  const other = addVisit(d, { ...visit, date: '2026-12-22', barrier: 'Seating unavailable' }, now);
  expect(other.visits[0].date).toBe('2026-12-22');
  expect(tasks(other).join()).toContain('accessible alternative');
});
it.each([
  { date: '2025-02-29' },
  { served: '08:30' },
  { served: '' },
  { arrived: '25:00' },
  { outcome: 'Cancelled', served: '', slot: '' },
  { date: today, served: '12:01' },
])('rejects inconsistent observation %o', (patch) => {
  expect(() => addVisit(blank(), { ...visit, ...patch }, now)).toThrow();
});
it('tracks notices without assuming approval and rejects out-of-order changes', () => {
  let d = blank();
  expect(() => log(d, 'Acknowledged', today, today)).toThrow();
  for (const action of [
    'Follow-up submitted',
    'Acknowledged',
    'Notice received',
    'Response supplied',
    'Reply received',
    'Further review requested',
  ])
    d = log(d, action, today, today);
  expect(stage(d)).toEqual('Further review requested');
  expect(tasks(d).join()).toContain('notice issuer');
  expect(() => log(d, 'Reminder sent', '2025-01-01', today)).toThrow();
});
it('filters by district and access and rejects duplicated IDs', () => {
  expect(search(rows, 'sas slot', '', 'Online slot booking')).toHaveLength(1);
  expect(search(rows, 'booking', 'Ludhiana', 'Online slot booking')).toHaveLength(0);
  expect(() => validate([...rows, rows[0]])).toThrow();
});
it('flags stale dates, invalid URLs and conflicting notices', () => {
  expect(sourceState(rows[0], today)).toBe('Source checked');
  expect(sourceState(rows[1], today)).toContain('Stale');
  expect(sourceState(rows[0], '2027-03-25')).toContain('Stale');
  expect(sourceState({ ...rows[0], checked: '' }, today)).toContain('Unverified');
  expect(sourceState(rows[0], today, 'Conflicting instructions')).toContain('Conflicting');
  expect(sourceState({ ...rows[0], url: 'https://example.org' }, today)).toContain('unavailable');
});
it('blocks identifiers and omits private text from exports', () => {
  for (const input of [
    '९८७६',
    'OTP here',
    'password',
    'user@example.com',
    '123456789012',
    'a'.repeat(181),
  ])
    expect(safeWords(input)).toBe(false);
  expect(safeWords('Ask about seating')).toBe(true);
  const out = summary(
    rows[0],
    { ...blank(), note: 'Private note', visits: [visit] },
    directory,
    today,
  );
  expect(out).not.toContain('Private note');
  expect(out).toContain(rows[0].url);
  expect(out).toContain('unverified');
});
