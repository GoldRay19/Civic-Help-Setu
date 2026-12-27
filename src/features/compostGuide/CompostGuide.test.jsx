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
import Workspace from '../../pages/SolidWasteAuditWorkspace';
import CompostGuide from './CompostGuide';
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
it('separates dadumajra from vageesa records and labels governance tiers', () => {
  const records = review(rows, now);
  expect(selectRecords(records, 'dadumajra').map((x) => x.scope)).toEqual([
    'chInput',
    'chTest',
    'chComplaint',
  ]);
  expect(selectRecords(records, 'dadumajra').map((x) => x.level)).toEqual([
    'Municipal',
    'UT / NGT filing',
    'UT committee',
  ]);
  expect(selectRecords(records, 'vageesa').map((x) => x.scope)).toEqual([
    'tnInput',
    'tnTest',
    'tnComplaint',
  ]);
  expect(selectRecords(records, 'vageesa').map((x) => x.level)).toEqual([
    'Municipal',
    'State / Lab report',
    'State board',
  ]);
});
it('rejects duplicate records, invalid dates, wrong authority links and bad input metadata', () => {
  for (const list of [
    [row, row],
    [{ ...row, scope: 'tnInput' }],
    [change({ url: 'javascript:void(0)' })],
    [change({ published: '2026-02-29' })],
    [change({ authority: '' })],
    [change({ checked: null })],
    [change({ inputCategory: '   ' })],
    [change({ operatingStatus: '' })],
    [change({ version: 2 })],
  ])
    expect(() => review(list)).toThrow();
  expect(() =>
    review([
      {
        ...rows[2],
        versions: [{ ...rows[2].versions[0], inputCategory: 'wet waste' }],
      },
    ]),
  ).toThrow();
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
    action: paths.vageesa.actions[0],
    status: 'verified',
  };
  expect(() => timeline([event, event], paths.vageesa.actions)).toThrow();
  const raw = JSON.stringify({
    key: 'a',
    checks: Array(5).fill(false),
    entries: [event],
    authority: 'override',
  });
  expect(restore(raw, 'a', paths.vageesa)).toEqual({
    checks: Array(5).fill(false),
    entries: [{ date: event.date, action: event.action }],
  });
  expect(() => restore(raw, 'b', paths.vageesa)).toThrow();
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
    screen.getByRole('region', { name: /Composting facilities/ }),
  );
  const click = (s) => fireEvent.click(ui.getByText(s));
  click('Open compost guide');
  const select = await ui.findByLabelText('Composting facility');
  expect(document.activeElement).toBe(select);
  expect(ui.getByText(/Municipal budget/)).toBeTruthy();
  expect(ui.getByText(/Documented input/)).toBeTruthy();
  expect(ui.getByText(/Historical operating status/)).toBeTruthy();
  expect(ui.getByText(/Plant-specific sample/)).toBeTruthy();
  expect(ui.getByText(/Municipal · Chandigarh/)).toBeTruthy();
  expect(ui.getByText(/UT committee · Chandigarh/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'vageesa' } });
  expect(ui.getByText(/Municipal wet waste/)).toBeTruthy();
  expect(ui.getByText(/Municipality-level sample only/)).toBeTruthy();
  expect(ui.getByText(/State board · Tamil Nadu/)).toBeTruthy();
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  fireEvent.change(ui.getByLabelText('Follow-up date'), {
    target: { value: '2026-09-01' },
  });
  click('Add event');
  click('Save on device');
  fireEvent.change(select, { target: { value: 'dadumajra' } });
  click('Resume draft');
  expect(ui.queryByText('Remove event 1')).toBeNull();
  expect(ui.getByText(/Dadumajra compost test/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'vageesa' } });
  click('Resume draft');
  expect(ui.getByText('Remove event 1')).toBeTruthy();
  expect(ui.getByText('1 of 3 checks complete')).toBeTruthy();
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  click('Print guide');
  expect(print).toHaveBeenCalledOnce();
  click('Clear draft');
  expect(
    localStorage.getItem('compost:v1:' + JSON.stringify([null, 'vageesa'])),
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
      <CompostGuide load={load} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('Open compost guide'));
  for (const message of [/Source list unavailable/, /No references indexed/]) {
    await screen.findByText(message);
    fireEvent.click(screen.getByText('Retry guide'));
  }
  await screen.findByText(/superseded/);
  expect(screen.getByText(/Review needed.*unavailable/)).toBeTruthy();
  expect(screen.queryByText(v.summary)).toBeNull();
  expect(screen.queryByText(v.inputCategory)).toBeNull();
  expect(screen.queryByText(v.operatingStatus)).toBeNull();
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error();
  });
  fireEvent.click(screen.getByText('Save on device'));
  expect(screen.getByText(/Storage unavailable/)).toBeTruthy();
});
it('rejects a vageesa event in a dadumajra draft', () => {
  const entries = [{ action: 'Municipal sample reviewed', date: '2026-01-02' }];
  expect(timeline(entries, paths.vageesa.actions)).toEqual(entries);
  expect(() => timeline(entries, paths.dadumajra.actions)).toThrow();
});
it('resets the worksheet on account change and scopes recovery to the original account', async () => {
  account = 'fixture-a';
  const { rerender } = render(<CompostGuide />);
  fireEvent.click(screen.getByText('Open compost guide'));
  await screen.findByLabelText('Composting facility');
  const first = () => screen.getAllByRole('checkbox')[0];
  fireEvent.click(first());
  fireEvent.click(screen.getByText('Save on device'));
  account = 'fixture-b';
  rerender(<CompostGuide />);
  expect(first().checked).toBe(false);
  fireEvent.click(screen.getByText('Resume draft'));
  expect(first().checked).toBe(false);
  account = 'fixture-a';
  rerender(<CompostGuide />);
  fireEvent.click(screen.getByText('Resume draft'));
  expect(first().checked).toBe(true);
});

it('rejects invalid pH and misplaced lab reports', () => {
  const sample = rows[1],
    report = sample.versions[0];
  for (const patch of [
    { ph: -1 },
    { ph: 15 },
    { ph: null },
    { url: rows[4].versions[0].url },
  ])
    expect(() =>
      review([{ ...sample, versions: [{ ...report, ...patch }] }]),
    ).toThrow();
  expect(
    review(
      [{ ...sample, versions: [{ ...report, sampled: '2024-05-01' }] }],
      now,
    )[0].latest.flags,
  ).toContain('conflicting');
});
