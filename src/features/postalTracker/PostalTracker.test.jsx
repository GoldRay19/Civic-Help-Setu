// @vitest-environment jsdom
import { afterEach, beforeEach, it, vi, expect } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import Workspace from '../../pages/ComplaintEvidenceOrganizerPage';
import PostalTracker from './PostalTracker';
import { review, paths, selectRecords, timeline, restore } from './model';
import sources from './sources';
let account = null;
vi.mock('../../context/AuthContext', () => ({
  useOptionalAuth: () => ({ user: { id: account } }),
}));
const now = Date.parse(sources[0].versions[0].checked);
beforeEach(() => vi.spyOn(Date, 'now').mockReturnValue(now));
afterEach(() => {
  cleanup();
  localStorage.clear();
  account = null;
  vi.restoreAllMocks();
});
const entries = [{ action: paths.missing.actions[0], date: '2024-01-30' }];
it('limits records to domestic postal sources and checks freshness at 30 days', () => {
  const rows = review(sources);
  for (const path of ['missing', 'damage', 'delivery'])
    expect(selectRecords(rows, path).map((r) => r.scope)).toEqual([
      'tracking',
      'rules',
      'complaint',
      'office',
    ]);
  expect(() => selectRecords(rows, 'privateCourier')).toThrow();
  expect(
    review(sources, now + 30 * 86400000 - 1)[0].latest.flags,
  ).not.toContain('stale');
  expect(review(sources, now + 30 * 86400000)[0].latest.flags).toContain(
    'stale',
  );
});
it('rejects duplicate, invalid, unauthorized and incomplete input', () => {
  expect(() => review([...sources, sources[0]])).toThrow();
  for (const patch of [
    { url: 'https://example.org/' },
    { published: '2024-02-30' },
    { note: '' },
  ]) {
    expect(() =>
      review([
        { ...sources[0], versions: [{ ...sources[0].versions[0], ...patch }] },
      ]),
    ).toThrow();
  }
  expect(() =>
    timeline([...entries, ...entries], paths.missing.actions),
  ).toThrow();
  expect(() => restore('{"key":"other"}', 'missing', paths.missing)).toThrow();
});
it('opens the integrated worksheet and restores only the selected account draft', async () => {
  render(<Workspace />);
  const ui = within(screen.getByRole('region', { name: /India Post parcel/ }));
  const click = (name) => fireEvent.click(ui.getByRole('button', { name }));
  click('Open postal tracker');
  expect(await ui.findByLabelText(/Parcel issue/)).toBe(document.activeElement);
  fireEvent.change(ui.getByLabelText('Event date'), {
    target: { value: '2024-01-30' },
  });
  click('Add event');
  ui.getByText(/2024-01-30/);
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  click('Save on device');
  const selector = ui.getByLabelText('Parcel issue');
  fireEvent.change(selector, { target: { value: 'damage' } });
  click('Resume draft');
  ui.getByText(/No draft/);
  fireEvent.change(selector, { target: { value: 'missing' } });
  click('Resume draft');
  click('Remove event 1');
  click('Resume draft');
  ui.getByText(/2024-01-30/);
  cleanup();
  account = 'other';
  render(<PostalTracker />);
  fireEvent.click(screen.getByText('Open postal tracker'));
  fireEvent.click(await screen.findByText('Resume draft'));
  screen.getByText(/No draft/);
});
it('retries failures and shows amendments without treating conflicts as current', async () => {
  const rows = structuredClone(sources);
  rows[0].versions.push({
    ...rows[0].versions[0],
    version: 2,
    status: 'conflicting',
  });
  render(
    <PostalTracker
      load={vi
        .fn()
        .mockRejectedValueOnce(Error())
        .mockResolvedValueOnce([])
        .mockResolvedValue(rows)}
    />,
  );
  fireEvent.click(screen.getByText('Open postal tracker'));
  await screen.findByText(/unavailable or invalid/);
  fireEvent.click(screen.getByText('Retry guide'));
  await screen.findByText(/No references/);
  fireEvent.click(screen.getByText('Retry guide'));
  await screen.findByText(/superseded/);
  screen.getByText(/Review needed.*conflicting/);
});
it('withholds unavailable requirements and flags missing references', async () => {
  const rules = structuredClone(sources[1]);
  rules.versions[0].status = 'unavailable';
  render(<PostalTracker load={async () => [rules]} />);
  fireEvent.click(screen.getByText('Open postal tracker'));
  await screen.findByText(/Reference missing/);
  screen.getByText(/Summary withheld/);
  expect(screen.queryByText(/after 15 days/)).toBeNull();
  expect(screen.queryByRole('link')).toBeNull();
});
it('keeps preparation usable when storage is blocked and prints locally', async () => {
  render(<PostalTracker />);
  fireEvent.click(screen.getByText('Open postal tracker'));
  const check = (await screen.findAllByRole('checkbox'))[0];
  fireEvent.click(check);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error();
  });
  fireEvent.click(screen.getByText('Save on device'));
  screen.getByText(/Storage unavailable/);
  expect(check.checked).toBe(true);
  const print = vi
    .spyOn(window, 'print')
    .mockImplementation(() =>
      expect(document.body.classList.contains('print-postal-tracker')).toBe(
        true,
      ),
    );
  fireEvent.click(screen.getByText('Print guide'));
  expect(print).toHaveBeenCalledOnce();
  expect(document.body.classList.contains('print-postal-tracker')).toBe(false);
});
