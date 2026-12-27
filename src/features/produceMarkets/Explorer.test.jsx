// @vitest-environment jsdom
import { it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Explorer from './Explorer';
import data from './data';
import { age, parse, day, comparable, filter, csv, disclosure } from './model';
afterEach(cleanup);
function open(load) {
  render(
    <MemoryRouter>
      <Explorer load={load} />
    </MemoryRouter>,
  );
}
const row = data.rows[0];
it('rejects duplicate markets, repeated observations, inconsistent units and impossible quantities', () => {
  expect(() =>
    parse({
      ...data,
      markets: { ...data.markets, alias: data.markets.gangtok },
    }),
  ).toThrow();
  expect(() => parse({ ...data, rows: [row, row] })).toThrow();
  for (const change of [
    { market: 'missing' },
    { unit: 'INR/t' },
    { arrived: 0, sold: 3 },
    { price: -1 },
    { date: '2026-02-29' },
    { source: 'small' },
  ])
    expect(() => parse({ ...data, rows: [{ ...row, ...change }] })).toThrow();
});
it('uses actual calendar days and marks a price historical the next day', () => {
  expect(day('2024-02-29')).toBe(true);
  expect(day('2023-02-29')).toBe(false);
  expect(age(row, row.date)).toMatch(/Dated/);
  expect(age(row, '2026-12-11')).toMatch(/stale/);
});
it('requires equivalent grades, dates, bases, commodities and units', () => {
  const { rows, sources } = parse(data);
  const [a, b] = filter(rows, {
    district: 'Gangtok, Sikkim',
    date: row.date,
    grade: row.grade,
  });
  expect(comparable(a, b)).toBe(true);
  for (const patch of [
    { unit: 'INR/t' },
    { grade: null },
    { date: '2026-12-03' },
    { grade: 'Chotadana' },
    { status: 'conflicting' },
    { basis: 'sale' },
    { commodity: 'Other' },
  ])
    expect(comparable(a, { ...b, ...patch })).toBe(false);
  const table = csv([a], sources);
  expect(table).toContain('Unreported');
  expect(table).toContain(sources.large.url);
});
it('compares matching markets, downloads only filtered data and handles empty filters', async () => {
  open();
  fireEvent.change(await screen.findByLabelText('Market date'), {
    target: { value: row.date },
  });
  fireEvent.change(screen.getByLabelText('Grade or type'), {
    target: { value: 'Badadana' },
  });
  expect(screen.getByText(/difference ₹75.00/)).toBeTruthy();
  expect(
    decodeURIComponent(screen.getByText(/Download filtered/).href),
  ).not.toContain('Chotadana');
  fireEvent.change(screen.getByLabelText('District'), {
    target: { value: 'Idukki, Kerala' },
  });
  expect(screen.getByText(/No matching/)).toBeTruthy();
  fireEvent.click(screen.getByText('Reset filters'));
  expect(screen.getByText('69288.5')).toBeTruthy();
});
it('recovers after failure and compares only the corrected record', async () => {
  open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValue({
        ...data,
        rows: [
          row,
          { ...row, version: 2, status: 'corrected', price: 1470 },
          data.rows[2],
        ],
      }),
  );
  fireEvent.click(await screen.findByText('Retry'));
  expect(await screen.findByText(/difference ₹70.00/)).toBeTruthy();
  expect(screen.getByText(/superseded/)).toBeTruthy();
});
it('warns about unavailable reports', async () => {
  open(async () => ({ ...data, rows: [{ ...row, status: 'unavailable' }] }));
  expect(await screen.findByText('Source unavailable')).toBeTruthy();
  expect(screen.queryByRole('meter')).toBeNull();
});

it('only labels a delayed publication with a documented expected date', () => {
  const source = { published: '2026-12-12', checked: '2026-12-27' };
  expect(disclosure(row, source)).toBe('Publication recorded');
  expect(disclosure({ ...row, expected: '2026-12-11' }, source)).toMatch(
    /after expected/,
  );
  expect(disclosure(row, { ...source, published: null })).toMatch(/unknown/);
});
