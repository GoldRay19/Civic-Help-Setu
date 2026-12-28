// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import AnganwadiFollowUp from './AnganwadiFollowUp';
import { validate, health, check } from './model';
import { districts, national } from './sources';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const now = Date.parse('2026-12-28');
const row = districts[0],
  ref = row.local[0];
it('validates sources and jurisdiction', () => {
  validate({ districts, national });
  for (const patch of [
    { id: 'khordha' },
    { channels: [] },
    { local: [{ ...ref, checked: '2026-02-30' }] },
  ])
    expect(() =>
      validate({ districts: [{ ...row, ...patch }], national }),
    ).toThrow();
  expect(() => validate({ districts: [row, row], national })).toThrow();
  expect(health(ref, now + 89 * 86400000)).toBe('checked');
  expect(health(ref, now + 90 * 86400000)).toBe('stale');
});
it('rejects future dates and free text', () => {
  const entry = { feature: 'meal', note: 'Service missed', date: '2026-12-28' };
  expect(check(entry, [], now)).toBe('');
  for (const patch of [
    { date: '2026-12-29' },
    { note: 'private text' },
    { feature: '' },
  ])
    expect(check({ ...entry, ...patch }, [], now)).toBeTruthy();
});
function open(load) {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  render(<AnganwadiFollowUp load={load} />);
  fireEvent.click(screen.getByText('Check services and report options'));
}
const change = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const choose = (value) => change('State and district', value);
it('focuses district search, prepares a report and isolates logs', async () => {
  open();
  expect(await screen.findByRole('combobox')).toBe(document.activeElement);
  choose('lucknow');
  change('Service affected', 'meal');
  change('Observation or follow-up', 'Service missed');
  change('Observation date', '2026-01-01');
  const add = () => fireEvent.click(screen.getByText('Add private update'));
  add();
  add();
  expect(screen.getByRole('alert').textContent).toMatch(/Already recorded/);
  expect(
    screen.getByText(/Cooked meal or snack on 2026-01-01 in Lucknow/),
  ).toBeTruthy();
  choose('khordha');
  expect(screen.getByText(/DSWO/)).toBeTruthy();
  expect(screen.queryByRole('listitem')).toBeNull();
  choose('lucknow');
  fireEvent.click(screen.getByRole('button', { name: 'Remove update 1' }));
  expect(screen.queryByRole('listitem')).toBeNull();
  choose('other');
  expect(screen.getByRole('status').textContent).toMatch(/No local route/);
});
it('retries failed and empty directories and hides stale instructions', async () => {
  open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce({ districts: [], national })
      .mockResolvedValueOnce({
        districts: [
          {
            ...row,
            local: [
              { ...ref, checked: '2025-01-01' },
              { ...row.local[1], status: 'unavailable' },
            ],
          },
        ],
        national,
      }),
  );
  fireEvent.click(await screen.findByText('Retry directory'));
  await screen.findByText(/No districts indexed/);
  fireEvent.click(screen.getByText('Retry directory'));
  await screen.findByRole('combobox');
  choose('lucknow');
  expect(screen.getAllByRole('alert')).toHaveLength(2);
  expect(screen.queryByText(ref.summary)).toBeNull();
  expect(screen.queryByRole('link', { name: /lucknow.nic.in/ })).toBeNull();
});
