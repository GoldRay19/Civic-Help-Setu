// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import {
  cleanup,
  render,
  screen,
  fireEvent,
  within,
} from '@testing-library/react';
import HeritageRepair from './HeritageRepair';
import Archive from '../../pages/PublicNoticeArchiveWorkspace';
import rows from './sources';
import { buildIndex, day, readDraft, addEvent, events } from './model';
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
it('checks real dates and the 90 day review boundary', () => {
  expect(day('2024-02-29')).toBe(true);
  expect(day('2023-02-29')).toBe(false);
  const limit = Date.parse(rows[0].versions[0].checked) + 90 * 86400000;
  expect(buildIndex(rows, limit - 1)[0].versions[0].flags).not.toContain(
    'stale',
  );
  expect(buildIndex(rows, limit)[0].versions[0].flags).toContain('stale');
});
it('rejects duplicate records, mismatched jurisdiction and invalid fields', () => {
  const row = rows[0];
  expect(() => buildIndex([row, row])).toThrow();
  expect(() => buildIndex([{ ...row, scope: 'national' }])).toThrow();
  for (const patch of [
    { url: 'javascript:no' },
    { checked: 'not a date' },
    { published: '2024-02-31' },
    { note: '' },
  ])
    expect(() =>
      buildIndex([{ ...row, versions: [{ ...row.versions[0], ...patch }] }]),
    ).toThrow();
});
it('keeps device data separate from official records and rejects invalid dates', () => {
  expect(() => readDraft('{"version":1,"checks":[]}')).toThrow();
  const draft = readDraft(
    JSON.stringify({
      version: 1,
      checks: Array(5).fill(false),
      history: [{ event: events[0], date: '2025-01-01', issuer: 'invalid' }],
      status: 'verified',
    }),
  );
  expect(draft.status).toBeUndefined();
  expect(draft.history[0].issuer).toBeUndefined();
  expect(() => addEvent(draft.history, '2025-01-01', events[0])).toThrow();
  expect(() => addEvent([], '2026-01-02', events[0], '2026-01-01')).toThrow();
});
it('opens from the archive, filters amendments, restores and prints a private chronology', async () => {
  render(<Archive />);
  const ui = within(screen.getByRole('region', { name: /Heritage repair/ }));
  fireEvent.click(ui.getByText('Explore heritage records'));
  fireEvent.change(await ui.findByLabelText('Authority scope'), {
    target: { value: 'national' },
  });
  expect(ui.getAllByRole('article')).toHaveLength(1);
  expect(ui.getByText(/superseded in part/)).toBeTruthy();
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  fireEvent.change(ui.getByLabelText('Event date'), {
    target: { value: '2025-12-01' },
  });
  fireEvent.click(ui.getByText('Add event'));
  fireEvent.click(ui.getByText('Save on device'));
  fireEvent.click(ui.getByText('Remove event 1'));
  fireEvent.click(ui.getByText('Resume draft'));
  expect(ui.getByText(/2025-12-01/)).toBeTruthy();
  const print = vi.spyOn(window, 'print').mockImplementation(() => {
    expect(document.querySelector('.heritage-print a').href).toBe(
      rows[0].versions[0].url,
    );
  });
  fireEvent.click(ui.getByText('Print preparation summary'));
  expect(print).toHaveBeenCalledOnce();
  fireEvent.click(ui.getByText(/Clear worksheet/));
  expect(ui.getByText(/No events/)).toBeTruthy();
});
it('handles denied storage and offline retry', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error();
  });
  const load = vi
    .fn()
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce([])
    .mockResolvedValue(rows);
  render(<HeritageRepair offline load={load} />);
  fireEvent.click(screen.getByText('Explore heritage records'));
  await screen.findByText(/Sources unavailable/);
  fireEvent.click(screen.getByText('Retry heritage records'));
  await screen.findByText(/No heritage records/);
  fireEvent.click(screen.getByText('Retry heritage records'));
  fireEvent.click(await screen.findByText('Save on device'));
  expect(screen.getByText(/Device storage unavailable/)).toBeTruthy();
  expect(screen.getByText(/Offline/)).toBeTruthy();
});
it('disables an unavailable record link while retaining its review trail', async () => {
  const record = rows[0];
  const versions = [
    ...record.versions,
    {
      ...record.versions[0],
      version: 2,
      status: 'unavailable',
      note: 'Check replacement',
    },
  ];
  render(<HeritageRepair load={async () => [{ ...record, versions }]} />);
  fireEvent.click(screen.getByText('Explore heritage records'));
  expect(await screen.findByText(/Source unavailable/)).toBeTruthy();
  expect(screen.getByLabelText('Authority scope')).toBe(document.activeElement);
  expect(screen.queryByRole('link', { name: /v2/ })).toBeNull();
  expect(screen.getByText(/superseded in part/)).toBeTruthy();
});
