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
import { getScopedDraftStorageKey } from '../../services/stormwaterEvidenceService';
vi.mock('../../context/AuthContext', () => ({ useOptionalAuth: () => null }));
import Workspace from '../../pages/StormwaterAccountabilityPage';
import FloodplainGuide from './FloodplainGuide';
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
it('separates building from drain records', () => {
  const records = review(rows, now);
  expect(selectRecords(records, 'building').map((x) => x.scope)).toEqual([
    'municipal',
    'plan',
  ]);
  expect(selectRecords(records, 'drain').map((x) => x.scope)).toEqual([
    'division',
    'coordination',
  ]);
});
it('rejects duplicate records, invalid dates and wrong authority links', () => {
  for (const list of [
    [row, row],
    [{ ...row, scope: 'division' }],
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
    action: paths.drain.actions[0],
    status: 'verified',
  };
  expect(() => timeline([event, event], paths.drain.actions)).toThrow();
  const raw = JSON.stringify({
    key: 'a',
    checks: Array(5).fill(false),
    entries: [event],
    authority: 'override',
  });
  expect(restore(raw, 'a', paths.drain)).toEqual({
    checks: Array(5).fill(false),
    entries: [{ date: event.date, action: event.action }],
  });
  expect(() => restore(raw, 'b', paths.drain)).toThrow();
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
    screen.getByRole('region', { name: /Floodplain building notices/ }),
  );
  const click = (s) => fireEvent.click(ui.getByText(s));
  click('Open floodplain guide');
  const select = await ui.findByLabelText('Delhi record type');
  expect(document.activeElement).toBe(select);
  expect(ui.getByText(/Delhi Municipal Corporation Act/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'drain' } });
  expect(ui.getByText(/Organizational setup/)).toBeTruthy();
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  fireEvent.change(ui.getByLabelText('Follow-up date'), {
    target: { value: '2026-09-01' },
  });
  click('Add event');
  click('Save on device');
  fireEvent.change(select, { target: { value: 'building' } });
  click('Resume draft');
  expect(ui.queryByText('Remove event 1')).toBeNull();
  expect(ui.getByText(/Zone O plan/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'drain' } });
  click('Resume draft');
  expect(ui.getByText('Remove event 1')).toBeTruthy();
  expect(ui.getByText('1 of 3 checks complete')).toBeTruthy();
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  click('Print guide');
  expect(print).toHaveBeenCalledOnce();
  click('Clear draft');
  expect(
    localStorage.getItem(
      getScopedDraftStorageKey(null) + ':floodplain:v1:drain',
    ),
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
      <FloodplainGuide load={load} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('Open floodplain guide'));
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
it('rejects a drain event in a building draft', () => {
  const entries = [
    { action: 'Stretch confirmation requested', date: '2026-01-02' },
  ];
  expect(timeline(entries, paths.drain.actions)).toEqual(entries);
  expect(() => timeline(entries, paths.building.actions)).toThrow();
});
it('resets the worksheet on account change and scopes recovery to the original account', async () => {
  const { rerender } = render(<FloodplainGuide userId="fixture-a" />);
  fireEvent.click(screen.getByText('Open floodplain guide'));
  await screen.findByLabelText('Delhi record type');
  const first = () => screen.getAllByRole('checkbox')[0];
  fireEvent.click(first());
  fireEvent.click(screen.getByText('Save on device'));
  rerender(<FloodplainGuide userId="fixture-b" />);
  expect(first().checked).toBe(false);
  fireEvent.click(screen.getByText('Resume draft'));
  expect(first().checked).toBe(false);
  rerender(<FloodplainGuide userId="fixture-a" />);
  fireEvent.click(screen.getByText('Resume draft'));
  expect(first().checked).toBe(true);
});
