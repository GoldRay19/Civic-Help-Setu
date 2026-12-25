// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import DeviceSupport from './DeviceSupport';
import { addEntry, areas, devices, dossier, reviewDue, sources, workflows } from './routes';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
const choose = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const mount = () => render(<MemoryRouter><DeviceSupport /></MemoryRouter>);

it('resolves all categories and workflows to dated sources', () => {
  const links = [...Object.values(areas), ...Object.values(devices)].map(row => row[2]);
  for (const key of [...links, ...Object.values(workflows).flatMap(row => row.sources)]) {
    expect(new URL(sources[key].url).protocol).toBe('https:');
    expect(Date.parse(sources[key].checked)).toBeGreaterThan(0);
  }
});

it('flags stale, missing, expired and broken records', () => {
  const now = Date.parse('2026-12-24');
  expect(reviewDue(sources.legacy, now)).toBe(true);
  expect(reviewDue(sources.earlier, now)).toBe(true);
  expect(reviewDue({}, now)).toBe(true);
  expect(reviewDue(sources.scheme, now)).toBe(false);
  expect(reviewDue(sources.scheme, now + 90 * 86400000)).toBe(true);
});

it('keeps the dossier chronological and excludes unrelated fields', () => {
  const event = { date: '2025-03-01', path: 'repair', stage: 'Returned', name: 'private' };
  const rows = addEntry([event], '2025-02-28', 'Handed in', 'repair', event.date);
  expect(dossier('hearing', rows)).toBe('Personal service log • unverified\nHearing • hearing aid\n2025-02-28 | Repair | Handed in\n2025-03-01 | Repair | Returned');
  for (const date of ['2025-02-30','2025-03-02','2025-02-28']) {
    expect(() => addEntry(rows, date, 'Handed in', 'repair', event.date)).toThrow();
  }
});

it('separates warranty, support and local referrals', () => {
  mount();
  choose('Device category', 'vision');
  choose('Location', 'kerala');
  choose('Support route', 'warranty');
  expect(screen.queryByText(/Earlier ADIP/)).toBeNull();
  expect(screen.getByText(/Broken link flagged/)).toBeTruthy();
  expect(screen.queryByRole('link', {name:/Kerala Social Justice Department •/})).toBeNull();
  choose('Support route','assistance');
  expect(screen.getByText(/approval period ended/)).toBeTruthy();
  choose('Communication preference', 'large print');
  fireEvent.click(screen.getByLabelText('Caregiver-assisted mode'));
  expect(screen.getByText(/helping with permission/).textContent).toContain('large print');
});

it('isolates device histories and avoids persistent storage', () => {
  const save = vi.spyOn(Storage.prototype, 'setItem');
  mount();
  choose('Device category','mobility');
  choose('Service date','2025-03-01');
  fireEvent.click(screen.getByText(/Record event/));
  choose('Device category','daily');
  expect(screen.getByText('Download repair dossier').disabled).toBe(true);
  choose('Device category','mobility');
  fireEvent.click(screen.getByText('Remove'));
  expect(screen.getByText('Download repair dossier').disabled).toBe(true);
  expect(save).not.toHaveBeenCalled();
});
