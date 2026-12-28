// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within, waitFor } from '@testing-library/react';
import { useOptionalAuth } from '../../context/AuthContext';
import Planner from './Planner';
import { directory } from './model';

vi.mock('../../context/AuthContext', () => ({ useOptionalAuth: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  vi.useRealTimers();
});

// Synthetic reviews. API requests stay inside the test.
const reviews = directory.records.map(r => ({
  id: r.id, version: r.version, publication: 'listed', checked: r.source.checked, pending: [], revision: 0,
}));
const response = data => ({ ok: true, json: async () => data });
const button = name => screen.getByRole('button', { name });
const change = (name, value) => fireEvent.change(screen.getByLabelText(name), { target: { value } });
function choose() {
  change('Moving from', 'Delhi');
  change('Moving to', 'Maharashtra');
}

it('recovers from a failed review, handles incomplete responses and excludes move details from a report', async () => {
  const request = vi.fn().mockRejectedValueOnce(Error('failed'))
    .mockResolvedValueOnce(response({ reviews: [reviews[0]] }))
    .mockResolvedValueOnce(response({ review: { ...reviews[0], pending: ['conflict'], revision: 1 } }));
  vi.stubGlobal('fetch', request);
  render(<Planner />);
  expect(screen.getByText(/Checking source reviews/)).toBeTruthy();
  await screen.findByText(/Source review unavailable/);
  choose();
  fireEvent.click(button('Refresh source reviews'));
  await screen.findByText(/Some records or reviews/);
  change('Search services', 'One Nation');
  fireEvent.click(button(/Add to plan/));
  change('My optional reminder', '2027-02-01');
  change('Review reason', 'conflict');
  fireEvent.click(button('Send to site reviewers'));
  await screen.findByText(/Report recorded/);
  expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({
    id: 'nfsa-access', version: 2, revision: 0, action: 'submit', reason: 'conflict',
  });
  expect(document.querySelector('pre').textContent).toMatch(/2027-02-01/);
  expect(screen.queryByText('Verify listing')).toBeNull();
});

it('announces routing gaps and pagination, keeps consent tied to content and clears on account changes', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ reviews })));
  const { rerender } = render(<Planner />);
  change('Moving from', 'Goa');
  change('Moving to', 'Goa');
  expect(screen.getByRole('alert').textContent).toContain('different states');
  change('Moving to', 'Assam');
  expect(screen.getByText(/No arrival guidance/)).toBeTruthy();
  choose();
  await screen.findAllByText('Report an issue or request reconsideration');
  fireEvent.click(button('Next'));
  expect(screen.getByText(/Page 2 of/).getAttribute('role')).toBe('status');
  change('Search services', 'no synthetic match');
  expect(screen.getByText(/No matching/)).toBeTruthy();
  fireEvent.click(button('Reset filters'));
  change('Search services', 'One Nation');
  fireEvent.click(button(/Add to plan/));
  expect(screen.getByLabelText('Moving from').disabled).toBe(true);
  change('Event date', '2024-02-29');
  fireEvent.click(button('Record milestone'));
  expect(document.querySelector('pre').textContent).toContain('Enquiry made');
  fireEvent.click(screen.getByLabelText(/I reviewed/));
  expect(button('Print checklist').disabled).toBe(false);
  fireEvent.click(button('Undo last milestone'));
  expect(button('Print checklist').disabled).toBe(true);
  fireEvent.click(button('Clear private plan'));
  fireEvent.click(button('Erase this plan'));
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  choose();
  fireEvent.click(screen.getAllByRole('button', { name: /Add to plan/ })[0]);
  useOptionalAuth.mockReturnValue({ user: { id: 'different-synthetic-user' } });
  rerender(<Planner />);
  expect(screen.getByLabelText('Moving from').value).toBe('');
  expect(document.querySelector('pre')).toBeNull();
});

it('restores a valid completed checklist when undoing a reopened enquiry', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ reviews })));
  render(<Planner />);
  choose();
  change('Search services', 'One Nation');
  await screen.findByText('Report an issue or request reconsideration');
  fireEvent.click(button(/Add to plan/));
  const checks = within(screen.getByRole('group', { name: 'My preparation checklist' })).getAllByRole('checkbox');
  checks.forEach(input => fireEvent.click(input));
  for (const [index, kind] of ['asked', 'reply', 'done', 'asked'].entries()) {
    change('Personal milestone', kind);
    change('Event date', '2024-03-0' + (index + 1));
    fireEvent.click(button('Record milestone'));
  }
  fireEvent.click(checks[0]);
  expect(checks[0].checked).toBe(false);
  fireEvent.click(button(/Undo reopening/));
  expect(checks.every(input => input.checked && input.disabled)).toBe(true);
});

it('requires explicit verification and handles a rejected reviewer write', async () => {
  useOptionalAuth.mockReturnValue({ user: { id: 'test', isClerk: true, role: 'admin' }, getSessionToken: async () => 'test-token' });
  const request = vi.fn().mockResolvedValueOnce(response({ reviews })).mockResolvedValueOnce({ ok: false, status: 403 });
  vi.stubGlobal('fetch', request);
  render(<Planner />);
  choose();
  change('Search services', 'One Nation');
  const card = within(document.querySelector('.wc-cards article'));
  const approve = await card.findByText('Verify listing');
  expect(approve.disabled).toBe(true);
  fireEvent.click(card.getByLabelText(/I checked/));
  fireEvent.click(approve);
  await card.findByText(/Update unconfirmed/);
  expect(request.mock.calls[1][1].headers.Authorization).toBe('Bearer test-token');
});

it('allows retry after a timeout and rejects unsupported uploads without exposing the filename', async () => {
  vi.stubGlobal('fetch', vi.fn().mockImplementation((url, { signal }) => new Promise((resolve, reject) => {
    signal.addEventListener('abort', () => reject(Error('aborted')));
  })));
  vi.useFakeTimers();
  render(<Planner />);
  await vi.advanceTimersByTimeAsync(8001);
  vi.useRealTimers();
  await waitFor(() => expect(button('Refresh source reviews').disabled).toBe(false));
  const bad = new File(['synthetic'], 'private.pdf', { type: 'application/pdf' });
  fireEvent.change(screen.getByLabelText('Saved move plan'), { target: { files: [bad] } });
  await screen.findByText(/Invalid plan/);
  expect(document.body.textContent).not.toContain('private.pdf');
});
