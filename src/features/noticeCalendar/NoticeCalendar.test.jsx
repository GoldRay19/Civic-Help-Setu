// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import NoticeCalendar from './NoticeCalendar';
import { buildCalendar, readDraft } from './model';
import { notices } from './sources';
import PublicNoticeArchiveWorkspace from '../../pages/PublicNoticeArchiveWorkspace';

const [port, hospital, ministry] = notices;
const [first, second] = port.versions;
const checked = Date.parse(first.checked);
const amended = patch => buildCalendar([{ ...port, versions: [first, { ...second, ...patch }] }], checked)[0];
afterEach(() => {
  cleanup();
  sessionStorage.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('orders notices by printed deadline without applying a holiday or assuming the trigger date', () => {
  const [contract, receipt, unknown] = buildCalendar([...notices].reverse(), checked);
  expect(contract.deadline).toBe('2025-10-28 15:00');
  expect(contract.versions[0].flags.has('superseded')).toBe(true);
  expect(contract.versions[1].change).toBe('Extension');
  expect(contract.versions[1].opening).toBe('2025-10-28 16:00');
  expect(receipt.deadline).toBe('2026-12-08 16:00');
  expect(receipt.explanation).toContain('Clause 9');
  expect(unknown.deadline).toBeNull();
  expect(unknown.explanation).toContain('Employment News');
});

it('rejects duplicate sources, invalid dates and cross-jurisdiction rules', () => {
  expect(() => buildCalendar([port, port], checked)).toThrow(/Duplicate/);
  for (const patch of [
    { url: first.url }, { url: hospital.versions[0].url }, { issued: '2025-02-29' },
    { deadline: '2025-10-25 25:00' }, { checked: 'unknown' }, { note: '' },
    { status: 'approved' }, { rule: 'central-delhi' }, { version: 3 },
  ]) expect(() => amended(patch)).toThrow();
  expect(() => buildCalendar([{ ...hospital, reference: port.reference }], checked)).toThrow();
  const leap = { ...first, issued: '2024-02-29' };
  expect(buildCalendar([{ ...port, versions: [leap] }], checked)).toHaveLength(1);
});

it('suppresses unresolved conflicts, stale dates and unavailable evidence', () => {
  const conflict = amended({ previous: first.previous });
  expect(conflict.deadline).toBeNull();
  expect(conflict.versions.every(v => v.flags.has('conflicting'))).toBe(true);
  expect(amended({ previous: null }).deadline).toBeNull();
  for (const status of ['unverified', 'superseded', 'unavailable'])
    expect(amended({ status }).deadline).toBeNull();
  const expiry = checked + 90 * 86400000;
  expect(buildCalendar([port], expiry - 1)[0].deadline).toBe(second.deadline);
  expect(buildCalendar([port], expiry)[0].deadline).toBeNull();
});

it('allows only checklist values in resident drafts', () => {
  for (const raw of ['{"role":"admin"}', '{"deadline":"changed"}', '[true]', '[true,true,0,true]'])
    expect(() => readDraft(raw)).toThrow();
});

it('announces loading, offline, empty and failure states and moves focus after retry', async () => {
  const load = vi.fn().mockRejectedValueOnce(Error()).mockResolvedValueOnce([]).mockResolvedValue(notices);
  render(<NoticeCalendar offline load={load} />);
  expect(screen.getByText(/Offline\./)).toBeTruthy();
  fireEvent.click(screen.getByText('Open deadline calendar'));
  expect(screen.getByText(/Loading deadlines/)).toBeTruthy();
  fireEvent.click(await screen.findByText('Retry deadlines'));
  await screen.findByText(/No deadlines/);
  fireEvent.click(screen.getByText('Retry deadlines'));
  expect(await screen.findByLabelText('Deadline month')).toBe(document.activeElement);
});

it('integrates filtering, isolated drafts and cited printing into the public archive', async () => {
  vi.setSystemTime(checked);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ notices: [] }) }));
  render(<PublicNoticeArchiveWorkspace />);
  const panel = within(screen.getByRole('region', { name: /Public notice deadlines/ }));
  fireEvent.click(panel.getByText('Open deadline calendar'));
  const filter = await panel.findByLabelText('Deadline month');
  const select = value => fireEvent.change(filter, { target: { value } });
  const choose = name => fireEvent.click(panel.getByRole('button', { name }));
  select('2025-10');
  choose(/Berth 12/);
  fireEvent.click(panel.getByLabelText(/Match the issuing/));
  choose('Save checks');
  select('Unresolved');
  choose(/NCISM/);
  choose('Restore checks');
  expect(panel.getByText(/No saved review/)).toBeTruthy();
  select('');
  choose(/Berth 12/);
  choose('Restore checks');
  expect(panel.getByText('1 of 2 essential checks complete')).toBeTruthy();
  vi.spyOn(window, 'print').mockImplementation(() => {
    const output = document.querySelector('.notice-review-print').textContent;
    for (const text of [first.url, second.url, '[x]', 'unofficial']) expect(output).toContain(text);
    expect(output).not.toContain(ministry.title);
  });
  choose('Print notice review');
  expect(window.print).toHaveBeenCalledOnce();
  choose('Clear checks');
  expect(sessionStorage.length).toBe(0);
});
