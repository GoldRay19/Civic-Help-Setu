// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import ServiceGuarantee from './ServiceGuarantee';
import { validate, health } from './model';
import rows from './sources';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const now = Date.parse('2026-12-28');
const row = rows[0],
  ref = row.references[0];
it('validates dates, jurisdiction, duplicates and completeness', () => {
  expect(validate(rows)).toBe(rows);
  for (const patch of [
    { state: 'Odisha' },
    { references: [] },
    { first: '' },
    { references: [{ ...ref, checked: '2026-02-30' }] },
  ])
    expect(() => validate([{ ...row, ...patch }])).toThrow();
  expect(() => validate([row, row])).toThrow();
});
it('expires references at 90 days', () => {
  expect(health(ref, now + 89 * 86400000)).toBe('checked');
  expect(health(ref, now + 90 * 86400000)).toBe('stale');
  expect(health(ref, now - 1)).toBe('unverified');
});
function open(load) {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  render(<ServiceGuarantee load={load} />);
  fireEvent.click(screen.getByText('Compare service guarantees'));
}
it('focuses the category and keeps appeal routes separate', async () => {
  open();
  const field = await screen.findByLabelText('Certificate category');
  expect(document.activeElement).toBe(field);
  expect(screen.getByText('15 days')).toBeTruthy();
  expect(screen.getByText(/10 days in the revised/)).toBeTruthy();
  expect(screen.getByText(/no verified automatic grant/)).toBeTruthy();
  fireEvent.change(field, { target: { value: 'Residence' } });
  expect(screen.getByText(/Conflict/)).toBeTruthy();
  const state = screen.getByLabelText('State coverage');
  fireEvent.change(state, { target: { value: 'Odisha' } });
  expect(screen.queryByText(/Conflict/)).toBeNull();
  expect(screen.getByText(/Revision — Collector/)).toBeTruthy();
  fireEvent.change(state, { target: { value: 'other' } });
  expect(screen.getByRole('status').textContent).toMatch(/No matching/);
});
it('handles failure and empty responses then suppresses stale or unavailable timelines', async () => {
  open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        {
          ...row,
          references: [
            { ...ref, status: 'unavailable' },
            { ...row.references[1], checked: '2025-01-01' },
          ],
        },
      ]),
  );
  fireEvent.click(await screen.findByText('Retry sources'));
  await screen.findByText(/No schedules listed/);
  fireEvent.click(screen.getByText('Retry sources'));
  await screen.findByRole('alert');
  expect(screen.getByText(/· unavailable/)).toBeTruthy();
  expect(screen.getByText(/· stale/)).toBeTruthy();
  expect(screen.queryByText('15 days')).toBeNull();
  expect(screen.getAllByRole('link')).toHaveLength(1);
});
