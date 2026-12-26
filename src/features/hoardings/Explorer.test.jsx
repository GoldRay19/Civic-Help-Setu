// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import {
  render,
  cleanup,
  screen,
  within,
  fireEvent,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Explorer from './Explorer';
import archive from './records';
import { day, indiaDay, validity, select, parse } from './model';
const now = Date.parse(archive.sources.d.checked);
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
it('keeps an inclusive end date until Indian midnight', () => {
  expect(day('2023-02-29')).toBe(false);
  const period = { start: '2024-02-01', end: '2024-02-29' };
  const midnight = Date.parse('2024-02-29T18:30:00Z');
  expect(validity(period, indiaDay(midnight - 1))).toMatch(/Within/);
  expect(validity(period, indiaDay(midnight))).toMatch(/expired/);
  expect(validity({}, indiaDay(now))).toMatch(/incomplete/);
});
it('matches shared wards, references and multiple agencies without duplicate listings', () => {
  const d = structuredClone(archive);
  d.records[0].wards.push('H/West');
  const { records } = parse(d, now);
  expect(select(records, 'H/West', 'SL/OD')).toHaveLength(3);
  expect(select(records, 'D', '790754702')).toHaveLength(1);
  expect(select(records, 'H/West', 'MSRDC')).toHaveLength(1);
});
it('rejects conflicting versions, unsafe links, invalid dates and jurisdiction errors', () => {
  for (const change of [
    (d) => (d.sources.civic.url = 'https://example.org/'),
    (d) => (d.records[0].body = 'Other'),
    (d) => (d.records[0].wards = ['H/West']),
    (d) => (d.records[0].notices[0].end = '2023-02-29'),
    (d) => d.records[0].notices.push(d.records[0].notices[0]),
  ]) {
    const d = structuredClone(archive);
    change(d);
    expect(() => parse(d, now)).toThrow();
  }
  expect(() => parse(archive, now - 1)).toThrow();
});
function open(load) {
  vi.setSystemTime(now + 91 * 86400000);
  render(
    <MemoryRouter>
      <Explorer load={load} />
    </MemoryRouter>,
  );
  return within(screen.getByRole('region'));
}
it('filters, previews and prints independently of private observations', async () => {
  const ui = open();
  fireEvent.change(await ui.findByLabelText('Ward'), {
    target: { value: 'H/West' },
  });
  expect(ui.getByText(/Shared jurisdiction/)).toBeTruthy();
  expect(ui.getAllByText(/Stale reference/).length).toBeGreaterThan(0);
  fireEvent.change(ui.getByLabelText('Observed on'), {
    target: { value: '2025-01-01' },
  });
  fireEvent.click(ui.getByText('Prepare observation'));
  expect(ui.getByText(/Unverified resident/).textContent).toContain(
    'Bandra West',
  );
  expect(ui.getByText('1916').href).toBe('tel:1916');
  expect(ui.getByText('112').href).toBe('tel:112');
  vi.spyOn(window, 'print').mockImplementation(() => {
    const output = document.querySelector('.board-print').textContent;
    expect(output).not.toMatch(/Unverified resident|Peddar Road/);
    expect(output).toContain('Mahim');
  });
  fireEvent.click(ui.getByText('Print selected listings'));
  expect(window.print).toHaveBeenCalledOnce();
});
it('retries failed retrieval, retains amendments and labels unavailable sources', async () => {
  const d = structuredClone(archive);
  d.sources.d.url = null;
  const list = d.records[0].notices;
  list.push({
    ...list[0],
    version: 2,
    kind: 'Renewal',
    date: '2025-05-01',
    note: 'Fixture amendment',
  });
  const ui = open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce({ ...d, records: [] })
      .mockResolvedValue(d),
  );
  fireEvent.click(await ui.findByText('Retry'));
  await ui.findByText(/No listings/);
  fireEvent.click(ui.getByText('Retry'));
  await ui.findByText('Fixture amendment');
  expect(ui.getByText(/Earlier record/)).toBeTruthy();
  expect(ui.getAllByText(/Source unavailable/).length).toBeGreaterThan(0);
});
