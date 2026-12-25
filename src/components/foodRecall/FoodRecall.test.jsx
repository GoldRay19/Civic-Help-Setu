// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import FoodRecall from './FoodRecall';
import { compare, histories, notices } from './notices';

afterEach(cleanup);
const [original] = notices;
const amended = { ...original, date: '2026-03-01', status: 'amended' };
const withdrawn = { ...original, date: '2026-03-02', status: 'withdrawn' };

it('allows name typos but never approximates codes', () => {
  const result = compare({ brand: 'Malabar Choic', batch: 'arc109' }, original);
  expect(result.checks[0]).toBe('One character different');
  expect(result.checks[2]).toBe('Same');
  expect(result.result).toMatch(/Possible/);
  expect(compare({ ...original.label, batch: 'ARC 108' }, original).result).toMatch(/Conflicting/);
});

it('keeps dates, lot and batch separate', () => {
  const fixture = { ...original, label: { lot: '001', manufacture: '2025-01', expiry: '2026-01-02' } };
  expect(compare({ batch: '001', lot: '1', manufacture: '2025/01', expiry: '2026-01' }, fixture).checks.slice(2,6))
    .toEqual(['Not listed', 'Different', 'Same', 'Different']);
  expect(compare({}, original).result).toMatch(/Insufficient/);
});

it('archives all revisions without presenting withdrawn advice', () => {
  const rows = [amended, withdrawn, original];
  expect(histories(rows)[0]).toEqual([withdrawn, amended, original]);
  render(<FoodRecall rows={rows} />);
  fireEvent.click(screen.getByText(/Food recall •/));
  expect(screen.queryByText(/Malabar/)).toBeNull();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByText(/Archived/)).toBeTruthy();
  expect(screen.getAllByRole('link')).toHaveLength(5);
  expect(screen.queryByText(/Agency advice/)).toBeNull();
});

it('resets manual review on edit and keeps observations off the URL', () => {
  render(<FoodRecall rows={[original]} />);
  fireEvent.click(screen.getByText(/Food recall •/));
  const batch = screen.getByLabelText('batch');
  fireEvent.change(batch, { target: { value: 'ARC109' } });
  fireEvent.click(screen.getByLabelText(/I checked/));
  expect(screen.getByLabelText(/I checked/).checked).toBe(true);
  fireEvent.change(batch, { target: { value: 'private' } });
  expect(screen.getByLabelText(/I checked/).checked).toBe(false);
  expect(window.location.href).not.toContain('private');
  fireEvent.click(screen.getByText('Clear label'));
  expect(batch.value).toBe('');
});
