// @vitest-environment jsdom
import { it, expect, vi, afterEach } from 'vitest';
import {
  cleanup,
  render,
  screen,
  fireEvent,
  within,
} from '@testing-library/react';
import InspectionIndex from './InspectionIndex';
import { day, filter, parse } from './model';
import archive from './records';

const now = Date.parse(archive.sources.food.checked);
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it('filters offices and identifies missing inspection years', () => {
  const { facilities } = parse(archive, now);
  expect(filter(facilities, 'Veterinary')[0].gaps).toEqual([2023]);
  expect(filter(facilities, 'Ichalkaranji Municipal')[0].environment).toBe(
    'mpcb',
  );
  expect(filter(facilities, 'unknown')).toEqual([]);
});
it('checks calendar boundaries and expiry', () => {
  expect(day('2024-02-29')).toBe(true);
  expect(day('2023-02-29')).toBe(false);
  expect(() => parse(archive, now - 1)).toThrow();
  expect(parse(archive, now + 90 * 86400000).sources.food.stale).toBe(false);
  expect(parse(archive, now + 90 * 86400000 + 1).sources.food.stale).toBe(true);
});
it('rejects cross-state references, duplicate revisions and missing translations', () => {
  for (const change of [
    (f) => (f.environment = 'mpcb'),
    (f) => f.records.push(f.records[0]),
    (f) => (f.records[0].hi = ''),
    (f) => (f.records[0].ref = 'food'),
  ]) {
    const d = structuredClone(archive);
    change(d.facilities[0]);
    expect(() => parse(d, now)).toThrow();
  }
});
function start(load) {
  vi.setSystemTime(now);
  render(<InspectionIndex load={load} />);
  fireEvent.click(screen.getByText('Browse inspection records'));
  return within(screen.getByRole('region'));
}
it('focuses search, switches languages, isolates authorities and prints public references', async () => {
  const ui = start();
  const search = await ui.findByRole('searchbox');
  expect(document.activeElement).toBe(search);
  fireEvent.change(search, { target: { value: 'Maharashtra' } });
  fireEvent.change(ui.getByLabelText('Category'), {
    target: { value: 'Permission' },
  });
  fireEvent.change(ui.getByLabelText('Summary language'), {
    target: { value: 'hi' },
  });
  expect(ui.getByText(/अक्टूबर 2027/).lang).toBe('hi');
  expect(ui.getByText(/Regional office/).href).toBe(archive.sources.mpcb.url);
  expect(ui.queryByText(/MCD311/)).toBeNull();
  vi.spyOn(window, 'print').mockImplementation(() =>
    expect(
      document.querySelector('.inspection-print').textContent,
    ).not.toContain('MCD311'),
  );
  fireEvent.click(ui.getByText(/Print selected/));
  expect(window.print).toHaveBeenCalledOnce();
});
it('retries retrieval, flags unavailable links and preserves permission amendments', async () => {
  const d = structuredClone(archive);
  d.sources.mpcb.broken = true;
  const list = d.facilities[1].records;
  list.push({
    ...list.find((r) => r.kind === 'Permission'),
    version: 3,
    en: 'Test amendment',
  });
  const ui = start(vi.fn().mockRejectedValueOnce(Error()).mockResolvedValue(d));
  fireEvent.click(await ui.findByText('Retry'));
  fireEvent.change(await ui.findByLabelText('Facility'), {
    target: { value: 'ichalkaranji' },
  });
  expect(ui.getByText('Test amendment')).toBeTruthy();
  expect(ui.getAllByText(/Superseded/)).toHaveLength(2);
  expect(ui.getByText(/Source unavailable/)).toBeTruthy();
});
it('keeps renewal history in date order and separates the two regulators', () => {
  const [delhi, maha] = parse(archive, now).facilities;
  const renewal = maha.records.find((r) => r.kind === 'Permission');
  expect(renewal.date).toBe('2024-12-26');
  expect(renewal.history[0].date).toBe('2022-02-08');
  expect(delhi.environment).toBe('dpcc');
});
