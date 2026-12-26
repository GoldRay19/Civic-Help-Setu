// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useOptionalAuth } from '../../context/AuthContext';
import { catalog } from './catalog';
import { loadReviews } from './client';
import Directory from './Directory';

vi.mock('../../context/AuthContext', () => ({ useOptionalAuth: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// Synthetic transport responses. No live review records or account data.
const reviews = catalog.map(r => ({
  id: r.id, version: r.version, publication: 'listed', revision: 0, pending: [], checked: r.source.checked,
}));
const reply = data => ({ ok: true, json: async () => data });
const click = name => fireEvent.click(screen.getByRole('button', { name }));
const choose = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

it('recovers from a failed read and keeps search and preparation private during submission', async () => {
  const fetch = vi.fn().mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(reply({ reviews }))
    .mockResolvedValueOnce(reply({ review: { ...reviews[0], pending: ['broken'], revision: 1 } }));
  vi.stubGlobal('fetch', fetch);
  render(<Directory />);
  expect(screen.getByText(/Loading review/)).toBeTruthy();
  fireEvent.click(await screen.findByRole('button', { name: 'Retry' }));
  await screen.findAllByText('Official source checked');
  choose('Search service or document', 'synthetic miss');
  expect(screen.getByText(/No matching/)).toBeTruthy();
  click('Reset filters');
  click('Next');
  expect(screen.getByText(/Page 2 of 2/)).toBeTruthy();
  click('Previous');
  click(/Health trade licence • new/);
  expect(document.activeElement.tagName).toBe('H1');
  fireEvent.click(screen.getByRole('checkbox', { name: 'Identity proof' }));
  expect(screen.queryByText('Confirm and publish')).toBeNull();
  click('Submit correction');
  expect(await screen.findByRole('alert')).toBeTruthy();
  expect(fetch).toHaveBeenCalledTimes(2);
  choose('Correction reason', 'broken');
  expect(screen.getByText(/Draft correction/)).toBeTruthy();
  click('Submit correction');
  await screen.findByText(/Correction submitted for site review/);
  const [endpoint, request] = fetch.mock.calls[2];
  expect(endpoint).toBe('/api/municipal-checklists');
  expect(JSON.parse(request.body)).toEqual({ id: reviews[0].id, revision: 0, version: 1, action: 'submit', reason: 'broken' });
  click('Back to results');
  click(/Health trade licence • new/);
  expect(screen.getByRole('checkbox', { name: 'Identity proof' }).checked).toBe(true);
});

it('shows partial failures and requires admin confirmation before publishing', async () => {
  useOptionalAuth.mockReturnValue({ user: { role: 'admin', isClerk: true }, getSessionToken: async () => 'synthetic' });
  const fetch = vi.fn().mockResolvedValueOnce(reply({ reviews: [{ ...reviews[0], publication: 'withheld' }] }))
    .mockResolvedValueOnce(reply({ review: { ...reviews[0], revision: 1 } }));
  vi.stubGlobal('fetch', fetch);
  render(<Directory />);
  await screen.findByText(/Some review records/);
  click(/Health trade licence • new/);
  expect(screen.getByRole('button', { name: 'Confirm and publish' }).disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/I checked every/));
  click('Confirm and publish');
  await screen.findByText('Review decision recorded.');
  expect(fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer synthetic');
  expect(screen.queryByText(/Administrator preview/)).toBeNull();
});

it('aborts stalled requests and rejects malformed responses', async () => {
  vi.useFakeTimers();
  vi.stubGlobal('fetch', vi.fn().mockImplementationOnce((_, { signal }) =>
    new Promise((_, reject) => signal.addEventListener('abort', () => reject(new Error()))))
    .mockResolvedValueOnce(reply({ reviews: 'invalid' })));
  const check = expect(loadReviews(catalog)).rejects.toThrow(/timed out/);
  await vi.advanceTimersByTimeAsync(8000);
  await check;
  await expect(loadReviews(catalog)).rejects.toThrow(/Invalid/);
});
