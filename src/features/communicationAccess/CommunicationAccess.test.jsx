// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import CommunicationAccess from './CommunicationAccess';
import { validate, health, draft } from './model';
import rows from './sources';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const now = Date.parse('2026-12-28');
const row = rows[0],
  ref = row.sources[0];
it('checks dates, authorities and duplicate offices', () => {
  expect(validate(rows)).toBe(rows);
  for (const patch of [
    { id: 'chennai' },
    { sources: [] },
    { sources: [{ ...ref, checked: '2026-02-30' }] },
  ])
    expect(() => validate([{ ...row, ...patch }])).toThrow();
  expect(() => validate([row, row])).toThrow();
  expect(health(ref, now + 89 * 86400000)).toBe('checked');
  expect(health(ref, now + 90 * 86400000)).toBe('stale');
});
it('only includes known requests', () => {
  expect(draft(['private entry'])).toBe('');
  expect(
    draft(['Accessible notices', 'Accessible notices']).match(/screen-reader/g),
  ).toHaveLength(1);
});
function open(load) {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  render(<CommunicationAccess load={load} />);
  fireEvent.click(screen.getByText('Find communication support'));
}
const choose = (value) =>
  fireEvent.change(screen.getByLabelText('Office and jurisdiction'), {
    target: { value },
  });
it('focuses the directory, validates and clears selections across offices', async () => {
  open();
  expect(await screen.findByRole('combobox')).toBe(document.activeElement);
  choose('islrtc');
  expect(screen.getByText(/Monday to Friday/)).toBeTruthy();
  const preview = () => fireEvent.click(screen.getByText('Preview request'));
  preview();
  expect(screen.getByRole('alert')).toBeTruthy();
  fireEvent.click(screen.getByLabelText('Accessible notices'));
  fireEvent.click(screen.getByLabelText('Indian Sign Language interpreter'));
  preview();
  expect(screen.getByRole('status').textContent).toMatch(
    /interpreter.*screen-reader/,
  );
  choose('chennai');
  expect(screen.getByLabelText('Accessible notices').checked).toBe(false);
  expect(screen.queryByText(/Monday to Friday/)).toBeNull();
  expect(screen.getByText(/Tamil Nadu directory/)).toBeTruthy();
  choose('ernakulam');
  expect(screen.getByText(/Kerala public grievance/)).toBeTruthy();
  choose('other');
  expect(screen.getByRole('status').textContent).toMatch(/No verified/);
});
it('retries failure and empty results and withholds stale availability', async () => {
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
  fireEvent.click(await screen.findByText('Retry directory'));
  await screen.findByText(/No offices listed/);
  fireEvent.click(screen.getByText('Retry directory'));
  await screen.findByRole('combobox');
  choose('islrtc');
  expect(screen.getByRole('alert').textContent).toMatch(/paused/);
  expect(screen.queryByText(row.availability)).toBeNull();
  expect(screen.getAllByRole('link')).toHaveLength(1);
});
