// @vitest-environment jsdom
import { afterEach, beforeEach, it, vi, expect } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import Workspace from '../../pages/VoterRollAssistantWorkspace';
import ElectoralNavigator from './ElectoralNavigator';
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
  vi.unstubAllGlobals();
});
it('keeps form sources separate and expires at 30 days', () => {
  const rows = review(sources);
  for (const [path, form] of Object.entries({
    new: '6',
    overseas: '6A',
    correct: '8',
    existing: '7',
    own: '7',
    proposed: '7',
    replace: '8',
    shift: '8',
  })) {
    expect(selectRecords(rows, path).map((r) => r.id)).toEqual([
      'eci-' + form,
      'eci-portal',
    ]);
  }
  expect(
    review(sources, now + 30 * 86400000 - 1)[0].latest.flags,
  ).not.toContain('stale');
  expect(review(sources, now + 30 * 86400000)[0].latest.flags).toContain(
    'stale',
  );
});
it('rejects duplicate events, altered URLs, incomplete reviews and invalid dates', () => {
  expect(() => review([...sources, sources[0]])).toThrow();
  for (const patch of [
    { url: 'https://example.org/' },
    { published: '2024-02-30' },
    { note: '' },
    { version: 2 },
  ]) {
    expect(() =>
      review([
        { ...sources[0], versions: [{ ...sources[0].versions[0], ...patch }] },
      ]),
    ).toThrow();
  }
  const event = { action: 'Roll checked', date: '2024-02-29' };
  expect(() => timeline([event, event], paths.new.actions)).toThrow();
  expect(() => restore('{"key":"other"}', 'own', paths.own)).toThrow();
});
it('uses the existing electoral task and separates drafts by purpose and account', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error()));
  render(<Workspace />);
  fireEvent.change(screen.getByLabelText(/What do you need/), {
    target: { value: 'deletion_objection' },
  });
  const ui = within(
    screen.getByRole('region', { name: /Electoral roll inclusion/ }),
  );
  const click = (name) => fireEvent.click(ui.getByRole('button', { name }));
  click('Open case navigator');
  expect(await ui.findByText(/1. Check your purpose/)).toBe(
    document.activeElement,
  );
  const choice = ui.getByLabelText('Form 7 purpose');
  fireEvent.change(ui.getByLabelText('Event date'), {
    target: { value: '2024-02-29' },
  });
  click('Add event');
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  click('Save on device');
  fireEvent.change(choice, { target: { value: 'own' } });
  click('Resume draft');
  ui.getByText(/No draft/);
  fireEvent.change(choice, { target: { value: 'proposed' } });
  click('Resume draft');
  ui.getByText(/2024-02-29/);
  ui.getByText(/1 of 3/);
  cleanup();
  account = 'other';
  render(<ElectoralNavigator task="deletion_objection" />);
  fireEvent.click(screen.getByText('Open case navigator'));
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
    <ElectoralNavigator
      task="new_inclusion"
      load={vi
        .fn()
        .mockRejectedValueOnce(Error())
        .mockResolvedValueOnce([])
        .mockResolvedValue(rows)}
    />,
  );
  fireEvent.click(screen.getByText('Open case navigator'));
  await screen.findByText(/unavailable or invalid/);
  fireEvent.click(screen.getByText('Retry guide'));
  await screen.findByText(/No references/);
  fireEvent.click(screen.getByText('Retry guide'));
  await screen.findByText(/superseded/);
  screen.getByText(/Review needed.*conflicting/);
  expect(screen.queryByText(/New electors can review/)).toBeNull();
});
