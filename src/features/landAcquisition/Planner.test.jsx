// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useOptionalAuth } from '../../context/AuthContext';
import { catalog } from './catalog';
import Planner from './Planner';

vi.mock('../../context/AuthContext', () => ({ useOptionalAuth: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

// Synthetic review statuses only.
const reviews = catalog.map(({ id, version, checked }) => ({ id, version, checked, state: 'listed', revision: 0, pending: [] }));
const response = data => ({ ok: true, json: async () => data });
const button = name => screen.getByRole('button', { name });
const enter = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const summary = () => document.querySelector('.la-export pre').textContent;

it('recovers a failed read and reports a listing without private case data', async () => {
  const flagged = { ...reviews[0], revision: 1, pending: ['conflict'] };
  const request = vi.fn().mockRejectedValueOnce(Error('unavailable'))
    .mockResolvedValueOnce(response({ reviews: [reviews[0]] }))
    .mockResolvedValueOnce(response({ review: flagged }));
  vi.stubGlobal('fetch', request);
  render(<Planner />);
  const live = { selector: '[role="status"]' };
  expect(screen.getByText(/Checking review status/, live)).toBeTruthy();
  await screen.findByText(/Reviews unavailable/, live);
  enter('Event date', '2024-02-29');
  fireEvent.click(button('Add event'));
  fireEvent.click(button('Refresh reviews'));
  await screen.findByText(/Some records or reviews/, live);
  enter('Search sources', 'objections');
  enter('Reason for site review', 'conflict');
  fireEvent.click(button('Send to site reviewers'));
  await screen.findByText(/Site review updated/);
  expect(request.mock.calls[2][0]).toBe('/api/land-acquisition');
  expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({
    action: 'report', id: flagged.id, version: flagged.version, revision: 0, reason: 'conflict',
  });
  expect(summary()).toContain('2024-02-29');
  expect(summary()).toContain('Unverified report');
  expect(screen.queryByText('Approve summary')).toBeNull();
});

it('limits links to the selected area, announces duplicates, restores focus and resets consent on edits', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ reviews })));
  const { rerender } = render(<Planner />);
  await screen.findAllByText(/awaiting site review/);
  enter('Case district', 'Pune, Maharashtra');
  const selector = screen.getByLabelText(/Related source/);
  expect(selector.textContent).not.toContain('Adgaon');
  const add = () => {
    enter('Event date', '2024-02-29');
    enter(/Parcel alias/, 'B39');
    fireEvent.click(button('Add event'));
  };
  add();
  expect(document.activeElement).toBe(screen.getByLabelText('Event'));
  expect(screen.getByText(/Events recorded/).getAttribute('role')).toBe('status');
  add();
  expect(screen.getByRole('alert').textContent).toContain('Duplicate');
  fireEvent.click(button('Edit 1'));
  enter('Event date', '2024-03-01');
  fireEvent.click(button('Save changes'));
  expect(summary()).not.toMatch(/B39|2024-02-29/);
  expect(summary()).toContain('2024-03-01');
  expect(button('Download text').disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/I reviewed/));
  expect(button('Print').disabled).toBe(false);
  fireEvent.click(screen.getByLabelText('Parcel schedule or map'));
  expect(button('Print').disabled).toBe(true);
  enter('Assets', 'private-string');
  expect(summary()).not.toContain('private-string');
  useOptionalAuth.mockReturnValue({ user: { id: 'other-synthetic-account' } });
  rerender(<Planner />);
  expect(summary()).not.toContain('2024-03-01');
  expect(screen.getByLabelText('Assets').value).toBe('');
  expect(screen.getByLabelText('Parcel schedule or map').checked).toBe(false);
});

it('requires explicit admin confirmation, refreshes after a conflict and hides withheld content', async () => {
  const admin = { user: { id: 'synthetic', isClerk: true, role: 'admin' }, getSessionToken: async () => 'synthetic' };
  useOptionalAuth.mockReturnValue(admin);
  const request = vi.fn().mockResolvedValueOnce(response({ reviews }))
    .mockResolvedValueOnce({ ok: false, status: 409 })
    .mockResolvedValueOnce(response({ reviews: [{ ...reviews[0], state: 'withheld', revision: 1 }] }));
  vi.stubGlobal('fetch', request);
  render(<Planner />);
  await screen.findAllByText(/awaiting site review/);
  const article = within(screen.getByText(/§15/, { selector: 'a' }).closest('article'));
  const approve = article.getByText('Approve summary');
  expect(approve.disabled).toBe(true);
  fireEvent.click(article.getByLabelText(/I checked this/));
  fireEvent.click(approve);
  await article.findByText(/Review failed/);
  expect(request.mock.calls[1][1].headers.Authorization).toBe('Bearer synthetic');
  fireEvent.click(article.getByText('Refresh reviews'));
  await article.findByText(/Summary withheld/);
  expect(article.getByText('Administrator preview of withheld summary')).toBeTruthy();
  useOptionalAuth.mockReturnValue(null);
  enter('Search sources', 'objections');
  expect(article.queryByText(/Where section 15 applies/)).toBeNull();
});

it('adds only the selected award to the private worksheet and clears all figures on reset', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ reviews })));
  render(<Planner />);
  await screen.findAllByText(/awaiting site review/);
  enter('Case district', 'Pune, Maharashtra');
  expect(summary()).not.toContain('pune.gov.in');
  enter('Award index checked against your copy', 'pune-la18-chovisawadi');
  enter('Land component', '504.31');
  expect(summary()).toContain('pune.gov.in');
  expect(summary()).not.toContain('nashik.gov.in');
  fireEvent.click(button('Clear private case'));
  expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  expect(summary()).not.toMatch(/504.31|pune.gov.in/);
});
