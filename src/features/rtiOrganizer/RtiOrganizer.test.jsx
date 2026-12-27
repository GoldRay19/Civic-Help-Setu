// @vitest-environment jsdom
import { afterEach, beforeEach, it, vi, expect } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import Workspace from '../../pages/RtiCaseManagerWorkspace';
import RtiOrganizer from './RtiOrganizer';
import {
  review,
  estimate,
  paths,
  selectRecords,
  timeline,
  restore,
} from './model';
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
const entries = [{ action: paths.central.actions[0], date: '2024-01-30' }];
it('checks receipt, leap day, decision and special events', () => {
  const calc = (...more) =>
    estimate([...entries, ...more], review(sources), 'central');
  expect(calc()).toContain('2024-02-29');
  expect(calc()).toContain('2024-03-30');
  expect(calc({ action: 'Decision received', date: '2024-02-01' })).toContain(
    '2024-03-02',
  );
  expect(calc(...entries)).toMatch(/Conflicting/);
  for (const action of paths.central.actions.slice(2, 7))
    expect(calc({ action, date: '2024-02-02' })).toMatch(/Manual/);
  expect(
    estimate(entries, review(sources, now + 30 * 86400000), 'central'),
  ).toMatch(/needs review/);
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
    timeline([...entries, ...entries], paths.central.actions),
  ).toThrow();
  expect(() => restore('{"key":"other"}', 'central', paths.central)).toThrow();
  expect(selectRecords(review(sources), 'state').map((r) => r.scope)).toEqual([
    'kerala',
    'act',
  ]);
});
it('opens the integrated worksheet and restores only the selected account draft', async () => {
  render(<Workspace />);
  const ui = within(screen.getByRole('region', { name: /RTI fee/ }));
  const click = (name) => fireEvent.click(ui.getByRole('button', { name }));
  click('Open RTI organizer');
  expect(await ui.findByLabelText(/Request jurisdiction/)).toBe(
    document.activeElement,
  );
  fireEvent.change(ui.getByLabelText('Event date'), {
    target: { value: '2024-01-30' },
  });
  click('Add event');
  ui.getByText(/2024-03-30/);
  fireEvent.click(ui.getAllByRole('checkbox')[0]);
  click('Save on device');
  click('Remove event 1');
  click('Resume draft');
  ui.getByText(/2024-03-30/);
  cleanup();
  account = 'other';
  render(<RtiOrganizer />);
  fireEvent.click(screen.getByText('Open RTI organizer'));
  fireEvent.click(await screen.findByText('Resume draft'));
  screen.getByText(/No draft/);
});
it('retries failures and shows amendments without treating conflicts as current', async () => {
  const rows = structuredClone(sources);
  rows[1].versions.push({
    ...rows[1].versions[0],
    version: 2,
    status: 'conflicting',
  });
  render(
    <RtiOrganizer
      load={vi
        .fn()
        .mockRejectedValueOnce(Error())
        .mockResolvedValueOnce([])
        .mockResolvedValue(rows)}
    />,
  );
  fireEvent.click(screen.getByText('Open RTI organizer'));
  await screen.findByText(/unavailable or invalid/);
  fireEvent.click(screen.getByText('Retry guide'));
  await screen.findByText(/No references/);
  fireEvent.click(screen.getByText('Retry guide'));
  await screen.findByText(/superseded/);
  screen.getByText(/Timing source needs review/);
});
