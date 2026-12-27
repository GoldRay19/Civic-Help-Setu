// @vitest-environment jsdom
import { afterEach, beforeEach, it, vi, expect } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';

import PassportRevisit from './PassportRevisit';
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
const entries = [{ action: paths.missed.actions[0], date: '2024-01-30' }];
it('separates booking and police guidance and expires checks after 30 days', () => {
  const rows = review(sources);
  for (const path of ['missed', 'incomplete', 'adverse'])
    expect(selectRecords(rows, path).map((r) => r.scope)).toEqual([
      'police',
      'help',
    ]);
  expect(selectRecords(rows, 'appointment').map((r) => r.scope)).toEqual([
    'booking',
    'help',
  ]);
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
    timeline([...entries, ...entries], paths.missed.actions),
  ).toThrow();
  expect(() => restore('{"key":"other"}', 'missed', paths.missed)).toThrow();
});
it('opens the integrated worksheet and restores only the selected account draft', async () => {
  render(<PassportRevisit />);
  const ui = within(screen.getByRole('region', { name: /Passport police/ }));
  const click = (name) => fireEvent.click(ui.getByRole('button', { name }));
  click('Open revisit coordinator');
  expect(await ui.findByLabelText(/Verification situation/)).toBe(
    document.activeElement,
  );
  fireEvent.change(ui.getByLabelText('Event date'), {
    target: { value: '2024-01-30' },
  });
  click('Add event');
  ui.getByText(/2024-01-30/);
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  click('Save on device');
  const selector = ui.getByLabelText('Verification situation');
  fireEvent.change(selector, { target: { value: 'appointment' } });
  click('Resume draft');
  ui.getByText(/No draft/);
  fireEvent.change(selector, { target: { value: 'missed' } });
  click('Resume draft');
  click('Remove event 1');
  click('Resume draft');
  ui.getByText(/2024-01-30/);
  cleanup();
  account = 'other';
  render(<PassportRevisit />);
  fireEvent.click(screen.getByText('Open revisit coordinator'));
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
    <PassportRevisit
      load={vi
        .fn()
        .mockRejectedValueOnce(Error())
        .mockResolvedValueOnce([])
        .mockResolvedValue(rows)}
    />,
  );
  fireEvent.click(screen.getByText('Open revisit coordinator'));
  await screen.findByText(/unavailable or invalid/);
  fireEvent.click(screen.getByText('Retry guide'));
  await screen.findByText(/No references/);
  fireEvent.click(screen.getByText('Retry guide'));
  await screen.findByText(/superseded/);
  screen.getByText(/Review needed.*conflicting/);
});
