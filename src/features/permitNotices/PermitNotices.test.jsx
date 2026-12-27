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
import Workspace from '../../pages/GroundwaterCompliancePage';
import PermitNotices from './PermitNotices';
import { paths, restore, review, selectRecords, timeline } from './model';
import rows from './sources';
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
const [row] = rows,
  [v] = row.versions;
const now = Date.parse(v.checked);
const change = (patch) => ({ ...row, versions: [{ ...v, ...patch }] });
it('separates consultation from appeal records', () => {
  const records = review(rows, now);
  expect(selectRecords(records, 'punjab').map((x) => x.scope)).toEqual([
    'amendment',
    'archive',
  ]);
  expect(selectRecords(records, 'goa').map((x) => x.scope)).toEqual([
    'conditions',
    'appeal',
  ]);
});
it('rejects duplicate records, invalid dates and wrong authority links', () => {
  for (const list of [
    [row, row],
    [{ ...row, scope: 'conditions' }],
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
    action: paths.goa.actions[0],
    status: 'verified',
  };
  expect(() => timeline([event, event], paths.goa.actions)).toThrow();
  const raw = JSON.stringify({
    key: 'a',
    checks: Array(5).fill(false),
    entries: [event],
    authority: 'override',
  });
  expect(restore(raw, 'a', paths.goa)).toEqual({
    checks: Array(5).fill(false),
    entries: [{ date: event.date, action: event.action }],
  });
  expect(() => restore(raw, 'b', paths.goa)).toThrow();
});
it('opens from the workspace, isolates drafts, restores and prints', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  render(
    <MemoryRouter>
      <ToastProvider>
        <Workspace offline />
      </ToastProvider>
    </MemoryRouter>,
  );
  const ui = within(
    screen.getByRole('region', { name: /Groundwater permit notices/ }),
  );
  const click = (s) => fireEvent.click(ui.getByText(s));
  click('Open notice guide');
  const select = await ui.findByLabelText('State and process');
  expect(document.activeElement).toBe(select);
  expect(ui.getByText(/Proposed amendment 8/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'goa' } });
  expect(ui.getByText(/Chief Engineer/)).toBeTruthy();
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  fireEvent.change(ui.getByLabelText('Follow-up date'), {
    target: { value: '2026-09-01' },
  });
  click('Add event');
  click('Save on device');
  fireEvent.change(select, { target: { value: 'punjab' } });
  click('Resume draft');
  expect(ui.queryByText('Remove event 1')).toBeNull();
  expect(ui.getByText(/Historical consultation/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'goa' } });
  click('Resume draft');
  expect(ui.getByText('Remove event 1')).toBeTruthy();
  expect(ui.getByText('1 of 3 checks complete')).toBeTruthy();
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  click('Print guide');
  expect(print).toHaveBeenCalledOnce();
  click('Clear draft');
  expect(localStorage.getItem('permit-notices:v1:goa')).toBeNull();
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
      <PermitNotices load={load} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('Open notice guide'));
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
it('rejects an appeal in a consultation draft', () => {
  const entries = [{ action: 'Appeal prepared', date: '2026-01-02' }];
  expect(timeline(entries, paths.goa.actions)).toEqual(entries);
  expect(() => timeline(entries, paths.punjab.actions)).toThrow();
});
