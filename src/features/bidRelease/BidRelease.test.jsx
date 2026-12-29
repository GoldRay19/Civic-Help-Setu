// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import BidRelease from './BidRelease';
import { review, timing } from './model';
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
it('uses only confirmed dates and changes days at India midnight', () => {
  const midnight = Date.parse('2026-12-27T18:30:00Z');
  expect(timing('')).toMatch(/No date/);
  expect(timing('2026-02-29')).toMatch(/calendar/);
  expect(timing('2026-12-28', midnight - 1)).toMatch(/ahead/);
  expect(timing('2026-12-28', midnight)).toMatch(/today/);
  expect(timing('2026-12-27', midnight)).toMatch(/passed/);
});
function start(load) {
  render(<BidRelease load={load} />);
  fireEvent.click(screen.getByText('Prepare a release enquiry'));
}
const choose = (value) =>
  fireEvent.change(screen.getByLabelText(/Issuing authority/), {
    target: { value },
  });
it('focuses the selector, tracks evidence and isolates departments', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  start();
  expect(await screen.findByRole('combobox')).toBe(document.activeElement);
  choose('central');
  const update = (name, value) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
  update('Bid outcome', 'technical');
  update('Security type', 'deposit');
  fireEvent.click(screen.getByLabelText(/First-stage result/));
  expect(screen.getByRole('status').textContent).toMatch(/1 of 4/);
  update(/Release date confirmed/, '2026-12-27');
  expect(screen.getByText(/date has passed/)).toBeTruthy();
  update('Security type', 'guarantee');
  expect(screen.getByRole('status').textContent).toMatch(/0 of 4/);
  expect(screen.getByLabelText(/Guarantee acknowledgement/)).toBeTruthy();
  update('Bid outcome', 'selected');
  expect(screen.getByLabelText(/performance security/)).toBeTruthy();
  update('Security type', 'declaration');
  expect(screen.queryByLabelText(/Release date confirmed/)).toBeNull();
  choose('ekm');
  expect(screen.getByLabelText('Bid outcome').value).toBe('');
  expect(screen.queryByText(/30 days/)).toBeNull();
  expect(screen.getByText(/Roads Division Ernakulam/)).toBeTruthy();
  choose('pune');
  expect(screen.queryByText(/Roads Division Ernakulam/)).toBeNull();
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
