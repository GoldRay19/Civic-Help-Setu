import { describe, it, expect } from 'vitest';
import { records, indexRecords, search, status, validDate, citation } from './catalog';
const rows = indexRecords(records);
const sample = rows[0];
describe('worker support catalogue', () => {
  it('replays imports without duplicates and rejects conflicting copies', () => {
    expect(indexRecords([...rows, ...rows])).toEqual(rows);
    expect(() => indexRecords([...rows, { ...sample, title: 'changed' }])).toThrow(/Conflicting/);
  });
  it.each([
    { id: '' },
    { url: 'http://labour.delhi.gov.in' },
    { url: 'https://example.org' },
    { checked: '2026-02-29' },
    { authority: null },
    { topic: 'Other' },
    { published: '2027-02-01' },
    { area: 'XX' },
    { days: -1 },
    { version: 2 },
  ])('rejects invalid fields %o', (delta) =>
    expect(() => indexRecords([{ ...sample, ...delta }])).toThrow(),
  );
  it('routes by work location and matches across words', () => {
    expect(search(rows, 'DL', 'Wages', 'unpaid delhi').map((r) => r.id)).toEqual(['dl-wages']);
    expect(search(rows, 'MH', 'Wages', 'Mumbai')).toHaveLength(1);
    expect(search(rows, 'IN', 'Wages', '')).toEqual([]);
    expect(search(rows, 'DL', '', 'in-legal')[0].authority).toContain('NALSA');
  });
  it('expires at the boundary and fails closed', () => {
    expect(status(sample, 'approved', '2027-01-23')).toBe('Source checked');
    expect(status(sample, 'approved', '2027-01-24')).toContain('Stale');
    expect(status(sample, undefined, sample.checked)).toContain('unverified');
    expect(status(sample, 'approved', '2026-01-01')).toContain('Unverified');
    expect(validDate('2025-04-31')).toBe(false);
    expect(citation(sample, 'pending')).toContain(sample.url);
  });
});
it('matches familiar wage phrases only within the chosen area', () => {
  expect(search(rows, 'MH', '', 'I have not been paid').map((r) => r.id)).toEqual([
    'mh-domestic-worker-wage-history',
    'mh-wages',
  ]);
  expect(search(rows, 'IN', '', 'sign up').map((r) => r.id)).toEqual(['in-eshram']);
});

it('shows wage source occupation, jurisdiction, notice dates and explicit applicability gaps', () => {
  const delhi = rows.find((row) => row.id === 'dl-minimum-wage-order');
  const maharashtra = rows.find((row) => row.id === 'mh-domestic-worker-wage-history');

  expect(delhi.area).toBe('DL');
  expect(delhi.wageDetails).toMatchObject({
    noticeDate: '2025-04-15',
    effectiveFrom: '2025-04-01',
    applicability: 'unconfirmed',
  });
  expect(delhi.wageDetails.occupationScope).toContain('not confirmed');
  expect(citation(delhi, 'unverified')).toContain('Effective from 2025-04-01');

  expect(maharashtra.area).toBe('MH');
  expect(maharashtra.wageDetails).toMatchObject({
    noticeDate: '2011-12-30',
    effectiveFrom: null,
    applicability: 'historical_reference',
  });
  expect(search(rows, 'IN', 'Wages', '')).toEqual([]);
});

it('keeps dated wage-notice records as distinct source versions rather than replacing history', () => {
  const historical = rows.find((row) => row.id === 'mh-domestic-worker-wage-history');
  const laterFixture = {
    ...historical,
    id: 'mh-domestic-worker-wage-example',
    title: 'Synthetic later wage notice fixture (test only)',
    published: '2025-06-01',
    tip: 'Test fixture only; not an official notice or a current wage claim.',
    wageDetails: {
      ...historical.wageDetails,
      noticeDate: '2025-06-01',
      applicability: 'unconfirmed',
    },
  };
  const versions = indexRecords([...rows, laterFixture]).filter(
    (row) => row.area === 'MH' && row.wageDetails,
  );

  expect(versions.map((row) => row.wageDetails.noticeDate).sort()).toEqual([
    '2011-12-30',
    '2025-06-01',
  ]);
  expect(versions.map((row) => row.id)).toContain('mh-domestic-worker-wage-history');
});

it('treats a changed wage-notice source under an existing id as a conflict and expires it by check date', () => {
  const delhi = rows.find((row) => row.id === 'dl-minimum-wage-order');
  expect(() =>
    indexRecords([
      ...rows,
      { ...delhi, wageDetails: { ...delhi.wageDetails, effectiveFrom: '2025-04-02' } },
    ]),
  ).toThrow(/Conflicting/);
  expect(status(delhi, 'approved', '2027-01-24')).toContain('Stale');
});
