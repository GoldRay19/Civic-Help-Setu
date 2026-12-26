// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import WardEstimates from './WardEstimates';
import { buildIndex, difference, money, readChecks } from './model';
import { statements } from './statements';

const first = statements[0];
const checked = Date.parse(first.checked);
afterEach(() => { cleanup(); sessionStorage.clear(); vi.restoreAllMocks(); });

it('maps March to the preceding financial year and compares like-for-like rupees', () => {
  const [group] = buildIndex(statements, checked);
  const [early, middle, late] = group.years;
  expect(early.start).toBe(2012);
  expect(money(early.spent.spent)).toBe('Unavailable');
  expect(money(middle.spent.spent)).toBe('₹0 INR');
  expect(difference(middle.budget, middle.revised, 'revised')).toBe(-126);
  expect(difference(early.revised, middle.revised, 'revised')).toBe(1129);
  expect(difference(middle.budget, late.budget, 'budget')).toBe(-1862);
  expect(difference(middle.spent, late.spent, 'spent')).toBeNull();
});

it('blocks unmatched cost centres, jurisdictions, unauthorised hosts and malformed records', () => {
  const [, west] = buildIndex(statements, checked);
  const [year] = west.years;
  expect(year.budget.flags.has('conflicting')).toBe(true);
  expect(difference(year.budget, year.revised, 'revised')).toBeNull();
  for (const patch of [
    { scope: 'national' }, { url: 'https://portal.mcgm.gov.in.example.org/a.pdf' },
    { unit: 'lakh' }, { gl: 'unknown' }, { status: 'approved' }, { review: '' },
    { asOf: '2013-02-30' }, { checked: 'invalid' }, { spent: -1 }, { estimate: undefined },
  ]) expect(() => buildIndex([{ ...first, ...patch }], checked)).toThrow();
});

it('preserves amended statements, rejects duplicates and blocks stale comparisons', () => {
  const newer = { ...first, version: 2, checked: '2026-12-27T00:00:00Z', review: 'Source rechecked' };
  const [{ years }] = buildIndex([newer, first], Date.parse(newer.checked));
  expect(years[0].history[0].flags.has('superseded')).toBe(true);
  expect(years[0].revised.version).toBe(2);
  expect(() => buildIndex([first, first], checked)).toThrow(/Duplicate/);
  expect(() => buildIndex([newer], Date.parse(newer.checked))).toThrow(/revision/);
  const stale = buildIndex(statements, checked + 90 * 86400000)[0].years[1];
  expect(stale.budget.flags.has('stale')).toBe(true);
  expect(difference(stale.budget, stale.revised, 'revised')).toBeNull();
  for (const status of ['unavailable', 'unverified']) {
    const record = buildIndex([{ ...first, status }], checked)[0].years[0].revised;
    expect(record.flags.has(status)).toBe(true);
  }
});

it('allows only checklist state in drafts and denies public record changes', () => {
  for (const raw of ['invalid', '{"estimate":0}', '[true]', '[true,false,true,"admin"]'])
    expect(() => readChecks(raw)).toThrow();
});

it('announces offline, loading, failure and empty states and restores focus after retry', async () => {
  const load = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce([]).mockResolvedValue(statements);
  render(<WardEstimates load={load} />);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  fireEvent(window, new Event('offline'));
  expect(screen.getByText(/Offline\./)).toBeTruthy();
  fireEvent.click(screen.getByText('Compare budget years'));
  expect(screen.getByText(/Loading statements/)).toBeTruthy();
  fireEvent.click(await screen.findByText('Retry statements'));
  await screen.findByText(/No statements in this archive/);
  fireEvent.click(screen.getByText('Retry statements'));
  expect(await screen.findByLabelText('Ward and project')).toBe(document.activeElement);
});

it('isolates checks by project and year and prints sources with unofficial progress', async () => {
  render(<WardEstimates />);
  fireEvent.click(screen.getByText('Compare budget years'));
  const select = await screen.findByLabelText('Ward and project');
  const choose = value => fireEvent.change(select, { target: { value } });
  choose(first.gl);
  fireEvent.click(screen.getByLabelText(/Match the ward/));
  fireEvent.click(screen.getByText('Save checks'));
  expect(screen.getByText('1 of 2 essential checks complete')).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Earlier financial year'), { target: { value: '0' } });
  fireEvent.click(screen.getByText('Restore checks'));
  expect(screen.getByText(/No saved review/)).toBeTruthy();
  choose(statements.at(-1).gl);
  expect(screen.getByText('0 of 2 essential checks complete')).toBeTruthy();
  choose(first.gl);
  fireEvent.click(screen.getByText('Restore checks'));
  expect(screen.getByLabelText(/Match the ward/).checked).toBe(true);
  vi.spyOn(window, 'print').mockImplementation(() => {
    const output = document.querySelector('.ward-estimates-print').textContent;
    expect(output).toContain(statements[1].url);
    expect(output).toContain('unofficial');
    expect(output).toContain('[x]');
  });
  fireEvent.click(screen.getByText('Print comparison'));
  expect(window.print).toHaveBeenCalledOnce();
  expect(document.body.classList.contains('print-ward-estimates')).toBe(false);
  fireEvent.click(screen.getByText('Clear checks'));
  expect(sessionStorage.length).toBe(0);
});
