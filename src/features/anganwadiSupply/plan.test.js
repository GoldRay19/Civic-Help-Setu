import { it, expect } from 'vitest';
import { indexRecords, records, status, search } from './catalog';
import { blank, advice, validate, summary } from './plan';
const d = { ...blank, area: 'HP' };
it('separates service uncertainty, health routing and disputed reports', () => {
  expect(advice(d).join()).toContain('Confirm the service');
  const x = {
    ...d,
    service: 'Referral',
    source: 'Centre notice',
    date: '2025-01-01',
    scheduled: '2025-01-01',
    observed: 'Unavailable',
    account: 'Available',
  };
  expect(summary(x, ['citation'])).toMatch(
    /replacement date[^]*Accounts differ[^]*public health[^]*citation/,
  );
  expect(advice({ ...x, source: 'Conflicting notices' }).join()).not.toContain('replacement date');
  expect(
    advice({ ...x, service: 'Take-home ration', supply: 'Less than listed' }).join(),
  ).toContain('distribution list');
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
  expect(search(rows, 'HP', 'Report', 'awc')[0].url).toContain('dit.hp.gov.in');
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
