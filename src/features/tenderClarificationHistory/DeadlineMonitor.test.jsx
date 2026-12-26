// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import DeadlineMonitor from './DeadlineMonitor';
import { buildMonitor, draftKey, restoreChecks } from './deadlineModel';
import { notices } from './deadlineSources';

const [first, second, other] = notices;
const checked = Date.parse(first.checked);
afterEach(() => { cleanup(); sessionStorage.clear(); vi.restoreAllMocks(); });

it('orders extensions, separates tender references and distinguishes opening from submission', () => {
  const [group, separate] = buildMonitor([second, first, other], checked);
  expect(group.versions[0].flags.has('superseded')).toBe(true);
  expect(group.versions[1].change).toBe('Deadline extended');
  expect(group.versions[1].closing).toBe('2025-10-28 15:00');
  expect(group.versions[1].opening).toBe('2025-10-28 16:00');
  expect(separate.versions[0].flags.has('conflicting')).toBe(true);
  expect(draftKey(group)).not.toBe(draftKey(separate));
});

it('rejects duplicate versions, invalid dates, wrong jurisdictions and unsupported sources', () => {
  for (const change of [
    { scope: 'municipal' }, { url: 'https://example.org/file.pdf' }, { issued: '2025-02-29' },
    { opening: '2025-10-25 24:00' }, { checked: 'invalid' }, { review: '' }, { status: 'approved' },
  ]) expect(() => buildMonitor([{ ...first, ...change }], checked)).toThrow();
  expect(() => buildMonitor([first, first], checked)).toThrow(/Duplicate/);
  expect(() => buildMonitor([first, { ...second, url: first.url }], checked)).toThrow(/Duplicate/);
});

it('marks expiry, missing links, conflicts and unavailable records without assuming a deadline', () => {
  const change = closing => buildMonitor([{ ...first, closing }], checked)[0].versions[0].change;
  expect(change(first.previous)).toBe('Closing unchanged');
  expect(change('2025-10-17 12:00')).toBe('Earlier closing');
  expect(change(null)).toBe('Change unknown');
  const read = (rows, time = checked) => buildMonitor(rows, time)[0].versions.at(-1).flags;
  expect(read([first], checked + 90 * 86400000).has('stale')).toBe(true);
  expect(read([second]).has('incomplete')).toBe(true);
  expect(read([{ ...first, closing: null, status: 'unavailable' }])).toEqual(new Set(['unavailable', 'incomplete']));
  expect(read([first, { ...second, previous: first.previous }]).has('conflicting')).toBe(true);
  expect(read([{ ...first, status: 'unverified' }]).has('unverified')).toBe(true);
});

it('limits recovery to checkmarks without granting publication rights', () => {
  for (const raw of ['{"status":"verified"}', '[0,0]', '[4]', '["admin"]', 'broken'])
    expect(() => restoreChecks(raw)).toThrow();
  expect(restoreChecks('[2,3]')).toEqual([2,3]);
});

it('announces offline, loading, failed and empty states, retries and moves focus', async () => {
  const load = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce([]).mockResolvedValue(notices);
  render(<DeadlineMonitor load={load} />);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  fireEvent(window, new Event('offline'));
  expect(screen.getByText(/Offline\./)).toBeTruthy();
  fireEvent.click(screen.getByText('Compare published deadlines'));
  expect(screen.getByText(/Loading amendments/)).toBeTruthy();
  fireEvent.click(await screen.findByText('Retry amendments'));
  await screen.findByText(/No amendments/);
  fireEvent.click(screen.getByText('Retry amendments'));
  expect(await screen.findByLabelText('Published tender')).toBe(document.activeElement);
});

it('isolates saved checks, prints cited versions and clears the draft', async () => {
  render(<DeadlineMonitor />);
  fireEvent.click(screen.getByText('Compare published deadlines'));
  const select = await screen.findByLabelText('Published tender');
  const choose = index => fireEvent.change(select, { target: { value: select.options[index].value } });
  choose(1);
  fireEvent.click(screen.getByLabelText(/Match the tender/));
  fireEvent.click(screen.getByLabelText(/Optional/));
  expect(screen.getByText('1 of 3 essential checks complete')).toBeTruthy();
  fireEvent.click(screen.getByText('Save checks'));
  choose(2);
  fireEvent.click(screen.getByText('Restore checks'));
  expect(screen.getByText(/No saved checklist/)).toBeTruthy();
  choose(1);
  fireEvent.click(screen.getByText('Restore checks'));
  expect(screen.getByLabelText(/Match the tender/).checked).toBe(true);
  vi.spyOn(window, 'print').mockImplementation(() => {
    expect(document.body.classList.contains('printing-deadlines')).toBe(true);
    const output = document.querySelector('.deadline-print').textContent;
    for (const text of [first.url, second.url, '[x]', 'unofficial']) expect(output).toContain(text);
  });
  fireEvent.click(screen.getByText('Print deadline review'));
  expect(window.print).toHaveBeenCalledOnce();
  expect(document.body.classList.contains('printing-deadlines')).toBe(false);
  fireEvent.click(screen.getByText('Clear checks'));
  expect(sessionStorage.length).toBe(0);
});
