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
import Workspace from '../../pages/CertificateReadinessWorkspace';
import HeirGuide from './HeirGuide';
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
it('keeps Delhi and Kerala offices separate for application and review', () => {
  const records = review(rows, now);
  for (const id of ['delhi', 'delhiReview', 'kerala', 'keralaReview'])
    expect(selectRecords(records, id).map((x) => x.scope)).toEqual(
      id.startsWith('delhi') ? ['office', 'declaration'] : ['local', 'gazette'],
    );
  expect(records[1].latest.flags).toContain('conflicting');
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
    action: paths.kerala.actions[0],
    status: 'verified',
  };
  expect(() => timeline([event, event], paths.kerala.actions)).toThrow();
  const raw = JSON.stringify({
    key: 'a',
    checks: Array(5).fill(false),
    entries: [event],
    authority: 'override',
  });
  expect(restore(raw, 'a', paths.kerala)).toEqual({
    checks: Array(5).fill(false),
    entries: [{ date: event.date, action: event.action }],
  });
  expect(() => restore(raw, 'b', paths.kerala)).toThrow();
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
      name: /Legal heir certificate · relationship/,
    }),
  );
  const click = (s) => fireEvent.click(ui.getByText(s));
  click('Open legal heir guide');
  const select = await ui.findByLabelText('Jurisdiction and stage');
  expect(document.activeElement).toBe(select);
  expect(ui.getByText(/office and verification/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'kerala' } });
  expect(ui.getByText(/Kerala Gazette 1858/)).toBeTruthy();
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  fireEvent.change(ui.getByLabelText('Follow-up date'), {
    target: { value: '2026-09-01' },
  });
  click('Add event');
  click('Save on device');
  const kind = ui.getByLabelText('Relationship to the deceased');
  fireEvent.change(kind, { target: { value: 'spouse' } });
  click('Resume draft');
  expect(ui.queryByText('Remove event 1')).toBeNull();
  expect(ui.getByText(/marriage record/)).toBeTruthy();
  fireEvent.change(kind, { target: { value: 'other' } });
  fireEvent.change(select, { target: { value: 'delhi' } });
  click('Resume draft');
  expect(ui.queryByText('Remove event 1')).toBeNull();
  expect(ui.getByText(/office and verification/)).toBeTruthy();
  fireEvent.change(select, { target: { value: 'kerala' } });
  click('Resume draft');
  expect(ui.getByText('Remove event 1')).toBeTruthy();
  expect(ui.getByText('1 of 3 checks complete')).toBeTruthy();
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  click('Print guide');
  expect(print).toHaveBeenCalledOnce();
  click('Clear draft');
  fireEvent.change(select, { target: { value: 'delhiReview' } });
  expect(ui.getByText(/No appeal deadline/)).toBeTruthy();
  expect(ui.queryByText(/Kerala Gazette 1858/)).toBeNull();
  expect(
    localStorage.getItem(
      'heir:v1:' + JSON.stringify([null, 'kerala', 'other']),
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
      <HeirGuide load={load} />
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('Open legal heir guide'));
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
it('rejects a Kerala event in a Delhi draft', () => {
  const entries = [{ action: 'Village office confirmed', date: '2026-01-02' }];
  expect(timeline(entries, paths.kerala.actions)).toEqual(entries);
  expect(() => timeline(entries, paths.delhi.actions)).toThrow();
});
it('resets the worksheet on account change and scopes recovery to the original account', async () => {
  account = 'fixture-a';
  const { rerender } = render(<HeirGuide />);
  fireEvent.click(screen.getByText('Open legal heir guide'));
  await screen.findByLabelText('Jurisdiction and stage');
  const first = () => screen.getAllByRole('checkbox')[0];
  fireEvent.click(first());
  fireEvent.click(screen.getByText('Save on device'));
  account = 'fixture-b';
  rerender(<HeirGuide />);
  expect(first().checked).toBe(false);
  fireEvent.click(screen.getByText('Resume draft'));
  expect(first().checked).toBe(false);
  account = 'fixture-a';
  rerender(<HeirGuide />);
  fireEvent.click(screen.getByText('Resume draft'));
  expect(first().checked).toBe(true);
});
it.each([
  [
    'keralaReview',
    'parent',
    /deceased person’s birth record/,
    'clr.kerala.gov.in',
  ],
  [
    'delhiReview',
    'child',
    /naming the deceased parent/,
    'revenue.delhi.gov.in',
  ],
])(
  'prints the selected %s office and relationship prompts',
  async (path, kind, prompt, host) => {
    vi.spyOn(Date, 'now').mockReturnValue(now);
    render(<HeirGuide offline />);
    expect(screen.getByText(/Offline/)).toBeTruthy();
    fireEvent.click(screen.getByText('Open legal heir guide'));
    fireEvent.change(await screen.findByLabelText('Jurisdiction and stage'), {
      target: { value: path },
    });
    fireEvent.change(screen.getByLabelText('Relationship to the deceased'), {
      target: { value: kind },
    });
    const print = vi.spyOn(window, 'print').mockImplementation(() => {
      expect(document.body.classList.contains('print-heir')).toBe(true);
      expect(screen.getByText(prompt)).toBeTruthy();
      expect(screen.getByText(/No appeal deadline/)).toBeTruthy();
      expect(screen.getAllByRole('link')[0].hostname).toBe(host);
    });
    fireEvent.click(screen.getByText('Print guide'));
    expect(print).toHaveBeenCalledOnce();
    expect(document.body.classList.contains('print-heir')).toBe(false);
  },
);
