// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import OfficeHistory from './OfficeHistory';
import { validate, search, status } from './model';
import rows from './sources';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const now = Date.parse('2026-12-28');
it('validates public sources and dates', () => {
  expect(validate(rows)).toBe(rows);
  for (const patch of [
    { state: 'Maharashtra' },
    { history: [] },
    { fallback: null },
    { offices: [] },
    { history: [{ ...rows[0].history[0], date: '2019-02-30' }] },
  ])
    expect(() => validate([{ ...rows[0], ...patch }])).toThrow();
  expect(status(rows[0].fallback, now + 90 * 86400000)).toBe('stale');
});
it('combines historical names and jurisdiction filters', () => {
  expect(
    search(rows, ' Thane   VASAI ', 'Maharashtra', 'Revenue')[0].offices,
  ).toHaveLength(1);
  expect(search(rows, 'Thane', 'Tamil Nadu', '')).toEqual([]);
});
async function open(load) {
  render(<OfficeHistory load={load} />);
  fireEvent.click(screen.getByText('Explore boundary history'));
}
it('focuses search, preserves both dates and provides a fallback', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  await open();
  const field = await screen.findByRole('searchbox');
  expect(document.activeElement).toBe(field);
  fireEvent.change(field, { target: { value: 'Kancheepuram' } });
  expect(screen.getByText('2019-11-12')).toBeTruthy();
  expect(screen.getByText('2019-11-29')).toBeTruthy();
  expect(screen.getByText(/Dates differ/)).toBeTruthy();
  expect(screen.getByText(/District Collector ·/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Filter by department'), {
    target: { value: 'Municipal' },
  });
  expect(screen.getByRole('status').textContent).toMatch(/1 matching/);
  fireEvent.change(screen.getByLabelText('Filter by state'), {
    target: { value: 'Maharashtra' },
  });
  expect(screen.getByRole('status').textContent).toMatch(/No matching/);
  fireEvent.click(screen.getByText('Reset office search'));
  expect(screen.getByRole('status').textContent).toMatch(/5 matching/);
});
it('handles failure and empty sources then warns on stale and unavailable records', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  const [r] = rows;
  await open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          ...r,
          offices: [
            { ...r.offices[0], status: 'unavailable' },
            { ...r.offices[1], checked: '2025-01-01' },
          ],
        },
      ]),
  );
  fireEvent.click(await screen.findByText('Retry directory'));
  await screen.findByText(/No offices listed/);
  fireEvent.click(screen.getByText('Retry directory'));
  await screen.findByRole('searchbox');
  expect(screen.getByText(/· unavailable/)).toBeTruthy();
  expect(screen.getByText(/· stale/)).toBeTruthy();
  expect(screen.queryByText(r.offices[0].tip)).toBeNull();
  expect(screen.queryByRole('link', { name: /tahsildartambaram/ })).toBeNull();
});
