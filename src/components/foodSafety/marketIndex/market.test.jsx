// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import MarketIndex from './MarketIndex';
import { records } from './records';
import { indexRecords } from './model';

const first = records[0],
  now = Date.parse(first.checked);
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it('maps each record to its official destination', () => {
  expect(
    indexRecords(records, now).map((r) => new URL(r.link).hostname),
  ).toEqual([
    'grievance.ladakh.gov.in',
    'delhijalboard.delhi.gov.in',
    'foscos.fssai.gov.in',
  ]);
});
it('rejects inconsistent dates, duplicate sources, incomplete data and jurisdiction swaps', () => {
  for (const patch of [
    { date: '2023-02-29' },
    { office: 'djb' },
    { url: 'https://example.org/' },
    { checked: null },
    { note: '' },
    { version: 0 },
  ])
    expect(() => indexRecords([{ ...first, ...patch }], now)).toThrow();
  expect(() => indexRecords([first, first], now)).toThrow(/Duplicate/);
  expect(() => indexRecords([first, { ...first, id: 'copy' }], now)).toThrow(
    /Duplicate/,
  );
});
it('keeps superseded reviews and warns on expiry and conflicts', () => {
  const [r] = indexRecords(
    [{ ...first, version: 2, status: 'conflicting' }, first],
    now + 91 * 86400000,
  );
  expect(r.flags).toEqual(['conflicting', 'stale']);
  expect(r.prior[0].version).toBe(1);
  expect(indexRecords([first], now + 90 * 86400000)[0].flags).toEqual([]);
});
async function click(label) {
  await act(async () => {
    fireEvent.click(screen.getByText(label));
  });
}
it('focuses the picker, separates personal progress and prints only selected citations', async () => {
  vi.setSystemTime(now);
  render(<MarketIndex />);
  await click('Browse market records');
  const select = screen.getByRole('combobox');
  expect(document.activeElement).toBe(select);
  const box = () => screen.getAllByRole('checkbox')[0];
  fireEvent.click(box());
  fireEvent.change(select, { target: { value: '1' } });
  expect(box().checked).toBe(false);
  vi.spyOn(window, 'print').mockImplementation(() => {
    expect(document.body.classList.contains('printing-market')).toBe(true);
    expect(document.querySelector('.market-print a').href).toBe(records[1].url);
    expect(document.querySelector('.market-print').textContent).not.toContain(
      'Kargil',
    );
  });
  await click('Print market checklist');
  expect(window.print).toHaveBeenCalledOnce();
  fireEvent.change(select, { target: { value: '0' } });
  expect(box().checked).toBe(true);
  await click('Clear checklist');
  expect(box().checked).toBe(false);
});
it('retries failure and empty states and works without storage permission', async () => {
  vi.setSystemTime(now);
  render(
    <MarketIndex
      load={vi
        .fn()
        .mockRejectedValueOnce(Error())
        .mockResolvedValueOnce([])
        .mockResolvedValue(records)}
    />,
  );
  await click('Browse market records');
  expect(screen.getByText(/Unable to load/)).toBeTruthy();
  await click('Retry');
  expect(screen.getByText(/No market/)).toBeTruthy();
  await click('Retry');
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error();
  });
  fireEvent.click(screen.getAllByRole('checkbox')[0]);
  expect(screen.getByText(/Storage unavailable/)).toBeTruthy();
});
it('does not allow session drafts to overwrite public records', async () => {
  vi.setSystemTime(now);
  sessionStorage.setItem(
    'market-v1:' + first.id + ':1',
    JSON.stringify({ status: 'Forged' }),
  );
  render(<MarketIndex />);
  await click('Browse market records');
  expect(screen.queryByText(/Forged/)).toBeNull();
  expect(screen.getByText(/0 of 2 required/)).toBeTruthy();
});
