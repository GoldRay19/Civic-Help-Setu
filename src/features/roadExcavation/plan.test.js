import { it, expect } from 'vitest';
import { indexRecords, records, status, search } from './catalog';
import { blank, advice, validate, summary } from './plan';
const d = {
  ...blank,
  area: 'TN',
  reference: 'GCC/TEST-12',
  record: 'Published permit',
  scope: 'Same stretch',
  start: '2025-01-01',
  end: '2025-01-03',
  observed: '2025-01-04',
  phase: 'Excavation underway',
};
const result = (changes = {}) => advice({ ...d, ...changes }).join(' ');
it('only compares matching permits and separates restoration dates', () => {
  expect(result()).toMatch(/outside.*deadline unknown/);
  expect(result({ observed: d.end })).toContain('inside');
  expect(result({ record: 'Amended permit', end: d.observed })).toContain('inside');
  expect(result({ record: 'Not found' })).not.toContain('outside');
  expect(result({ scope: 'Different stretch' })).not.toContain('outside');
  expect(result({ start: d.observed })).toContain('conflict');
  expect(result({ utility: 'Water', seenUtility: 'Gas', barrier: 'Partial' })).toMatch(
    /differ.*barrier/,
  );
});
it('flags contradictory evidence and incomplete records', () => {
  const cert = {
    document: 'Restoration certificate',
    completed: d.end,
    due: d.start,
    surface: 'Open trench',
  };
  expect(result(cert)).toMatch(/deadline.*reinspection/);
  expect(result({ ...cert, completed: d.observed, due: d.observed })).toContain('on or before');
  expect(result({ document: 'Utility completion only' })).toContain('does not establish');
  expect(result({ owner: 'Municipality' })).toContain('municipal complaint');
  expect(summary(d, ['source'])).toContain('GCC/TEST-12');
});
it('rejects future observations, malformed data and personal identifiers', () => {
  expect(validate({ ...d, due: '2099-01-01' })).toBe('');
  for (const patch of [
    { version: 2 },
    { area: 'ZZ' },
    { area: ['TN'] },
    { observed: '2099-01-01' },
    { surface: null },
    { note: 'OTP 123456' },
    { end: '2025-02-29' },
    { items: ['unknown'] },
  ])
    expect(validate({ ...d, ...patch })).toBeTruthy();
});
it('maps permits to the right city and rejects invalid references', () => {
  const rows = indexRecords([...records, ...records]);
  expect(rows).toHaveLength(6);
  expect(search(rows, 'TN', 'Permit', 'road cut')[0].url).toContain('chennaicorporation.gov.in');
  expect(search(rows, 'MH', '', 'Mumbai').map((r) => r.id)).toEqual([
    'mh-permit',
    'mh-report',
    'mh-status',
  ]);
  expect(search(rows, 'unavailable', '', '')).toHaveLength(0);
  for (const patch of [
    { title: '' },
    { area: 'XX' },
    { url: 'https://example.com' },
    { next: 'mh-report' },
    { fact: 'Conflict' },
    { checked: '2026-02-29' },
  ])
    expect(() => indexRecords([...records, { ...records[0], ...patch }])).toThrow();
  expect(status(records[0], 'approved', '2027-05-25')).toContain('Stale');
  expect(status(records[0], undefined, records[0].checked)).toContain('unverified');
});

it('withholds conclusions when the recorded completion is impossible or unrelated', () => {
  const early = {
    document: 'Restoration certificate',
    completed: '2024-12-20',
    due: d.end,
    surface: 'Open trench',
  };
  expect(result(early)).toContain('precedes permit start');
  expect(result(early)).not.toMatch(/on or before|reinspection/);
  expect(result({ ...early, scope: 'Different stretch' })).not.toContain('reinspection');
});
