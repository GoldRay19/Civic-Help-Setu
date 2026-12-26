// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import VisitRoute from './VisitRoute';
import { buildDirectory, readDraft } from './model';
import { directory } from './directory';
import AccessibleOfficeDirectoryPage from '../../pages/AccessibleOfficeDirectoryPage';

const [court, centre] = directory;
const now = new Date(court.versions[0].checked);
afterEach(() => { cleanup(); sessionStorage.clear(); vi.restoreAllMocks(); });

it('keeps historical guidance distinct from recent source checks and supersedes only amended fields', () => {
  const [local, national] = buildDirectory(directory, now);
  expect(local.route.get('lift').flags.has('historical guidance')).toBe(true);
  expect(local.route.has('queue')).toBe(false);
  expect(national.route.get('queue').version).toBe(2);
  expect(national.route.get('counter').version).toBe(1);
  expect(national.history[0].replaced).toEqual(['queue']);
  const stale = buildDirectory(directory, new Date(now.getTime() + 181 * 86400000));
  expect(stale[0].history[0].flags.has('stale source check')).toBe(true);
});

it('rejects invalid dates, foreign jurisdictions, duplicate counters and missing versions', () => {
  const build = patch => buildDirectory([{ ...court, versions: [{ ...court.versions[0], ...patch }] }], now);
  expect(() => buildDirectory([court, court], now)).toThrow(/Duplicate/);
  expect(() => buildDirectory([{ ...court, scope: centre.scope }], now)).toThrow();
  for (const patch of [
    { url: centre.versions[0].url }, { date: '2023-02-29' }, { checked: 'invalid' },
    { counters: [['A', 'First'], ['A', 'Second']] }, { note: '' }, { version: 2 },
    { status: 'approved' }, { facts: { unknown: 'unsupported' } },
  ]) expect(() => build(patch)).toThrow();
  for (const status of ['unverified', 'unavailable', 'incomplete'])
    expect(build({ status })[0].history[0].flags.has(status)).toBe(true);
});

it('flags conflicting same-day statements and rejects drafts with public edits or personal fields', () => {
  const [first, second] = centre.versions;
  const [office] = buildDirectory([{ ...centre, versions: [first, { ...second, date: first.date }] }], now);
  expect(office.route.get('queue').flags.has('conflicting')).toBe(true);
  for (const raw of ['{"status":"verified"}', '{"notes":"example"}', '[0]', '[0,0,0,0,9]'])
    expect(() => readDraft(raw)).toThrow();
});

it('announces offline, failure and empty states with a keyboard-focusable retry', async () => {
  const load = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce([]).mockResolvedValue(directory);
  render(<VisitRoute load={load} />);
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  fireEvent(window, new Event('offline'));
  expect(screen.getByText(/Offline\./)).toBeTruthy();
  fireEvent.click(screen.getByText('Plan an office visit'));
  expect(screen.getByText(/Loading office routes/)).toBeTruthy();
  fireEvent.click(await screen.findByText('Retry routes'));
  await screen.findByText(/No office routes/);
  fireEvent.click(screen.getByText('Retry routes'));
  expect(await screen.findByLabelText('Visit location')).toBe(document.activeElement);
});

it('integrates counter choice, scoped recovery and source-linked print into the directory', async () => {
  render(<AccessibleOfficeDirectoryPage />);
  const panel = within(screen.getByRole('region', { name: /Accessible entrance/ }));
  fireEvent.click(panel.getByText('Plan an office visit'));
  fireEvent.change(await panel.findByLabelText('Visit location'), { target: { value: court.id } });
  const counter = panel.getByLabelText('Service or filing section');
  const choose = value => fireEvent.change(counter, { target: { value } });
  choose('2');
  expect(panel.getByText('Civil courts · Second floor')).toBeTruthy();
  fireEvent.change(panel.getByLabelText('My check · Entrance'), { target: { value: '1' } });
  expect(panel.getByText(/1 of 5 steps/)).toBeTruthy();
  fireEvent.click(panel.getByText('Save plan'));
  choose('3');
  fireEvent.click(panel.getByText('Restore plan'));
  expect(panel.getByText(/No saved plan/)).toBeTruthy();
  choose('2');
  fireEvent.click(panel.getByText('Restore plan'));
  expect(panel.getByLabelText('My check · Entrance').value).toBe('1');
  vi.spyOn(window, 'print').mockImplementation(() => {
    const output = document.querySelector('.office-visit-print').textContent;
    for (const item of ['Second floor', 'My unofficial update', 'Asked the office', court.versions[0].url])
      expect(output).toContain(item);
    expect(output).not.toContain(centre.name);
  });
  fireEvent.click(panel.getByText('Print visit plan'));
  expect(window.print).toHaveBeenCalledOnce();
  fireEvent.click(panel.getByText('Clear plan'));
  expect(sessionStorage.length).toBe(0);
});
