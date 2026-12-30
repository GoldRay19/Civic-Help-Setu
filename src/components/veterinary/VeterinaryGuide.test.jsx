// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import VeterinaryGuide from './VeterinaryGuide';
import { contactList, findServices, serviceDetails } from './directory';

beforeEach(() => vi.setSystemTime(new Date('2026-12-31T08:00:00Z')));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('provides labelled filters, location-specific notices and an empty state', () => {
  render(<VeterinaryGuide />);
  fireEvent.change(screen.getByLabelText('District or locality'), { target: { value: 'surguja' } });
  expect(screen.getByText(/No matching listing/)).toBeTruthy();
  expect(screen.queryByText(/Kollam · Chadayamangalam/)).toBeNull();
  expect(screen.getByText(/Official district notice/)).toBeTruthy();
  fireEvent.click(screen.getByText('Reset filters'));
  fireEvent.change(screen.getByLabelText('Service type'), { target: { value: 'Mobile unit' } });
  expect(screen.getByText('Kerala mobile veterinary units')).toBeTruthy();
  expect(screen.queryByText('Veterinary Dispensary, Ghitorni')).toBeNull();
});

it('keeps checklist ticks out of persistent storage and disables offline submission', () => {
  const save = vi.spyOn(Storage.prototype, 'setItem');
  const { unmount } = render(<VeterinaryGuide />);
  fireEvent.click(screen.getAllByRole('checkbox')[0]);
  expect(save).not.toHaveBeenCalled();
  save.mockRestore();
  vi.stubGlobal('navigator', { onLine: false });
  fireEvent(window, new Event('offline'));
  expect(screen.getByText('Send for private review').disabled).toBe(true);
  unmount();
  render(<VeterinaryGuide />);
  expect(screen.getAllByRole('checkbox')[0].checked).toBe(false);
});

it('only acknowledges confirmed private intake and sends no checklist or identity', async () => {
  const request = vi.fn().mockResolvedValueOnce({ status: 503 })
    .mockResolvedValueOnce({ status: 201, json: async () => ({ status: 'pending' }) });
  vi.stubGlobal('fetch', request);
  render(<VeterinaryGuide />);
  fireEvent.change(screen.getByLabelText('Observation area'), { target: { value: 'tis' } });
  fireEvent.change(screen.getByLabelText('Observation'), { target: { value: 'access' } });
  fireEvent.click(screen.getByText('Send for private review'));
  expect(await screen.findByText(/Receipt could not be confirmed/)).toBeTruthy();
  fireEvent.click(screen.getByText('Send for private review'));
  expect(await screen.findByText(/Queued for private/)).toBeTruthy();
  expect(request).toHaveBeenCalledWith('/api/veterinary-reports', expect.objectContaining({
    credentials: 'omit', body: JSON.stringify({ place: 'tis', kind: 'access' }),
  }));
});

it('distinguishes district orders, broadcast reports and archives across areas', () => {
  render(<VeterinaryGuide />);
  const source = screen.getByLabelText('Notice source');
  fireEvent.change(source, { target: { value: 'district' } });
  expect(screen.getByText(/Official district notice/)).toBeTruthy();
  expect(screen.queryByText(/Chadayamangalam/)).toBeNull();
  fireEvent.change(screen.getByLabelText('District or locality'), { target: { value: 'kollam' } });
  expect(screen.getByText(/No matching reference/)).toBeTruthy();
  fireEvent.change(source, { target: { value: 'broadcast' } });
  expect(screen.getByText(/Chadayamangalam/)).toBeTruthy();
  expect(screen.getByText('Veterinary Hospital, Anchalummoodu')).toBeTruthy();
  expect(screen.queryByText(/Link unavailable during/)).toBeNull();
  fireEvent.click(screen.getByText('Reset filters'));
  expect(source.value).toBe('');
  fireEvent.change(source, { target: { value: 'archive' } });
  expect(screen.getByText(/archive cannot establish current conditions/)).toBeTruthy();
  expect(screen.queryByText(/Official district notice/)).toBeNull();
});

