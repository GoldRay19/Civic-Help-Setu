// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import {
  cleanup,
  render,
  screen,
  fireEvent,
  within,
} from '@testing-library/react';
import Archive from '../../pages/PublicNoticeArchiveWorkspace';
import EventRoads from './EventRoads';
import rows from './sources';
import { buildIndex, day, restore, events, filterEvents } from './model';
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
const [row] = rows;
const [v] = row.versions;
const changed = (patch) => ({ ...row, versions: [{ ...v, ...patch }] });
it('checks calendar boundaries, source age and jurisdiction', () => {
  expect(day('2024-02-29')).toBe(true);
  expect(day('2023-02-29')).toBe(false);
  const expiry = Date.parse(v.checked) + 86400000;
  const index = buildIndex(rows, expiry);
  expect(index[0].latest.flags).toContain('stale');
  expect(buildIndex(rows, expiry - 1)[0].latest.flags).not.toContain('stale');
  expect(filterEvents(index, row.scope, v.lastDay)).toEqual([index[0]]);
  expect(filterEvents(index, 'goaPolice', v.lastDay)).toEqual([]);
  expect(filterEvents(index, row.scope, '2023-11-08')).toEqual([]);
});
it('rejects duplicates and invalid records and withholds uncertain routes', () => {
  for (const data of [
    [row, row],
    [row, { ...row, id: 'copy' }],
    [{ ...row, scope: 'goaPolice' }],
    [changed({ published: '2023-02-30' })],
    [changed({ url: 'javascript:void(0)' })],
  ])
    expect(() => buildIndex(data)).toThrow();
  for (const patch of [
    { via: [] },
    { lastDay: null },
    { status: 'conflicting' },
    { lastDay: '2023-10-01' },
  ])
    expect(buildIndex([changed(patch)])[0].latest.showMap).toBe(false);
});
it('only restores approved personal fields for the same version', () => {
  const draft = {
    schema: 1,
    id: row.id,
    version: 1,
    checks: Array(5).fill(false),
    history: [{ date: v.effective, event: events[0], status: 'verified' }],
    status: 'official',
  };
  const record = buildIndex(rows)[0];
  expect(restore(JSON.stringify(draft), record)).toEqual({
    checks: draft.checks,
    history: [{ date: v.effective, event: events[0] }],
  });
  expect(() =>
    restore(JSON.stringify({ ...draft, version: 2 }), record),
  ).toThrow();
});
it('opens from the archive, filters, recovers and prints a personal chronology', async () => {
  render(<Archive />);
  const ui = within(
    screen.getByRole('region', { name: /Event road closures/ }),
  );
  const click = (s) => fireEvent.click(ui.getByText(s));
  click('Open road notice map');
  expect(await ui.findByLabelText('Issuing jurisdiction')).toBe(
    document.activeElement,
  );
  expect(ui.getByRole('img', { name: /Miramar Circle/ })).toBeTruthy();
  fireEvent.change(ui.getByLabelText('Event day (IST)'), {
    target: { value: '2023-10-08' },
  });
  expect(ui.getByRole('img', { name: /Ribandar/ })).toBeTruthy();
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  fireEvent.change(ui.getByLabelText('Contact or review date'), {
    target: { value: v.effective },
  });
  click('Add event');
  click('Save on device');
  click('Remove event 1');
  click('Resume draft');
  expect(ui.getByText('Remove event 1')).toBeTruthy();
  const print = vi.spyOn(window, 'print').mockImplementation(() => {
    expect(document.querySelector('.road-print').textContent).toContain(
      'My follow-up · unverified',
    );
  });
  click('Print event summary');
  expect(print).toHaveBeenCalledOnce();
  click('Clear event and saved copy');
  expect(localStorage.getItem('chs:event-roads:' + rows[1].id)).toBeNull();
});
it('recovers from load failures, empty lists and denied storage', async () => {
  render(
    <EventRoads
      offline
      load={vi
        .fn()
        .mockRejectedValueOnce(Error())
        .mockResolvedValueOnce([])
        .mockResolvedValue(rows)}
    />,
  );
  fireEvent.click(screen.getByText('Open road notice map'));
  for (const message of [/Notice index unavailable/, /No road notices/]) {
    await screen.findByText(message);
    fireEvent.click(screen.getByText('Retry road notices'));
  }
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error();
  });
  fireEvent.click(await screen.findByText('Save on device'));
  expect(screen.getByText(/Storage unavailable/)).toBeTruthy();
});
it('retains superseded history when an amendment is unavailable', async () => {
  render(
    <EventRoads
      load={async () => [
        { ...row, versions: [v, { ...v, version: 2, status: 'unavailable' }] },
      ]}
    />,
  );
  fireEvent.click(screen.getByText('Open road notice map'));
  await screen.findByText(/Document unavailable/);
  expect(screen.getByText(/superseded/)).toBeTruthy();
  expect(screen.queryByRole('img')).toBeNull();
});
