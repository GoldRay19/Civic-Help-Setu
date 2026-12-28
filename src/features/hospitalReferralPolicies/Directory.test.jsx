// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useOptionalAuth } from '../../context/AuthContext';
import Directory from './Directory';
import { directory } from './model';

vi.mock('../../context/AuthContext', () => ({ useOptionalAuth: vi.fn() }));
const reviews = directory.records.map(({ id, version, source }) => ({
  id, version, publication: 'listed', revision: 0, checked: source.checked, pending: [],
}));
const response = value => ({ ok: true, json: async () => value });
const button = name => screen.getByRole('button', { name });
const select = (name, value) => fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  vi.useRealTimers();
});

it('keeps preparation local, handles a failed refresh and resets private state on account change', async () => {
  const api = vi.fn().mockRejectedValueOnce(Error('down')).mockResolvedValueOnce(response({ reviews }));
  vi.stubGlobal('fetch', api);
  const { rerender } = render(<Directory />);
  await screen.findByText(/Reviews unavailable/);
  select('Jurisdiction', 'Assam');
  fireEvent.click(button(/Prepare for Kokrajhar/));
  expect(document.activeElement.id).toBe('prep-title');
  fireEvent.click(screen.getByLabelText(/which signed referral slip/));
  expect(screen.getByText(/1 of 5/)).toBeTruthy();
  expect(document.querySelector('input[type=file],textarea')).toBeNull();
  expect(api).toHaveBeenCalledTimes(1);
  fireEvent.click(button('Refresh reviews'));
  await screen.findByText('Source reviews loaded.');
  expect(screen.getByText(/1 of 5/)).toBeTruthy();
  expect(screen.queryByText('Verify policy')).toBeNull();
  useOptionalAuth.mockReturnValue({ user: { id: 'synthetic' } });
  rerender(<Directory />);
  expect(screen.queryByText(/1 of 5/)).toBeNull();
});

it('shows the older URL as unavailable and keeps general standards separate from facility policy', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ reviews })));
  render(<Directory />);
  await screen.findByText('Source reviews loaded.');
  select('Jurisdiction', 'India');
  expect(screen.getAllByRole('article')).toHaveLength(1);
  fireEvent.click(screen.getByText('Earlier versions'));
  expect(screen.getByText(/Source unavailable · Bronze/)).toBeTruthy();
  expect(screen.getByRole('link', { name: /Bronze/ }).href).toContain('pmjay.qcin.org');
  expect(screen.queryByRole('button', { name: /Prepare for/ })).toBeNull();
});

it('routes stale and conflicting sources to the editorial queue without exposing report narratives', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-05-01T01:00:00Z'));
  useOptionalAuth.mockReturnValue({ user: { role: 'admin', isClerk: true }, getSessionToken: async () => 'test' });
  const flagged = reviews.map((r, i) => i === 0 ? r : { ...r, checked: '2027-04-30', pending: i === 1 ? ['conflict'] : [] });
  const request = vi.fn().mockResolvedValueOnce(response({ reviews: flagged })).mockResolvedValueOnce({ ok: false, status: 403 });
  vi.stubGlobal('fetch', request);
  render(<Directory />);
  await screen.findByText('Source reviews loaded.');
  fireEvent.click(screen.getByLabelText(/Show editorial review queue/));
  expect(screen.getAllByRole('article')).toHaveLength(2);
  expect(screen.getByText('Stale source')).toBeTruthy();
  expect(screen.getByText('Conflicting guidance reported')).toBeTruthy();
  const card = within(screen.getAllByRole('article')[0]);
  fireEvent.click(card.getByText(/Report a source problem/));
  expect(card.getByText('Verify policy').disabled).toBe(true);
  fireEvent.click(card.getByLabelText(/I checked/));
  fireEvent.click(card.getByText('Verify policy'));
  await card.findByText(/Update unconfirmed/);
  expect(request.mock.calls[1][1].headers.Authorization).toBe('Bearer test');
});
