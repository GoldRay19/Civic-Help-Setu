import { it, expect } from 'vitest';
import { indexRecords, records, status, search } from './catalog';
import { blank, advice, validate, summary } from './plan';
const d = {
  ...blank,
  area: 'HP',
  date: '2025-01-02',
  day: 'Scheduled meal day',
  observed: 'No meal observed',
};
const tips = (patch) => advice({ ...d, ...patch }).join(' ');
it('distinguishes missing service, scheduled closures and conflicting accounts', () => {
  expect(tips({})).toContain('missing service');
  expect(tips({ school: 'Meal served' })).toContain('Accounts differ');
  expect(tips({ day: 'Holiday or no service scheduled' })).not.toContain('missing service');
  expect(tips({ observed: 'Unknown' })).toContain('No availability');
});
it('only compares a dated menu and flags hygiene and follow-up separately', () => {
  const menu = {
    menuDate: '2025-01-01',
    menuSource: 'School notice',
    observed: 'Meal served',
    expected: 'Rice',
    served: 'Roti',
  };
  expect(tips(menu)).toContain('Items differ');
  expect(tips({ ...menu, menuDate: '2025-01-03' })).toContain('conflict');
  expect(tips({ ...menu, served: 'Rice' })).toContain('selected item matches');
  expect(tips({ ...menu, change: 'School confirmed substitution' })).toContain(
    'reported substitution',
  );
  expect(
    tips({
      storage: 'Food appeared uncovered',
      raised: '2025-01-01',
      response: 'Concern observed again',
    }),
  ).toMatch(/without assigning blame.*dates conflict.*district/);
  expect(summary(d, ['source'])).toContain('unverified');
});
it('rejects identifying extensions, invalid dates, categories and versions', () => {
  expect(validate(d)).toBe('');
  for (const patch of [
    { area: 'ZZ' },
    { version: 2 },
    { date: '2025-02-29' },
    { reply: '2099-01-01' },
    { items: ['unknown'] },
    { name: 'child' },
    { request: 'accusation' },
  ])
    expect(validate({ ...d, ...patch })).toBeTruthy();
});
it('maps state authorities and rejects duplicate conflicts and invalid links', () => {
  const rows = indexRecords([...records, ...records]);
  expect(rows).toHaveLength(6);
  expect(search(rows, 'UP', 'Report', 'complaint')[0].url).toBe('https://jansunwai.up.nic.in/');
  expect(search(rows, 'HP', 'Report', 'meal')[0].url).toContain('mdmhp.nic.in');
  expect(search(rows, 'unavailable', '', '')).toEqual([]);
  for (const patch of [
    { title: '' },
    { area: 'UP' },
    { url: 'https://example.com' },
    { fact: 'conflict' },
    { checked: '2025-02-29' },
    { next: 'up-status' },
  ])
    expect(() => indexRecords([...records, { ...records[0], ...patch }])).toThrow();
  expect(status(records[0], 'approved', '2027-02-01')).toContain('Stale');
  expect(status(records[0], 'pending', records[0].checked)).toContain('Disputed');
  expect(status(records[0], null, records[0].checked)).toContain('unverified');
});

it('holds the menu comparison when service accounts disagree and flags inconsistent follow-up', () => {
  const data = {
    ...d,
    school: 'Meal served',
    menuDate: d.date,
    menuSource: 'School notice',
    expected: 'Rice',
    served: 'Rice',
    response: 'Acknowledged',
  };
  expect(advice(data).join(' ')).toMatch(/Confirm service.*Contact details conflict/);
  expect(advice(data).join(' ')).not.toContain('item matches');
});
