// @vitest-environment jsdom
import { it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Explorer from './Explorer';
import data from './data';
import { day, parse, matches, flags } from './model';
afterEach(cleanup);
const station = data[2];
const initial = {
  ...station.history[0],
  start: '2026-05-01',
  end: '2026-05-05',
  checked: '2026-05-01',
  hours: 'Example hours',
};
function open(load) {
  render(
    <MemoryRouter>
      <Explorer load={load} />
    </MemoryRouter>,
  );
}
it('rejects invalid dates, duplicate IDs and sources outside the jurisdiction', () => {
  expect(day('2024-02-29')).toBe(true);
  expect(day('2025-02-29')).toBe(false);
  expect(() => parse([...data, station])).toThrow();
  for (const patch of [
    { url: data[0].history[0].url },
    { designated: false },
    { end: '2026-04-30' },
    { checked: null },
    { hours: undefined },
  ])
    expect(() =>
      parse([{ ...station, history: [{ ...initial, ...patch }] }]),
    ).toThrow();
});
it('distinguishes overlapping ward labels by responsible authority', () => {
  const same = { ...station, ward: data[0].ward };
  const filters = { ward: same.ward, authority: 'Jammu Municipal Corporation' };
  expect(matches(same, filters)).toBe(true);
  expect(matches(data[0], filters)).toBe(false);
});
it('uses inclusive periods and expires on day seven', () => {
  expect(flags(station.kind, initial, '2026-05-05')).toEqual([]);
  expect(flags(station.kind, initial, '2026-05-06')).toContain('Period ended');
  expect(
    flags(station.kind, { ...initial, end: '2026-05-20' }, '2026-05-08'),
  ).toContain('Stale — verify again');
});
it('filters records and switches checklists and language', async () => {
  open();
  fireEvent.change(await screen.findByLabelText('City'), {
    target: { value: 'Jammu' },
  });
  expect(screen.getAllByRole('article')).toHaveLength(1);
  expect(screen.getByText(/Tawi Riverfront ·/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('District'), {
    target: { value: 'Dhenkanal, Odisha' },
  });
  expect(screen.getByText(/No matching/)).toBeTruthy();
  fireEvent.click(screen.getByText('Reset filters'));
  expect(screen.getByText(/Conflicting records/)).toBeTruthy();
  fireEvent.click(screen.getAllByRole('checkbox')[0]);
  fireEvent.change(screen.getByLabelText('Audience'), {
    target: { value: '1' },
  });
  expect(screen.getByText(/0 \/ 2/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Summary language'), {
    target: { value: '1' },
  });
  expect(screen.getByText('तैयारी कार्ड')).toBeTruthy();
});
it('retries a failed retrieval and suppresses hours after cancellation', async () => {
  open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValue([
        {
          ...station,
          history: [
            initial,
            { ...initial, end: '2026-06-01', state: 'amended' },
            { ...initial, state: 'cancelled' },
          ],
        },
      ]),
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  expect(await screen.findByText(/Service cancelled/)).toBeTruthy();
  expect(screen.getByText(/Earlier record · amended/)).toBeTruthy();
  expect(screen.queryByText(/Example hours/)).toBeNull();
});
it('disables unavailable citations', async () => {
  open(async () => [
    { ...station, history: [{ ...initial, state: 'unavailable' }] },
  ]);
  expect(await screen.findByText(/Source unavailable/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: initial.title })).toBeNull();
});
