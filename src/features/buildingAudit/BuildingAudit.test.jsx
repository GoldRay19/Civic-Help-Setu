// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import BuildingAudit from './BuildingAudit';
import { validate, health, check } from './model';
import { buildings, reporting } from './sources';
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
const now = Date.parse('2026-12-28');
const row = buildings[0],
  ref = row.report;
it('validates sources, jurisdiction and duplicates', () => {
  validate({ buildings, reporting });
  for (const patch of [
    { id: 'panaji' },
    { findings: { other: 'unknown' } },
    { report: { ...ref, checked: '2026-02-30' } },
  ])
    expect(() =>
      validate({ buildings: [{ ...row, ...patch }], reporting }),
    ).toThrow();
  expect(() => validate({ buildings: [row, row], reporting })).toThrow();
  expect(health(ref, now + 89 * 86400000)).toBe('checked');
  expect(health(ref, now + 90 * 86400000)).toBe('stale');
});
it('validates date and observation choices', () => {
  const entry = {
    feature: 'lift',
    note: 'Could not check',
    date: '2026-12-28',
  };
  expect(check(entry, [], now)).toBe('');
  for (const patch of [
    { date: '2026-12-29' },
    { note: 'unknown' },
    { feature: '' },
  ])
    expect(check({ ...entry, ...patch }, [], now)).toBeTruthy();
});
function open(load) {
  vi.spyOn(Date, 'now').mockReturnValue(now);
  render(<BuildingAudit load={load} />);
  fireEvent.click(screen.getByText('Explore audits and repairs'));
}
const change = (label, value) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const choose = (value) => change('District and building', value);
it('focuses the selector and keeps observations separate from public evidence', async () => {
  open();
  expect(await screen.findByRole('combobox')).toBe(document.activeElement);
  choose('upsc');
  change('Facility', 'lift');
  change('Observation or follow-up', 'Barrier observed');
  change('Observation date', '2026-01-01');
  const add = () => fireEvent.click(screen.getByText('Add private update'));
  add();
  add();
  expect(screen.getByRole('alert').textContent).toMatch(/Already recorded/);
  expect(screen.getByText(/One accessible lift/)).toBeTruthy();
  choose('panaji');
  expect(screen.getByText(/Cluster work reported complete/)).toBeTruthy();
  expect(screen.queryByRole('listitem')).toBeNull();
  choose('pwd');
  expect(screen.getByText(/Move planned/)).toBeTruthy();
  choose('upsc');
  fireEvent.click(screen.getByRole('button', { name: 'Remove update 1' }));
  expect(screen.queryByRole('listitem')).toBeNull();
  choose('other');
  expect(screen.getByRole('status').textContent).toMatch(/No record/);
});
it('retries unavailable and empty directories and pauses stale findings', async () => {
  open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce({ buildings: [], reporting })
      .mockResolvedValueOnce({
        buildings: [
          {
            ...row,
            report: { ...ref, checked: '2025-01-01' },
            contact: { ...row.contact, status: 'unavailable' },
          },
        ],
        reporting,
      }),
  );
  fireEvent.click(await screen.findByText('Retry directory'));
  await screen.findByText(/No buildings indexed/);
  fireEvent.click(screen.getByText('Retry directory'));
  await screen.findByRole('combobox');
  choose('upsc');
  expect(screen.getByRole('alert').textContent).toMatch(/paused/);
  expect(screen.queryByText(row.detail)).toBeNull();
  expect(screen.queryByRole('link', { name: /upsc.gov.in/ })).toBeNull();
});
