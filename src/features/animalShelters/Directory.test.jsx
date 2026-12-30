// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Directory from './Directory.jsx';
import routes from '../../learn/routes/animal-shelter-rescue-directory';
import { contact, entries, referrals, reviewDirectory, verifiedMaximum } from './referrals';

const shelter = entries.find(entry => entry.id === 'manav');
const rescue = entries.find(entry => entry.id === 'spca');
beforeEach(() => vi.setSystemTime(new Date('2026-12-31T00:00:00Z')));
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function open(records = entries) {
  render(<MemoryRouter><Directory records={records} /></MemoryRouter>);
}
function select(label, value) {
  fireEvent.change(screen.getByRole('combobox', { name: label }), { target: { value } });
}

it('loads the directory through Learn and publishes unique reviewed listings with official sources', async () => {
  expect((await routes[0].load()).default).toBe(Directory);
  expect(reviewDirectory(entries).review).toEqual([]);
  for (const entry of entries) {
    expect(new URL(entry.source.url).hostname).toMatch(/\.(gov|nic)\.in$/);
    expect(entry.source.checked).toMatch(/^\d{4}-\d\d-\d\d$/);
    if (entry.phone) expect(contact(entry)).toBeTruthy();
  }
});

it('announces an empty directory without suggesting that either council is available', () => {
  open([]);
  expect(screen.getByRole('status').textContent).toMatch(/No matching listings/);
  expect(screen.queryByRole('article')).toBeNull();
  expect(screen.getByRole('complementary', { name: 'Safe reporting' })).toBeTruthy();
});

it('withholds both sides of a duplicate before filtering and preserves different sites', () => {
  const duplicate = { ...shelter, id: 'alias', name: 'MANAV  GAU-SADAN', area: 'mcd' };
  const other = { ...shelter, id: 'second-site', site: 'Another site' };
  const records = [shelter, duplicate, other];
  expect(reviewDirectory(records).published).toEqual([other]);
  expect(reviewDirectory([shelter, { ...other, id: shelter.id }]).published).toEqual([]);
  open(records);
  select('Incident area', 'ndmc');
  expect(screen.getByRole('alert').textContent).toMatch(/duplicate/i);
  expect(screen.queryByText(/Rewla Khanpur/)).toBeNull();
});

it('never promotes a report or invalid limit to verified capacity', () => {
  expect(verifiedMaximum(shelter)).toBe(3488);
  for (const maximum of [-1, 1.5, '10', null]) {
    expect(verifiedMaximum({ ...shelter, capacity: { status: 'verified', maximum } })).toBeNull();
  }
  open([{ ...shelter, capacity: { status: 'community', maximum: 9876 } }]);
  expect(screen.getByText('Capacity unconfirmed')).toBeTruthy();
  expect(screen.queryByText(/9,876|9876/)).toBeNull();
  expect(screen.getByText(/Current vacancies unconfirmed/)).toBeTruthy();
});

it('offers fallback guidance and no call link for missing, malformed or unsourced contacts', () => {
  expect(contact({ ...rescue, phone: '011-23' })).toBeNull();
  expect(contact({ ...rescue, source: { ...rescue.source, url: null } })).toBeNull();
  open([shelter]);
  expect(screen.getByText(/Direct contact unavailable/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: /Call/ })).toBeNull();
  expect(screen.getByRole('link', { name: /Gosadans/ }).href).toBe(shelter.source.url);
});

it('suppresses phone links and capacity on the 90-day review boundary', () => {
  const due = Date.parse(shelter.source.checked) + 90 * 86400000;
  expect(verifiedMaximum(shelter, due - 1)).toBe(3488);
  expect(verifiedMaximum(shelter, due)).toBeNull();
  vi.setSystemTime(due);
  open([rescue, shelter]);
  expect(screen.getAllByText(/Review needed/).length).toBeGreaterThan(0);
  expect(screen.queryByRole('link', { name: /Call/ })).toBeNull();
  expect(screen.getByText('Capacity unconfirmed')).toBeTruthy();
});

it('withholds untrusted source links and any associated capacity or phone number', () => {
  const source = { ...shelter.source, url: 'https://ndmc.gov.in.example.org/' };
  open([{ ...shelter, source, phone: '011-12345678' }]);
  expect(screen.getByText(/Official source unavailable/)).toBeTruthy();
  expect(screen.queryByRole('link', { name: /Call|Gosadans/ })).toBeNull();
  expect(screen.getByText('Capacity unconfirmed')).toBeTruthy();
});

it('changes the municipal referral across a boundary and retains Delhi-wide help', () => {
  open();
  select('Service', 'Rescue');
  expect(screen.getByRole('status').textContent).toMatch(/Confirm the boundary/);
  select('Incident area', 'mcd');
  expect(screen.getByRole('link', { name: /Call MCD/ }).href).toBe('tel:155305');
  expect(screen.queryByText('NDMC public health desk')).toBeNull();
  select('Incident area', 'ndmc');
  expect(screen.getByRole('link', { name: /Call NDMC/ }).href).toBe('tel:01123348300');
  expect(screen.queryByText('MCD veterinary control rooms')).toBeNull();
  expect(screen.getByText('Delhi SPCA control room')).toBeTruthy();
  expect(screen.getByText(/handover/)).toBeTruthy();
  select('Incident area', 'other');
  expect(screen.getByRole('status').textContent).toMatch(/No local coverage/);
  expect(screen.queryByRole('article')).toBeNull();
  expect(referrals(entries, 'invalid', 'Rescue')).toEqual([]);
});

it('keeps complaint, shelter and veterinary routes distinct with labelled controls', () => {
  open();
  expect(screen.getByRole('complementary', { name: 'Safe reporting' })).toBeTruthy();
  select('Incident area', 'ndmc');
  select('Service', 'Complaint');
  expect(screen.getByRole('link', { name: /Call NDMC complaints/ }).href).toBe('tel:1533');
  expect(screen.queryByText('MCD citizen complaints')).toBeNull();
  select('Service', 'Veterinary care');
  expect(screen.getByText(/Government Veterinary Hospital/)).toBeTruthy();
  select('Service', 'Shelter');
  expect(screen.getByText(/Verified published maximum of 3,488 cattle/)).toBeTruthy();
  expect(screen.getByText(/Community reports remain unconfirmed/)).toBeTruthy();
});
