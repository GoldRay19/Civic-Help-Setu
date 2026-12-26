// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Explorer from './Explorer';
import data from './records';
import { day, parse, stale, matches } from './model';
afterEach(cleanup);
const base = {
  ...data[2],
  area: 'ML-EKH',
  schoolId: 'A',
  schoolName: 'Example School',
};
const update = {
  ...base,
  status: 'cancelled',
  published: '2022-06-18',
  version: 2,
};
function open(load) {
  render(
    <MemoryRouter>
      <Explorer load={load} />
    </MemoryRouter>,
  );
}
describe('school notices', () => {
  it('keeps same-name schools separate and preserves later amendments', () => {
    const rows = parse([
      base,
      update,
      { ...base, id: 'other', schoolId: 'B', area: 'ML-WGH' },
    ]);
    const result = rows.filter((r) =>
      matches(r, {
        district: 'ML-EKH',
        from: base.published,
        to: base.published,
      }),
    );
    expect(result.map((r) => r.status)).toEqual(['cancelled']);
    expect(matches(parse(data)[0], { district: 'ML-EKH' })).toBe(false);
  });
  it('validates dates, expiry, geography and versions', () => {
    expect(day('2024-02-29')).toBe(true);
    expect(day('2023-02-29')).toBe(false);
    for (const patch of [
      { area: 'x' },
      { checked: 'yesterday' },
      { url: 'https://invalid.example/' },
      { published: '2022-02-30' },
      { summary: [] },
    ])
      expect(() => parse([{ ...base, ...patch }])).toThrow();
    expect(() => parse([base, base])).toThrow();
    expect(() => parse([base, { ...update, area: 'ML-WGH' }])).toThrow();
    const end = Date.parse(base.checked) + 30 * 86400000;
    expect(stale(base, end - 1)).toBe(false);
    expect(stale(base, end)).toBe(true);
  });
  it('filters real records and flags unsupported forwards', async () => {
    open();
    fireEvent.change(await screen.findByLabelText('District'), {
      target: { value: 'ML-EKH' },
    });
    expect(screen.queryByText(/Reopening ·/)).toBeNull();
    expect(screen.getByText(/Closure ·/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('checkbox')[0]);
    fireEvent.change(screen.getByLabelText('Message format'), {
      target: { value: 'Social post' },
    });
    expect(screen.getByText(/Social post unverified/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Summary language'), {
      target: { value: '1' },
    });
    expect(screen.getByText(/बारिश/).lang).toBe('hi');
  });
  it('recovers after failure and shows cancelled revisions', async () => {
    open(
      vi.fn().mockRejectedValueOnce(Error()).mockResolvedValue([base, update]),
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/Version 2 · cancelled/)).toBeTruthy();
    expect(screen.getByText(/earlier version/)).toBeTruthy();
  });
  it('handles empty indexes', async () => {
    open(async () => []);
    expect(await screen.findByText(/No matching/)).toBeTruthy();
  });
});
it('warns about unavailable and conflicting sources without linking broken versions', async () => {
  open(async () => [
    { ...base, status: 'conflicting' },
    { ...update, status: 'unavailable', checked: '2022-06-19T12:00:00Z' },
  ]);
  expect(await screen.findByText(/Version 2 · unavailable/)).toBeTruthy();
  expect(screen.getByText(/Version 1 · conflicting/)).toBeTruthy();
  expect(screen.queryByText(/Read source .* v2/)).toBeNull();
  expect(screen.getAllByText(/Stale or inconsistent/).length).toBeGreaterThan(
    0,
  );
});
