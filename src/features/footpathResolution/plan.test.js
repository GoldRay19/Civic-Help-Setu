import { it, expect } from 'vitest';
import { indexRecords, records, status, search } from './catalog';
import { blank, advice, checks, validate, summary } from './plan';
const d = {
  ...blank,
  area: 'TN',
  bc: 'Blocked ramp',
  ae: 'Passage observed',
  ed: 'Passage observed',
  checks,
};
it('keeps blocked and unchecked alternatives out of candidate routes', () => {
  expect(advice(d).join(' ')).toMatch(/B → C.*Candidate detour/);
  expect(advice({ ...d, ed: 'Steps' }).join(' ')).toContain('interrupted');
  expect(advice({ ...d, checks: [] }).join(' ')).toContain('incomplete');
  expect(summary(d, ['source'])).toContain('B → C · Blocked ramp');
});
it('separates owners and flags conflicting dates and unresolved closures', () => {
  const city = {
    ...d,
    owner: 'Municipality',
    observed: '2025-02-01',
    reported: '2025-01-01',
    progress: 'Still blocked on revisit',
  };
  expect(advice(city).join(' ')).toMatch(/Conflicting.*reinspection.*Revisit/);
  expect(advice({ ...city, progress: 'Closure reported' }).join(' ')).toContain(
    'fresh observation',
  );
  expect(advice({ ...city, owner: 'Campus or institution' }).join(' ')).toContain('facilities');
});
it('validates imports including private identifiers', () => {
  expect(validate(d)).toBe('');
  for (const patch of [
    { version: 2 },
    { area: 'ZZ' },
    { area: ['TN'] },
    { ae: null },
    { note: 'OTP 123456' },
    { observed: '2025-02-29' },
    { checks: ['unknown'] },
  ])
    expect(validate({ ...d, ...patch })).toBeTruthy();
});
it('maps official hosts and follows jurisdiction references', () => {
  const rows = indexRecords([...records, ...records]);
  expect(rows).toHaveLength(4);
  expect(search(rows, 'TN', 'Report', 'blocked ramp')[0].url).toContain(
    'erp.chennaicorporation.gov.in',
  );
  expect(search(rows, 'MH', '', 'Mumbai').map((r) => r.id)).toEqual(['mh-report', 'mh-status']);
  expect(search(rows, 'unavailable', '', '')).toHaveLength(0);
  for (const patch of [
    { title: '' },
    { area: 'XX' },
    { url: 'https://example.com' },
    { next: 'mh-status' },
    { fact: 'Conflict' },
    { checked: '2026-02-29' },
  ])
    expect(() => indexRecords([...records, { ...records[0], ...patch }])).toThrow();
  expect(status(records[0], 'approved', '2027-02-25')).toContain('Stale');
  expect(status(records[0], undefined, records[0].checked)).toContain('unverified');
});
