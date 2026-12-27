// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import Workspace from '../../pages/NoisePollutionWorkspace';
import NoiseGuide from './NoiseGuide';
import rows from './sources';
import { review, compare, restore, timeline, actions } from './model';
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
const [row] = rows,
  [v] = row.versions;
const now = Date.parse(v.checked);
const changed = (patch) => ({ ...row, versions: [{ ...v, ...patch }] });
it('checks exact boundaries and limits comparisons to the state notice', () => {
  const [notice, office] = review(rows, now);
  for (const [date, time, match] of [
    ['2026-12-31', '23:59', true],
    ['2026-09-15', '22:00', true],
    ['2026-09-15', '21:59', false],
    ['2026-09-16', '22:00', false],
    ['2026-12-25', '00:00', false],
    ['2026-02-29', '22:00', false],
  ])
    expect(compare(notice, date, time).startsWith('Listed')).toBe(match);
  expect(compare(office, '2026-12-31', '23:00')).toContain('unavailable');
});
it('rejects duplicate and malformed sources', () => {
  for (const list of [
    [row, row],
    [changed({ url: 'https://example.org' })],
    [changed({ published: '2026-02-29' })],
    [changed({ title: '' })],
    [{ ...row, scope: 'service' }],
  ])
    expect(() => review(list)).toThrow();
});
it('withholds stale, incomplete or conflicting comparisons', () => {
  const expiry = now + 30 * 86400000;
  expect(review(rows, expiry - 1)[0].latest.flags).toEqual([]);
  for (const notice of [
    review(rows, expiry)[0],
    review([changed({ effective: null })], now)[0],
    review([changed({ status: 'conflicting' })], now)[0],
  ])
    expect(compare(notice, '2026-12-31', '22:00')).toContain('unavailable');
});
it('limits local edits to approved fields', () => {
  const event = { date: '2024-02-29', action: actions[0], status: 'verified' };
  expect(() => timeline([event, event])).toThrow();
  const raw = JSON.stringify({
    key: 'a',
    checks: Array(5).fill(false),
    date: '',
    clock: '',
    entries: [event],
    status: 'verified',
  });
  expect(restore(raw, 'a').entries).toEqual([
    { date: event.date, action: event.action },
  ]);
  expect(() => restore(raw, 'b')).toThrow();
});
it('opens from the workspace and restores the worksheet and chronology', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  render(<Workspace />);
  const ui = within(screen.getByRole('region', { name: /Local noise/ }));
  const click = (s) => fireEvent.click(ui.getByText(s));
  click('Open Goa notice guide');
  expect(await ui.findByText(/1. Find the local/)).toBe(document.activeElement);
  for (const [name, value] of [
    ['Event date', '2026-12-31'],
    ['Local time (IST)', '22:00'],
    ['Follow-up date', '2026-12-25'],
  ])
    fireEvent.change(ui.getByLabelText(name), { target: { value } });
  expect(ui.getByText(/Listed time for/)).toBeTruthy();
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  click('Add event');
  click('Save on device');
  click('Remove event 1');
  click('Resume draft');
  expect(ui.getByText('Remove event 1')).toBeTruthy();
  expect(ui.getByText('1 of 3 checks complete')).toBeTruthy();
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  click('Print guide');
  expect(print).toHaveBeenCalledOnce();
  click('Clear draft');
  expect(localStorage.getItem('noise-guide:v1')).toBeNull();
});
it('handles failures, empty responses, amendments and blocked storage', async () => {
  const load = vi
    .fn()
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce([])
    .mockResolvedValue([
      { ...row, versions: [v, { ...v, version: 2, status: 'unavailable' }] },
    ]);
  render(<NoiseGuide load={load} />);
  fireEvent.click(screen.getByText('Open Goa notice guide'));
  for (const message of [/Source list unavailable/, /No notices indexed/]) {
    await screen.findByText(message);
    fireEvent.click(screen.getByText('Retry guide'));
  }
  await screen.findByText(/superseded/);
  expect(screen.getByText(/Review needed.*unavailable/)).toBeTruthy();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error();
  });
  fireEvent.click(screen.getByText('Save on device'));
  expect(screen.getByText(/Storage unavailable/)).toBeTruthy();
});
