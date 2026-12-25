import { it, expect } from 'vitest';
import { records, indexRecords, status, search } from './catalog';
import { blank, fields, advice, validate, explain, summary } from './plan';
const d = {
  ...blank,
  area: 'DL',
  reference: 'DJB/TEST-1',
  parameter: fields.parameter[1],
  unit: 'mg/L',
  reading: '<0.1',
  result: 'Below reporting limit',
};
const tips = (patch) => advice({ ...d, ...patch }, true).join(' ');
it('preserves reporting qualifiers without diagnosing or deriving an advisory', () => {
  expect(explain(d)).toContain('Unit differs');
  expect(summary(d, ['source'])).toContain('<0.1');
  expect(tips({})).toMatch(/not zero.*No instruction/);
  expect(tips({ published: '2025-01-01', collected: '2025-01-02' })).toContain('predates');
  expect(tips({ scope: 'Area summary only' })).toContain('Location not matched');
  expect(tips({ result: 'Pending' })).toContain('conflicting result');
});
it('requires a current dated advisory and distinguishes its type', () => {
  const n = { coverage: 'Current notice for this supply', issued: '2025-01-02' };
  expect(tips({ ...n, notice: 'Do not drink' })).toContain('Do not substitute boiling');
  expect(tips({ ...n, notice: 'Do not use' })).toContain('Avoid all');
  expect(tips({ ...n, notice: 'Boil water' })).toContain('does not remove');
  expect(tips({ ...n, notice: 'Lifting notice' })).toContain('cannot lift');
  expect(tips({ notice: 'Do not use' })).not.toContain('Avoid all');
  expect(tips({ notice: 'Conflicting notices' })).toContain('issuing authority');
});
it('validates draft shape and dates', () => {
  expect(validate(d)).toBe('');
  for (const patch of [
    { area: 'XX' },
    { version: 2 },
    { owner: 'Fake' },
    { issued: '2099-01-01' },
    { published: '2025-02-29' },
    { reading: 'NaN' },
    { note: 'OTP 123456' },
    { items: ['Other'] },
  ])
    expect(validate({ ...d, ...patch })).toBeTruthy();
});
it('maps sources, rejects broken references and flags stale information', () => {
  const rows = indexRecords([...records, ...records]);
  expect(rows).toHaveLength(10);
  expect(search(rows, 'DL', 'Records', 'delhi test')[0].url).toContain(
    'delhijalboard.delhi.gov.in',
  );
  expect(search(rows, 'MH', 'Report', 'complaint')[0].url).toContain('mcgm.gov.in');
  expect(search(rows, 'unavailable', '', '')).toHaveLength(0);
  for (const patch of [
    { title: '' },
    { checked: '2025-02-29' },
    { authority: 'Wrong' },
    { area: 'XX' },
    { url: 'https://example.com' },
    { next: 'mh-report' },
    { fact: 'conflict' },
  ])
    expect(() => indexRecords([...records, { ...records[0], ...patch }])).toThrow();
  expect(status(records[0], 'approved', '2027-03-01')).toContain('Stale');
  expect(status(records[0], 'pending', records[0].checked)).toContain('Disputed');
  expect(status(records[0], null, records[0].checked)).toContain('unverified');
});

it('withholds specific advisory explanations without a current source review', () => {
  const data = {
    ...d,
    notice: 'Do not use',
    coverage: 'Current notice for this supply',
    issued: '2025-02-01',
  };
  expect(summary(data, [], false)).toContain('guidance is unverified');
  expect(summary(data, [], false)).not.toContain('Avoid all tap');
  expect(summary(data, [], true)).toContain('Avoid all tap');
});
