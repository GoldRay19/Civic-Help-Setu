// @vitest-environment jsdom
import { afterEach, it, vi, expect } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ToastProvider } from '../../context/ToastContext';
let account = null;
vi.mock('../../context/AuthContext', () => ({
  useOptionalAuth: () => ({ user: { id: account } }),
}));
import Workspace from '../../pages/HawkerStallAllocationGuide';
import HawkerExplorer from './HawkerExplorer';
import { paths, restore, review, selectRecords, timeline } from './model';
import rows from './sources';
afterEach(() => {
  account = null;
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
const [row] = rows,
  [v] = row.versions;
const now = Date.parse(v.checked);
const change = (patch) => ({ ...row, versions: [{ ...v, ...patch }] });
it('separates mcd from ndmc records', () => {
  const records = review(rows, now);
  expect(selectRecords(records, 'mcd').map((x) => x.scope)).toEqual([
    'missed',
    'scheme',
  ]);
  expect(selectRecords(records, 'ndmc').map((x) => x.scope)).toEqual([
    'survey',
    'minutes',
    'scheme',
  ]);
});
it('rejects duplicate records, invalid dates and wrong authority links', () => {
  for (const list of [
    [row, row],
    [{ ...row, scope: 'survey' }],
    [change({ url: 'javascript:void(0)' })],
    [change({ published: '2026-02-29' })],
    [change({ authority: '' })],
    [change({ version: 2 })],
  ])
    expect(() => review(list)).toThrow();
});
it('flags missing dates, conflicts and expiry at exactly thirty days', () => {
  const expiry = now + 30 * 86400000;
  expect(review(rows, expiry - 1)[0].latest.flags).toEqual([
    'dates incomplete',
  ]);
  expect(review(rows, expiry)[0].latest.flags).toContain('stale');
  expect(
    review([change({ published: '2027-01-01' })], now)[0].latest.flags,
  ).toContain('conflicting');
});
it('rejects duplicate personal events and ignores injected public fields', () => {
  const event = {
    date: '2024-02-29',
    action: paths.ndmc.actions[0],
    status: 'verified',
  };
  expect(() => timeline([event, event], paths.ndmc.actions)).toThrow();
  const raw = JSON.stringify({
    key: 'a',
    checks: Array(5).fill(false),
    entries: [event],
    authority: 'override',
  });
  expect(restore(raw, 'a', paths.ndmc)).toEqual({
    checks: Array(5).fill(false),
    entries: [{ date: event.date, action: event.action }],
  });
  expect(() => restore(raw, 'b', paths.ndmc)).toThrow();
});
it('opens from the workspace, isolates drafts, restores and prints', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  render(
    <MemoryRouter>
      <ToastProvider>
        <Workspace />
      </ToastProvider>
    </MemoryRouter>,
  );
  const ui = within(
    screen.getByRole('region', { name: /Hawker zone surveys/ }),
  );
  const click = (s) => fireEvent.click(ui.getByText(s));
  click('Explore hawker records');
  const select = await ui.findByLabelText('Authority and stage');
  expect(document.activeElement).toBe(select);
  expect(ui.getByText(/Street Vendor citizen portal/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'ndmc' } });
  expect(ui.getByText(/Committee minutes/)).toBeTruthy();
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  fireEvent.change(ui.getByLabelText('Follow-up date'), {
    target: { value: '2026-09-01' },
  });
  click('Add event');
  click('Save on device');
  fireEvent.change(select, { target: { value: 'mcd' } });
  click('Resume draft');
  expect(ui.queryByText('Remove event 1')).toBeNull();
  expect(ui.getByText(/Delhi Street Vendors Scheme/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'ndmc' } });
  click('Resume draft');
  expect(ui.getByText('Remove event 1')).toBeTruthy();
  expect(ui.getByText('1 of 3 checks complete')).toBeTruthy();
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  click('Print guide');
  expect(print).toHaveBeenCalledOnce();
  click('Clear draft');
  fireEvent.change(select, { target: { value: 'allotment' } });
  expect(ui.getByText(/Council records/)).toBeTruthy();
  expect(ui.queryByText(/Street Vendor citizen portal/)).toBeNull();
  expect(
    localStorage.getItem('hawker:v1:' + JSON.stringify([null, 'ndmc'])),
  ).toBeNull();
});
it('recovers from failed and empty loads, shows supersession and handles denied storage', async () => {
  const load = vi
    .fn()
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce([])
    .mockResolvedValue([
      { ...row, versions: [v, { ...v, version: 2, status: 'unavailable' }] },
    ]);
  render(
    <MemoryRouter>
      <HawkerExplorer load={load} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('Explore hawker records'));
  for (const message of [/Source list unavailable/, /No references indexed/]) {
    await screen.findByText(message);
    fireEvent.click(screen.getByText('Retry guide'));
  }
  await screen.findByText(/superseded/);
  expect(screen.getByText(/Review needed.*unavailable/)).toBeTruthy();
  expect(screen.queryByText(v.summary)).toBeNull();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error();
  });
  fireEvent.click(screen.getByText('Save on device'));
  expect(screen.getByText(/Storage unavailable/)).toBeTruthy();
});
it('rejects a ndmc event in a mcd draft', () => {
  const entries = [{ action: 'Hearing details requested', date: '2026-01-02' }];
  expect(timeline(entries, paths.ndmc.actions)).toEqual(entries);
  expect(() => timeline(entries, paths.mcd.actions)).toThrow();
});
it('resets the worksheet on account change and scopes recovery to the original account', async () => {
  account = 'fixture-a';
  const { rerender } = render(<HawkerExplorer />);
  fireEvent.click(screen.getByText('Explore hawker records'));
  await screen.findByLabelText('Authority and stage');
  const first = () => screen.getAllByRole('checkbox')[0];
  fireEvent.click(first());
  fireEvent.click(screen.getByText('Save on device'));
  account = 'fixture-b';
  rerender(<HawkerExplorer />);
  expect(first().checked).toBe(false);
  fireEvent.click(screen.getByText('Resume draft'));
  expect(first().checked).toBe(false);
  account = 'fixture-a';
  rerender(<HawkerExplorer />);
  fireEvent.click(screen.getByText('Resume draft'));
  expect(first().checked).toBe(true);
});
