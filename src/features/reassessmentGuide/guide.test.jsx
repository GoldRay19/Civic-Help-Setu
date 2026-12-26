// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import YearGuide from './YearGuide';
import archive from './archive';
import { amount, compare, day, parse, selectYear } from './model';

const now = Date.parse(archive[0].schedule.checked);
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it('validates whole rupees, dates, cross-city sources and conflicting amendments', () => {
  for (const bad of ['', '1e3', '-2', '0.01', '1234567890'])
    expect(amount(bad)).toBeNull();
  expect(day('2024-02-29')).toBe(true);
  expect(day('2025-02-29')).toBe(false);
  expect(() => parse(archive, now - 1)).toThrow();
  expect(() => parse([...archive, archive[0]], now)).toThrow();
  expect(() =>
    parse([{ ...archive[0], channels: archive[2].channels }], now),
  ).toThrow();
  expect(() => parse([{ ...archive[0], year: 2025 }], now)).toThrow();
});
it('calculates only marginal portions at both boundaries', () => {
  const row = selectYear(parse(archive, now), 'ndmc', 2026);
  expect(compare(row, '1000000', '1000001', 'single', false)).toEqual({
    difference: 1,
    previous: 200000,
    revised: 200000.25,
  });
  expect(compare(row, '2000000', '2000001', 'single', false).revised).toBe(
    450000.3,
  );
  expect(compare(row, '100', '0', 'single', false).difference).toBe(-100);
});
it('withholds rates for changed wards, mixed use, missing or expired schedules', () => {
  const [nd, , bmc] = parse(archive, now + 90 * 86400000);
  expect(nd.schedule.stale).toBe(false);
  const [stale] = parse(archive, now + 90 * 86400000 + 1);
  for (const [row, use, changed] of [
    [nd, 'mixed', false],
    [nd, 'single', true],
    [bmc, 'single', false],
    [stale, 'single', false],
  ]) {
    expect(compare(row, '1', '2', use, changed)).toEqual({ difference: 1 });
  }
});
function open(load) {
  vi.setSystemTime(now);
  render(<YearGuide load={load} />);
  fireEvent.click(screen.getByText(/Compare assessment years/));
  return within(screen.getByRole('region'));
}
it('focuses filters, compares examples, prints and clears across jurisdictions', async () => {
  const ui = open();
  const city = await ui.findByLabelText('Municipal body');
  expect(document.activeElement).toBe(city);
  const fill = (name, value) =>
    fireEvent.change(ui.getByLabelText(name), { target: { value } });
  fill('Property use', 'single');
  fireEvent.click(ui.getByLabelText(/Ward changed/));
  fill(/Prior sample/, '1000000');
  fill(/Revised sample/, '2000000');
  expect(ui.getByText(/Illustrative base tax/).textContent).toContain(
    '₹4,50,000',
  );
  fireEvent.click(ui.getByLabelText(/Keep payment receipts/));
  vi.spyOn(window, 'print').mockImplementation(() =>
    expect(document.querySelector('.annual-print').textContent).toContain(
      'Checked · Keep payment receipts',
    ),
  );
  fireEvent.click(ui.getByText('Print year comparison'));
  expect(window.print).toHaveBeenCalledOnce();
  fill('Municipal body', 'bmc');
  expect(ui.getByLabelText(/Prior sample/).value).toBe('');
  expect(ui.getByText(/within 15 days/)).toBeTruthy();
  expect(ui.queryByText(/Illustrative base tax/)).toBeNull();
});
it('recovers from retrieval failure and shows superseded revisions', async () => {
  const updated = {
    ...archive[0],
    version: 2,
    due: { ...archive[0].schedule, detail: 'Test amendment' },
  };
  const ui = open(
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce([])
      .mockResolvedValue([...archive, updated]),
  );
  fireEvent.click(await ui.findByText('Retry'));
  await ui.findByText(/No municipal/);
  fireEvent.click(ui.getByText('Retry'));
  await ui.findByText(/Test amendment/);
  expect(ui.getByText(/Superseded version 1/)).toBeTruthy();
});

it('withholds amounts for an unavailable schedule and resets on year changes', async () => {
  const unavailable = {
    ...archive[0],
    schedule: { ...archive[0].schedule, url: null },
  };
  const ui = open(async () => [unavailable, archive[1]]);
  await ui.findByText(/Source unavailable/);
  expect(ui.queryByText(/Annual base tax illustration/)).toBeNull();
  fireEvent.change(ui.getByLabelText(/Prior sample/), {
    target: { value: '200' },
  });
  fireEvent.change(ui.getByLabelText('Financial year'), {
    target: { value: '2025' },
  });
  expect(ui.getByLabelText(/Prior sample/).value).toBe('');
  expect(ui.getByText(/Annual base tax illustration/)).toBeTruthy();
});
