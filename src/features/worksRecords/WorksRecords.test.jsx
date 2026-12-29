// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import WorksRecords from './WorksRecords';
import { review, compare } from './model';
import rows from './sources';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const now = Date.parse('2026-12-28');
it('validates jurisdiction, URLs and verification dates', () => {
  for (const row of rows) expect(review(row, now)).toBe('');
  const check = (patch) => review({ ...rows[0], ...patch }, now);
  expect(check({ area: 'pune' })).toMatch(/Invalid/);
  expect(check({ url: 'bad' })).toMatch(/Invalid/);
  expect(check({ checked: '2026-02-30' })).toMatch(/Invalid/);
  expect(review(rows[0], now + 90 * 86400000)).toMatch(/Stale/);
});
it('distinguishes missing values, zero, invalid and fractional quantities', () => {
  expect(compare('1', '')).toMatch(/both/);
  expect(compare('1', '0')).toMatch(/1 below/);
  expect(compare('1', '-1')).toMatch(/positive/);
  expect(compare('1.1', '1.2')).toMatch(/0.1 above/);
  expect(compare('1', '1')).toMatch(/match/);
});
function start(load) {
  render(<WorksRecords load={load} />);
  fireEvent.click(screen.getByText('Find works records'));
}
const choose = (value) =>
  fireEvent.change(screen.getByLabelText(/Issuing authority/), {
    target: { value },
  });
it('focuses the selector, compares records and isolates departments', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  start();
  expect(await screen.findByRole('combobox')).toBe(document.activeElement);
  choose('ekm');
  expect(screen.getByText(/Roads Division Ernakulam/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Approved quantity'), {
    target: { value: '100' },
  });
  fireEvent.change(screen.getByLabelText('Reported completed quantity'), {
    target: { value: '90' },
  });
  expect(screen.getByRole('status').textContent).toMatch(/10 below/);
  choose('pune');
  expect(screen.getByLabelText('Approved quantity').value).toBe('');
  expect(screen.queryByText(/Roads Division Ernakulam/)).toBeNull();
  expect(screen.getByText(/Public Authorities Accessible/)).toBeTruthy();
  choose('other');
  expect(screen.getByRole('status').textContent).toMatch(/No sources/);
});
it('recovers from failure and empty data, suppressing unavailable or stale instructions', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  start(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { ...rows[0], status: 'unavailable' },
        { ...rows[1], checked: '2025-01-01' },
      ]),
  );
  fireEvent.click(await screen.findByText('Retry sources'));
  await screen.findByText(/No sources listed/);
  fireEvent.click(screen.getByText('Retry sources'));
  await screen.findByRole('combobox');
  choose('central');
  expect(screen.getAllByRole('alert')).toHaveLength(2);
  expect(screen.queryByText(rows[0].step)).toBeNull();
  expect(screen.queryByText(rows[1].step)).toBeNull();
});
