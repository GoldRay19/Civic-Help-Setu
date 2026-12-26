// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import ReleaseCalendar from './ReleaseCalendar';
import { draftKey, indexReleases, readDraft } from './model';
import { releases } from './sources';

const [april, , gap] = releases;
const checked = Date.parse(april.schedule[0].checked);
afterEach(() => { cleanup(); sessionStorage.clear(); vi.restoreAllMocks(); vi.useRealTimers(); });

it('compares the initial release and preserves the later final edition', () => {
  const [entry, next, missing] = indexReleases([...releases].reverse(), checked);
  expect(entry.period).toBe('2025-04');
  expect(entry.publications[0].flags.has('superseded')).toBe(true);
  expect(entry.publications[1].edition).toBe('final');
  expect(entry.result).toMatch(/as scheduled/);
  expect(next.followUp).toBe(false);
  expect(missing.result).toMatch(/Missing from index/);
  expect(draftKey(entry)).not.toBe(draftKey(next));
});

it('waits for the scheduled day to end in India and prioritises stale warnings', () => {
  const row = { ...gap, schedule: [{ ...gap.schedule[0], checked: '2025-06-15T12:00:00Z' }] };
  const at = time => indexReleases([row], Date.parse(time))[0];
  expect(at('2025-06-16T18:29:59Z').followUp).toBe(false);
  expect(at('2025-06-16T18:30:00Z').followUp).toBe(true);
  const stale = indexReleases([april], checked + 90 * 86400000)[0];
  expect(stale.schedule[0].flags.has('stale')).toBe(true);
  expect(stale.result).toMatch(/review required/);
});

it('validates authorities, dates, duplicates and unavailable or conflicting evidence', () => {
  const source = april.schedule[0];
  const run = patch => indexReleases([{ ...april, schedule: [{ ...source, ...patch }] }], checked)[0];
  for (const patch of [
    { expected: '2025-02-30' }, { title: '' }, { url: 'https://mospi.gov.in.example.org/a.pdf' },
    { checked: 'invalid' }, { status: 'approved' }, { page: 0 },
  ]) expect(() => run(patch)).toThrow();
  for (const status of ['unavailable', 'unverified', 'conflicting', 'incomplete'])
    expect(run({ status }).followUp).toBe(true);
  expect(() => indexReleases([april, april], checked)).toThrow(/Duplicate/);
  expect(() => indexReleases([{ ...april, scope: 'district' }], checked)).toThrow();
  expect(() => indexReleases([{ ...april, schedule: [source, source] }], checked)).toThrow();
  const amended = { ...source, url: april.publications[0].url, expected: '2025-05-14' };
  const current = change => indexReleases([{ ...april, schedule: [source, change] }], checked)[0];
  expect(current(amended).schedule[0].flags.has('conflicting')).toBe(true);
  expect(current({ ...amended, effective: '2025-05-01' }).result).toMatch(/before schedule/);
});

it('rejects privilege fields and source changes in private drafts', () => {
  for (const raw of ['{"role":"admin"}', '{"published":true}', '[true]', '[false,false,0,true]'])
    expect(() => readDraft(raw)).toThrow();
});

it('announces loading, offline, failure and empty states and focuses the filter on retry', async () => {
  const load = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce([]).mockResolvedValue(releases);
  render(<ReleaseCalendar offline load={load} />);
  expect(screen.getByText(/Offline\./)).toBeTruthy();
  fireEvent.click(screen.getByText('Open publication calendar'));
  expect(screen.getByText(/Loading release/)).toBeTruthy();
  fireEvent.click(await screen.findByText('Retry calendar'));
  await screen.findByText(/No scheduled records/);
  fireEvent.click(screen.getByText('Retry calendar'));
  expect(await screen.findByLabelText(/Only missing/)).toBe(document.activeElement);
});

it('isolates checks, filters unresolved links and prints cited editions only', async () => {
  vi.setSystemTime(checked);
  render(<ReleaseCalendar />);
  fireEvent.click(screen.getByText('Open publication calendar'));
  const select = await screen.findByLabelText(/Expected date/);
  const choose = () => fireEvent.change(select, { target: { value: select.options[1].value } });
  choose();
  fireEvent.click(screen.getByLabelText(/Match the series/));
  fireEvent.click(screen.getByText('Save checks'));
  fireEvent.click(screen.getByLabelText(/Only missing/));
  expect(select.options.length).toBe(2);
  choose();
  fireEvent.click(screen.getByText('Restore checks'));
  expect(screen.getByText(/No saved checks/)).toBeTruthy();
  fireEvent.click(screen.getByLabelText(/Only missing/));
  choose();
  fireEvent.click(screen.getByText('Restore checks'));
  expect(screen.getByText('1 of 2 essential checks complete')).toBeTruthy();
  vi.spyOn(window, 'print').mockImplementation(() => {
    const output = document.querySelector('.release-print').textContent;
    for (const item of april.publications) expect(output).toContain(item.url);
    expect(output).toContain('[x]');
    expect(output).toContain('unofficial');
  });
  fireEvent.click(screen.getByText('Print release review'));
  expect(window.print).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByText('Clear checks'));
  expect(sessionStorage.length).toBe(0);
});
