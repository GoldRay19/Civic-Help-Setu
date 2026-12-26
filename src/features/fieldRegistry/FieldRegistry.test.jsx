// @vitest-environment jsdom

import { afterEach, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import FieldRegistry from './FieldRegistry';
import { registry } from './model';
import { forms } from './sources';

const first = forms[0];
const now = Date.parse(first.checked);
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  sessionStorage.clear();
  vi.useRealTimers();
});

it('isolates offices and rejects mismatched sources, dates and duplicates', () => {
  expect(registry(forms, now)[0].jurisdiction).not.toBe(
    registry(forms, now)[1].jurisdiction,
  );
  for (const patch of [
    { url: forms[1].url },
    { office: 'municipal' },
    { date: '2025-02-29' },
    { fields: {} },
    { checked: null },
    { note: '' },
  ]) {
    expect(() => registry([{ ...first, ...patch }], now)).toThrow();
  }
  expect(() => registry([first, first], now)).toThrow(/Duplicate/);
});

it('retains prior revisions and separates expiry from conflicts', () => {
  const next = {
    ...first,
    version: 2,
    status: 'conflicting',
    fields: { name: first.fields.name },
  };
  const [row] = registry([next, first], now + 91 * 86400000);
  expect(row.warnings).toEqual(['conflicting', 'stale', 'incomplete']);
  expect(row.prior[0].version).toBe(1);
  expect(registry(forms, now)[0].warnings).toEqual([]);
});

async function open(load = async () => forms) {
  vi.setSystemTime(now);
  render(<FieldRegistry load={load} />);
  await act(async () => {
    fireEvent.click(screen.getByText('Compare form fields'));
  });
}

it('focuses the field, restores only matching personal checks and prints sources', async () => {
  await open();
  const field = await screen.findByLabelText('Field');
  expect(document.activeElement).toBe(field);
  const box = () => screen.getAllByRole('checkbox')[0];
  fireEvent.click(box());
  fireEvent.change(field, { target: { value: 'birth' } });
  expect(box().checked).toBe(false);
  fireEvent.change(field, { target: { value: 'name' } });
  expect(box().checked).toBe(true);
  fireEvent.change(screen.getByLabelText('Issuing office'), {
    target: { value: 'eci/form-6' },
  });
  expect(box().checked).toBe(false);
  const print = vi.spyOn(window, 'print').mockImplementation(() => {
    expect(document.body.classList.contains('printing-fields')).toBe(true);
  });
  fireEvent.click(screen.getByText('Print comparison'));
  expect(print).toHaveBeenCalledOnce();
  expect(
    within(document.querySelector('.field-print')).getAllByRole('link', {
      hidden: true,
    }),
  ).toHaveLength(2);
});

it('retries after validation failure and empty results and tolerates denied storage', async () => {
  await open(
    vi
      .fn()
      .mockResolvedValueOnce([{}])
      .mockResolvedValueOnce([])
      .mockResolvedValue(forms),
  );
  await screen.findByText(/Cannot load/);
  await act(async () => {
    fireEvent.click(screen.getByText('Retry'));
  });
  await screen.findByText(/No forms/);
  await act(async () => {
    fireEvent.click(screen.getByText('Retry'));
  });
  await screen.findByLabelText('Field');
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error();
  });
  fireEvent.click(screen.getAllByRole('checkbox')[0]);
  expect(screen.getByText(/Storage unavailable/)).toBeTruthy();
});
