// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import MineralGuide from './MineralGuide';
import { directory, areas, tasks } from './model';
import rows from './sources';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const now = Date.parse('2026-12-28');
it('keeps district contacts separate for every service', () => {
  for (const [state, ds] of Object.entries(areas))
    for (const district of ds)
      for (const task of Object.keys(tasks)) {
        const list = directory(rows, state, district, task, now);
        expect(list.every((r) => !r.problem && r.state === state)).toBe(true);
        expect(
          list.filter((r) => r.kind === 'office').map((r) => r.district),
        ).toEqual([district]);
        expect(list.some((r) => r.kind === task)).toBe(true);
      }
  expect(directory(rows, 'Kerala', 'Ajmer', 'report')).toEqual([]);
});
it('rejects malformed dates and wrong authorities and expires at 90 days', () => {
  const check = (patch, days = 0) =>
    directory(
      [{ ...rows[0], ...patch }],
      'Kerala',
      'Kollam',
      'receipt',
      now + days * 86400000,
    )[0];
  expect(check({}, 89).problem).toBe('');
  expect(check({}, 90).problem).toMatch(/Stale/);
  expect(check({ checked: '2026-02-30' }).problem).toBeTruthy();
  expect(check({ url: 'https://mines.rajasthan.gov.in/' }).url).toBeUndefined();
});
const choose = (name, value) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });
async function start(load) {
  render(<MineralGuide load={load} />);
  fireEvent.click(screen.getByText('Open district directory'));
}
it('focuses state, guides comparison and clears observations on district change', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  await start();
  expect(await screen.findByLabelText('State')).toBe(document.activeElement);
  choose('State', 'Kerala');
  choose('District', 'Kollam');
  choose('Service', 'permit');
  expect(screen.getByText(/printed ePass/)).toBeTruthy();
  choose(/Your comparison/, 'missing');
  expect(screen.getByText(/does not prove/)).toBeTruthy();
  choose('District', 'Ernakulam');
  expect(screen.getByLabelText(/Your comparison/).value).toBe('');
  choose('State', 'Rajasthan');
  expect(screen.queryByText(/printed ePass/)).toBeNull();
  choose('District', 'Dausa');
  choose('Service', 'report');
  expect(screen.getByText(/Use Rajasthan Sampark/)).toBeTruthy();
  choose('District', 'other');
  expect(screen.getByRole('status').textContent).toMatch(/No verified/);
});
it('recovers from failure and empty data and hides unavailable guidance', async () => {
  await start(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ ...rows[0], status: 'unavailable' }]),
  );
  fireEvent.click(await screen.findByText('Retry directory'));
  fireEvent.click(
    await screen
      .findByText(/No records available/)
      .then(() => screen.getByText('Retry directory')),
  );
  await screen.findByLabelText('State');
  choose('State', 'Kerala');
  choose('District', 'Kollam');
  expect(screen.getByRole('alert').textContent).toMatch(/unavailable/);
  expect(screen.queryByRole('link')).toBeNull();
  expect(screen.queryByText(rows[0].summary)).toBeNull();
});