it('keeps district and statewide contacts once each without leaking across boundaries', () => {
  expect(contactList('kottayam').map(item => item.phone)).toEqual(['0481-2564623', '1962']);
  expect(contactList('kollam').map(item => item.phone)).toEqual(['0474-2795076', '1962']);
  expect(contactList('ghitorni').map(item => item.phone)).toEqual(['011-23967555', '011-23890318']);
  expect(contactList('tis').filter(item => item.phone === '011-23967555')).toHaveLength(1);
  expect(findServices('ghitorni', 'Hospital')).toEqual([]);
  expect(contactList('unknown')).toEqual([]);
  expect(contactList('surguja')).toEqual([]);
});

it('shows a closure without advertising hours, referral, phone or download', () => {
  const hospital = findServices('tis', 'Hospital')[0];
  render(<VeterinaryGuide records={[{ ...hospital, closed: true, referral: 'Walk in' }]} />);
  expect(screen.getByText(/Closed. Choose another provider/)).toBeTruthy();
  expect(screen.queryByText(/24 hours|Walk in|011-23967555/)).toBeNull();
  expect(screen.queryByText(/Save contacts/)).toBeNull();
  expect(screen.getByText(/No verified phone/)).toBeTruthy();
});

it('withholds stale, inaccessible and unsupported listings from contact actions', () => {
  const item = findServices('tis', 'Hospital')[0];
  for (const update of [
    { checked: '2026-01-01' }, { checked: '2027-01-01' }, { checked: '2026-02-30' },
    { accessUnconfirmed: true }, { url: null }, { url: 'https://example.org/' },
  ]) {
    const record = { ...item, source: { ...item.source, ...update } };
    expect(serviceDetails(record).warning).toMatch(/unverified/);
    expect(contactList('tis', [record])).toEqual([]);
  }
  expect(contactList('tis', [{ ...item, phone: 'invalid' }])).toEqual([]);
  render(<VeterinaryGuide records={[{ ...item, source: { ...item.source, accessUnconfirmed: true } }]} />);
  expect(screen.getByText(/Link unavailable during/)).toBeTruthy();
  expect(screen.queryByText(/24 hours/)).toBeNull();
});

it('saves scoped offline contacts and disease reporting instructions regardless of routine filters', () => {
  vi.stubGlobal('navigator', { onLine: false });
  render(<VeterinaryGuide />);
  fireEvent.change(screen.getByLabelText('District or locality'), { target: { value: 'alappuzha' } });
  fireEvent.change(screen.getByLabelText('Service type'), { target: { value: 'Hospital' } });
  expect(screen.getByText(/No matching listing/)).toBeTruthy();
  expect(screen.getByRole('link', { name: /Call Kerala livestock/ }).href).toBe('tel:1962');
  const link = screen.getByRole('link', { name: /Save contacts/ });
  expect(link.download).toBe('veterinary-alappuzha.txt');
  const text = decodeURIComponent(link.href);
  expect(text).toContain('0477-2252285');
  expect(text).toContain('1962');
  expect(text).toContain('Village Officer');
  expect(text).toContain('Checked 2026-12-30');
  expect(text).not.toMatch(/Kottayam|Delhi|Kollam/);
  expect(screen.getByText('Send for private review').disabled).toBe(true);
});

it('separates urgent reporting, routine care and vaccination information with multilingual terms', () => {
  render(<VeterinaryGuide />);
  const urgent = screen.getByRole('complementary', { name: 'Urgent help' });
  expect(urgent.textContent).toMatch(/village panchayat/);
  expect(urgent.textContent).toMatch(/cannot notify/);
  expect(urgent.querySelector('form')).toBeNull();
  expect(screen.getByRole('heading', { name: /Routine appointments/ })).toBeTruthy();
  expect(screen.getByText(/cannot confirm a camp date/)).toBeTruthy();
  fireEvent.click(screen.getByText(/Veterinary terms/));
  expect(screen.getByText('टीकाकरण').lang).toBe('hi');
  expect(screen.getByText('മൃഗാശുപത്രി').lang).toBe('ml');
});
