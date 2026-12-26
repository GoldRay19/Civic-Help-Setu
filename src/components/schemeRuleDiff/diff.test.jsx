// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import { historyFor, compare } from './model';
import { versions } from './versions';
import SchemeRuleDiff from './SchemeRuleDiff';

const [a, b] = versions,
  now = Date.parse(a.checked);
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});
it('orders amendments and separates changes from retained and missing excerpts', () => {
  const [old, next] = historyFor([b, a], now);
  expect(old.flags).toContain('superseded');
  expect(compare(old, next).map((c) => c[1])).toEqual(['Changed', 'Unchanged']);
  const one = { ...a, rules: a.rules.slice(1) };
  expect(compare(one, b)[0][1]).toBe('Added to snapshot');
  expect(compare(a, { ...b, rules: one.rules })[0][1]).toBe(
    'Removed from snapshot',
  );
});
it('rejects invalid dates, missing evidence, duplicates and cross jurisdiction matches', () => {
  for (const patch of [
    { effective: '2019-02-29' },
    { url: 'https://example.org/' },
    { rules: [] },
    { note: '' },
    { checked: null },
    { jurisdiction: 'District' },
    { rules: [a.rules[0], a.rules[0]] },
  ]) {
    expect(() => historyFor([{ ...a, ...patch }], now)).toThrow();
  }
  expect(() => historyFor([a, a], now)).toThrow(/Duplicate/);
  expect(() => compare(a, { ...b, jurisdiction: 'State' })).toThrow();
});
it('flags conflicts, expiry and unavailable sources', () => {
  const rows = historyFor(
    [a, { ...b, effective: a.effective, status: 'unavailable' }],
    now + 91 * 86400000,
  );
  expect(
    rows.every(
      (r) => r.flags.includes('conflicting') && r.flags.includes('stale'),
    ),
  ).toBe(true);
  expect(rows.some((r) => r.flags.includes('unavailable'))).toBe(true);
  expect(historyFor([b], now + 90 * 86400000)[0].flags).toEqual([]);
});
async function click(label) {
  await act(async () => {
    fireEvent.click(screen.getByText(label));
  });
}
it('focuses the amendment, recovers only ticks, prints citations and clears the draft', async () => {
  vi.setSystemTime(now);
  const open = async () => {
    render(<SchemeRuleDiff />);
    await click('Compare PM-KISAN rules');
  };
  await open();
  expect(document.activeElement).toBe(screen.getByRole('combobox'));
  fireEvent.click(screen.getAllByRole('checkbox')[0]);
  expect(JSON.parse(sessionStorage.getItem(sessionStorage.key(0)))).toEqual([
    true,
    false,
    false,
    false,
  ]);
  cleanup();
  await open();
  expect(screen.getByText(/1 of 2 required/)).toBeTruthy();
  vi.spyOn(window, 'print').mockImplementation(() =>
    expect(document.querySelector('.scheme-print a').href).toBe(a.url),
  );
  await click('Print rule summary');
  expect(window.print).toHaveBeenCalledOnce();
  await click('Clear review');
  expect(sessionStorage.length).toBe(0);
});
it('recovers from failure and incomplete history without storage permission', async () => {
  vi.setSystemTime(now);
  render(
    <SchemeRuleDiff
      load={vi
        .fn()
        .mockRejectedValueOnce(Error())
        .mockResolvedValueOnce([a])
        .mockResolvedValue(versions)}
    />,
  );
  await click('Compare PM-KISAN rules');
  expect(screen.getByText(/Could not load/)).toBeTruthy();
  await click('Retry');
  expect(screen.getByText(/Too few/)).toBeTruthy();
  await click('Retry');
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error();
  });
  fireEvent.click(screen.getAllByRole('checkbox')[0]);
  expect(screen.getByText(/Storage unavailable/)).toBeTruthy();
});

it('does not present same-day conflicts as a verified amendment', async () => {
  vi.setSystemTime(now);
  render(
    <SchemeRuleDiff load={async () => [a, { ...b, effective: a.effective }]} />,
  );
  await click('Compare PM-KISAN rules');
  expect(screen.getAllByText(/Conflicting sources/)).toHaveLength(2);
  expect(screen.queryByText('Changed')).toBeNull();
});

it('ignores attempts to replace public rules using a session draft', async () => {
  vi.setSystemTime(now);
  sessionStorage.setItem(
    'scheme-v1:pm-kisan:original:expansion',
    JSON.stringify({ status: 'Granted', rules: [] }),
  );
  render(<SchemeRuleDiff />);
  await click('Compare PM-KISAN rules');
  expect(screen.queryByText(/Granted/)).toBeNull();
  expect(screen.getByText(/0 of 2 required/)).toBeTruthy();
  expect(screen.getAllByText('Changed')).toHaveLength(2);
});
