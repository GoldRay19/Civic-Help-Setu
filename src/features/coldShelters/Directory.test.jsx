// @vitest-environment jsdom
import { it, expect, afterEach, vi } from 'vitest';
import {
  render,
  screen,
  cleanup,
  fireEvent,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Directory from './Directory';
import rows from './records';
import { day, parse, filter, status } from './model';
afterEach(cleanup);
const site = rows[0];
const opening = {
  ...site.history[0],
  type: 'opening',
  start: '2026-12-25',
  end: '2026-12-27',
};
const extension = {
  ...opening,
  type: 'extension',
  end: '2026-12-31',
  note: 'Test extension',
};
function open(load) {
  render(
    <MemoryRouter>
      <Directory load={load} />
    </MemoryRouter>,
  );
}
it('validates dates and inclusive end dates', () => {
  expect(day('2024-02-29')).toBe(true);
  expect(day('2025-02-29')).toBe(false);
  expect(status(opening, '2026-12-27')).toMatch(/Within/);
  expect(status(opening, '2026-12-28')).toMatch(/ended/);
  expect(status(extension, '2026-12-28')).toMatch(/Within/);
  expect(status(extension, '2027-01-02')).toMatch(/Stale/);
  expect(status({ ...opening, type: 'closure' }, '2026-12-27')).toMatch(
    /Closure/,
  );
});
it('rejects duplicates, invalid periods, cross-authority records and invalid sources', () => {
  expect(() => parse([site, site])).toThrow();
  expect(() => parse([site, { ...site, id: 'another' }])).toThrow();
  expect(() => parse([{ ...site, district: 'Chandigarh' }])).toThrow();
  for (const patch of [
    { end: '2025-02-01' },
    { url: 'https://example.org' },
    { checked: 'unknown' },
  ])
    expect(() =>
      parse([{ ...site, history: [{ ...opening, ...patch }] }]),
    ).toThrow();
  expect(filter(parse(rows), 'chd', 'North Delhi')).toEqual([]);
});
it('filters and prepares an unverified local report', async () => {
  open();
  await screen.findByText('4 listed locations');
  fireEvent.change(screen.getByLabelText('District'), {
    target: { value: 'Chandigarh' },
  });
  const card = within(screen.getAllByRole('article')[0]);
  fireEvent.click(card.getByText(/Report closure/));
  fireEvent.change(card.getByLabelText(/What did/), {
    target: { value: 'Entrance inaccessible' },
  });
  expect(card.getByText(/Community observation/)).toBeTruthy();
  expect(card.getByText(/Call Municipal/).getAttribute('href')).toBe(
    'tel:0172-2787200',
  );
  fireEvent.change(screen.getByLabelText('Directions'), {
    target: { value: 'hi' },
  });
  expect(card.getByRole('heading', { level: 2 }).lang).toBe('hi');
});
it('retries and shows the full revised schedule', async () => {
  open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValue([{ ...site, history: [opening, extension] }]),
  );
  fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Test extension')).toBeTruthy();
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
});
it('announces empty data', async () => {
  open(async () => []);
  expect(await screen.findByText(/No matching/)).toBeTruthy();
});
