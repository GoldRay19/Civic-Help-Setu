// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import TransferAnalyzer from './TransferAnalyzer';
import { validate, health, check, advice } from './model';
import rows from './sources';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const now = Date.parse('2026-12-28');
const row = rows[0],
  ref = row.sources[0];
it('validates authorities and expires stale guidance', () => {
  expect(validate(rows)).toBe(rows);
  for (const patch of [
    { id: 'tn' },
    { sources: [] },
    { sources: [{ ...ref, checked: '2026-02-30' }] },
  ])
    expect(() => validate([{ ...row, ...patch }])).toThrow();
  expect(health(ref, now + 89 * 86400000)).toBe('checked');
  expect(health(ref, now + 90 * 86400000)).toBe('stale');
});
it('rejects invalid dates and missing reasons', () => {
  const entry = {
    type: 'transfer',
    office: 'Revenue',
    date: '2026-12-28',
    reason: 'Reason unclear',
  };
  expect(check(entry, [], now)).toBe('');
  for (const patch of [
    { reason: '' },
    { date: '2026-02-30' },
    { date: '2026-12-29' },
    { office: '' },
  ])
    expect(check({ ...entry, ...patch }, [], now)).toBeTruthy();
  expect(advice(row, [entry, entry])).toMatch(/appears again/);
});
it('distinguishes requests for details, appeals and reopening', () => {
  const log = [{ type: 'disposed', reason: 'Reply lacks details' }];
  expect(advice(row, log)).toMatch(/fresh grievance/);
  expect(advice(rows[1], log)).toMatch(/1100/);
  expect(advice(rows[2], log)).toMatch(/Give Feedback/);
  expect(advice(row, [{ type: 'review' }])).toMatch(/does not establish/);
});
function open(load) {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  render(<TransferAnalyzer load={load} />);
  fireEvent.click(screen.getByText('Analyze grievance history'));
}
const change = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
it('focuses the portal and isolates, sorts and removes events', async () => {
  open();
  expect(await screen.findByLabelText('Grievance portal')).toBe(
    document.activeElement,
  );
  change('Grievance portal', 'tn');
  change('Handling office', 'Revenue');
  change('Event date', '2026-12-03');
  change('Portal event', 'disposed');
  change('Reason or outcome', 'Reply lacks details');
  const add = () => fireEvent.click(screen.getByText('Add to my timeline'));
  add();
  add();
  expect(screen.getByRole('alert').textContent).toMatch(/Already recorded/);
  change('Portal event', 'transfer');
  change('Reason or outcome', 'District changed');
  change('Event date', '2026-12-01');
  add();
  expect(screen.getAllByRole('listitem')[0].textContent).toMatch(/Transferred/);
  expect(screen.getByRole('status').textContent).toMatch(/1100/);
  change('Grievance portal', 'up');
  expect(screen.queryByRole('listitem')).toBeNull();
  change('Grievance portal', 'tn');
  fireEvent.click(screen.getByRole('button', { name: /Remove event 2/ }));
  expect(screen.getByRole('status').textContent).toMatch(/receiving district/);
  fireEvent.click(screen.getByText('Clear this timeline'));
  expect(screen.queryByRole('listitem')).toBeNull();
});
it('retries failed and empty loads and pauses unavailable routes', async () => {
  open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          ...row,
          sources: [
            { ...ref, status: 'unavailable' },
            { ...row.sources[1], checked: '2025-01-01' },
          ],
        },
      ]),
  );
  fireEvent.click(await screen.findByText('Retry sources'));
  await screen.findByText(/No portals listed/);
  fireEvent.click(screen.getByText('Retry sources'));
  await screen.findByRole('combobox');
  change('Grievance portal', 'central');
  expect(screen.getByRole('alert').textContent).toMatch(/paused/);
  expect(screen.queryByText(row.route)).toBeNull();
  expect(screen.getAllByRole('link')).toHaveLength(1);
});
