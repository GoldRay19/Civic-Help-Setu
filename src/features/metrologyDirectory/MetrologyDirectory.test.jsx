// @vitest-environment jsdom
import { it, expect, vi, afterEach, beforeEach } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  within,
  cleanup,
} from '@testing-library/react';
import Workspace from '../../pages/WeighbridgeMeasurementGuidePage';
import MetrologyDirectory from './MetrologyDirectory';
import { directory } from './model';
import sources from './sources';
const now = Date.parse('2026-12-28');
beforeEach(() => vi.spyOn(Date, 'now').mockReturnValue(now));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
it('keeps district, state and service boundaries separate', () => {
  const list = directory(sources, 'Goa', 'South Goa', 'verification');
  expect(
    list.every(
      (r) => !r.problem && r.state === 'Goa' && r.district !== 'North Goa',
    ),
  ).toBe(true);
  expect(list.map((r) => r.kind)).toEqual([
    'office',
    'verify',
    'validity',
    'fee',
  ]);
  expect(() => directory(sources, 'Goa', 'Wayanad', 'camps')).toThrow();
  expect(
    directory(sources, 'Kerala', 'Ernakulam', 'camps').some(
      (r) => r.kind === 'camp',
    ),
  ).toBe(false);
});
it('recognizes expiry at Indian midnight and withholds stale or invalid records', () => {
  const camp = {
    ...sources.find((r) => r.kind === 'camp'),
    date: '2026-12-28',
  };
  const check = (patch, time = now) =>
    directory([{ ...camp, ...patch }], 'Kerala', 'Wayanad', 'camps', time)[0];
  expect(check({}, Date.parse('2026-12-28T18:29Z')).past).toBe(false);
  expect(check({}, Date.parse('2026-12-28T18:30Z')).past).toBe(true);
  expect(check({}, now + 7 * 86400000).problem).toMatch(/overdue/);
  for (const patch of [
    { date: '2026-02-30' },
    { url: 'https://example.org' },
    { time: '29:00' },
    { status: 'cancelled' },
    { status: 'unavailable' },
    { checked: '2027-01-01' },
  ])
    expect(check(patch).problem).toBeTruthy();
});
it('excludes expired licences from current providers', () => {
  const provider = {
    ...sources[0],
    kind: 'provider',
    title: 'Fictional example',
    expires: '2026-12-27',
  };
  expect(
    directory([provider], 'Goa', 'North Goa', 'repair')[0].problem,
  ).toMatch(/expired/);
});
it('opens in the existing guide, focuses state and announces schedule gaps', async () => {
  render(<Workspace />);
  const ui = within(screen.getByRole('region', { name: /camp directory/ }));
  fireEvent.click(ui.getByText('Open district directory'));
  expect(await ui.findByLabelText('State')).toBe(document.activeElement);
  const select = (label, value) =>
    fireEvent.change(ui.getByLabelText(label), { target: { value } });
  select('State', 'Kerala');
  select('District', 'Wayanad');
  select('Service', 'camps');
  ui.getByText(/Past notice/);
  expect(ui.getByRole('status').textContent).toMatch(/No verified upcoming/);
  select('Service', 'repair');
  ui.getByText(/No individual repairer/);
  select('State', 'Goa');
  expect(ui.queryByRole('link')).toBeNull();
  select('District', 'North Goa');
  select('Service', 'complaint');
  ui.getByText(/Written grievances/);
  select('District', 'other');
  ui.getByText(/No verified entry/);
});
it('recovers from failure and empty data and disables unavailable links', async () => {
  render(
    <MetrologyDirectory
      load={vi
        .fn()
        .mockRejectedValueOnce(Error())
        .mockResolvedValueOnce([])
        .mockResolvedValue([{ ...sources[0], status: 'unavailable' }])}
    />,
  );
  fireEvent.click(screen.getByText('Open district directory'));
  await screen.findByText(/Directory unavailable/);
  fireEvent.click(screen.getByText('Retry directory'));
  await screen.findByText(/No records/);
  fireEvent.click(screen.getByText('Retry directory'));
  fireEvent.change(await screen.findByLabelText('State'), {
    target: { value: 'Goa' },
  });
  fireEvent.change(screen.getByLabelText('District'), {
    target: { value: 'North Goa' },
  });
  screen.getByRole('alert');
  expect(screen.queryByRole('link')).toBeNull();
});
it('orders published camp dates and keeps a current licence eligible for display', () => {
  const sample = sources.find((r) => r.kind === 'camp');
  const camps = ['2027-01-03', '2026-12-30'].map((date) => ({
    ...sample,
    title: 'Fictional training camp',
    date,
  }));
  const list = directory(camps, 'Kerala', 'Wayanad', 'camps', now);
  expect(list.map((r) => r.date)).toEqual(['2026-12-30', '2027-01-03']);
  expect(list.every((r) => !r.problem && !r.past)).toBe(true);
  const provider = {
    ...sources[0],
    kind: 'provider',
    title: 'Fictional workshop',
    expires: '2026-12-28',
  };
  expect(
    directory([provider], 'Goa', 'North Goa', 'repair', now)[0].problem,
  ).toBe('');
});
