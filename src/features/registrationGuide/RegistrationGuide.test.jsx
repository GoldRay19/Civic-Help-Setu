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
import Workspace from '../../pages/BirthDeathCorrectionWorkspace';
import RegistrationGuide from './RegistrationGuide';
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
it('separates national and Kerala references', () => {
  const records = review(rows, now);
  for (const [id, scopes] of Object.entries({
    search: ['act'],
    delay: ['act', 'amendment'],
    correction: ['act'],
    keralaDelay: ['local', 'act', 'amendment'],
    keralaCorrection: ['secretary', 'act'],
  }))
    expect(selectRecords(records, id).map((x) => x.scope)).toEqual(scopes);
});
it('rejects duplicate records, invalid dates and wrong authority links', () => {
  for (const list of [
    [row, row],
    [{ ...row, scope: 'local' }],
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
    action: paths.delay.actions[0],
    status: 'verified',
  };
  expect(() => timeline([event, event], paths.delay.actions)).toThrow();
  const raw = JSON.stringify({
    key: 'a',
    checks: Array(5).fill(false),
    entries: [event],
    authority: 'override',
  });
  expect(restore(raw, 'a', paths.delay)).toEqual({
    checks: Array(5).fill(false),
    entries: [{ date: event.date, action: event.action }],
  });
  expect(() => restore(raw, 'b', paths.delay)).toThrow();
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
    screen.getByRole('region', {
      name: /Birth and death registration · delayed entry/,
    }),
  );
  const click = (s) => fireEvent.click(ui.getByText(s));
  click('Open registration guide');
  const select = await ui.findByLabelText('Jurisdiction and question');
  expect(document.activeElement).toBe(select);
  expect(ui.getByText(/Section 17 covers/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'delay' } });
  expect(ui.getByText(/2023 amendment/)).toBeTruthy();
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  fireEvent.change(ui.getByLabelText('Follow-up date'), {
    target: { value: '2026-09-01' },
  });
  click('Add event');
  click('Save on device');
  const kind = ui.getByLabelText('Event for this worksheet');
  fireEvent.change(kind, { target: { value: 'death' } });
  click('Resume draft');
  expect(ui.queryByText('Remove event 1')).toBeNull();
  expect(ui.getByText(/death report/)).toBeTruthy();
  fireEvent.change(kind, { target: { value: 'birth' } });
  fireEvent.change(select, { target: { value: 'search' } });
  click('Resume draft');
  expect(ui.queryByText('Remove event 1')).toBeNull();
  expect(ui.getByText(/Section 17 covers/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'delay' } });
  click('Resume draft');
  expect(ui.getByText('Remove event 1')).toBeTruthy();
  expect(ui.getByText('1 of 3 checks complete')).toBeTruthy();
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  click('Print guide');
  expect(print).toHaveBeenCalledOnce();
  click('Clear draft');
  fireEvent.change(select, { target: { value: 'keralaCorrection' } });
  expect(ui.getByText(/Right to Service schedule/)).toBeTruthy();
  expect(ui.queryByText(/2023 amendment/)).toBeNull();
  expect(
    localStorage.getItem(
      'registration:v1:' + JSON.stringify([null, 'delay', 'birth']),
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
      <RegistrationGuide load={load} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('Open registration guide'));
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
it('rejects a delay event in a search draft', () => {
  const entries = [{ action: 'Permission enquired about', date: '2026-01-02' }];
  expect(timeline(entries, paths.delay.actions)).toEqual(entries);
  expect(() => timeline(entries, paths.search.actions)).toThrow();
});
it('resets the worksheet on account change and scopes recovery to the original account', async () => {
  account = 'fixture-a';
  const { rerender } = render(<RegistrationGuide />);
  fireEvent.click(screen.getByText('Open registration guide'));
  await screen.findByLabelText('Jurisdiction and question');
  const first = () => screen.getAllByRole('checkbox')[0];
  fireEvent.click(first());
  fireEvent.click(screen.getByText('Save on device'));
  account = 'fixture-b';
  rerender(<RegistrationGuide />);
  expect(first().checked).toBe(false);
  fireEvent.click(screen.getByText('Resume draft'));
  expect(first().checked).toBe(false);
  account = 'fixture-a';
  rerender(<RegistrationGuide />);
  fireEvent.click(screen.getByText('Resume draft'));
  expect(first().checked).toBe(true);
});
it('keeps correction evidence and defers delayed fees to the registrar during offline packet preparation', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  render(
    <MemoryRouter>
      <Workspace />
    </MemoryRouter>,
  );
  const category = document.getElementById('bd-category');
  fireEvent.change(document.getElementById('bd-summary'), {
    target: { value: 'Compare the earlier record' },
  });
  fireEvent.submit(category.form);
  expect(await screen.findByText('Required Evidence Checklist:')).toBeTruthy();
  fireEvent.change(category, { target: { value: 'delayed_registration' } });
  fireEvent.submit(category.form);
  expect(
    (await screen.findByText(/Check the delayed-entry guide/)).getAttribute(
      'href',
    ),
  ).toBe('#registration-guide');
  expect(screen.queryByText(/Statutory Fee:/)).toBeNull();
  expect(screen.queryByText('Required Evidence Checklist:')).toBeNull();
});
