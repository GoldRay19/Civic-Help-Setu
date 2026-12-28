// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useOptionalAuth } from '../../context/AuthContext';
import BuildingPlanApprovalGuide from '../../pages/BuildingPlanApprovalGuide';
import { catalog, completion } from './catalog';
import Navigator from './Navigator';

vi.mock('../../context/AuthContext', () => ({ useOptionalAuth: vi.fn() }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

// Synthetic API responses only.
const reviews = catalog.map(r => ({
  id: r.id, version: r.version, publication: 'listed', checked: r.source.checked, pending: [], revision: 0,
}));
const respond = data => ({ ok: true, json: async () => data });
const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const button = name => screen.getByRole('button', { name });
const live = { selector: '[role="status"]' };
const preview = () => document.querySelector('.bc-export pre').textContent;
const kmc = reviews.find(r => r.id === 'kmc-completion');

it('links the existing guide to the Learn route', () => {
  render(<BuildingPlanApprovalGuide />);
  expect(screen.getByText(/Check a sanctioned plan/).getAttribute('href')).toBe('/learn/building-certificate-verification');
});

it('recovers a failed read, shows partial results and sends only one structured source report', async () => {
  const request = vi.fn().mockRejectedValueOnce(Error('offline'))
    .mockResolvedValueOnce(respond({ reviews: [kmc] }))
    .mockResolvedValueOnce(respond({ review: { ...kmc, revision: 1, pending: ['broken'] } }));
  vi.stubGlobal('fetch', request);
  render(<Navigator />);
  expect(screen.getByText(/Checking source reviews/, live)).toBeTruthy();
  await screen.findByText(/Review service unavailable/, live);
  change('Issuing jurisdiction', 'Kolkata');
  change('Date of check', '2024-02-29');
  fireEvent.click(button('Add entry'));
  fireEvent.click(button('Refresh reviews'));
  await screen.findByText(/Some sources or reviews/, live);
  change('Search sources', 'Building Completion Certificate Search');
  fireEvent.click(button('Send to reviewers'));
  await screen.findByText('Site report recorded for review');
  expect(request.mock.calls[2][0]).toBe('/api/building-certificates');
  expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({
    action: 'submit', id: kmc.id, version: kmc.version, reason: 'broken', revision: 0,
  });
  expect(preview()).toContain('2024-02-29');
  expect(preview()).toContain('Unverified site report');
  expect(screen.queryByText('Approve source')).toBeNull();
});

it('announces duplicate events, restores focus after edits and guards export and jurisdiction changes', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond({ reviews })));
  const { rerender } = render(<Navigator />);
  await screen.findAllByText(/awaiting reviewer sign-off/);
  change('Issuing jurisdiction', 'Kolkata');
  change('What are you checking?', completion);
  change('Reference, date and revision', 'differs');
  expect(screen.getByText(/Ask the office to clarify/, live)).toBeTruthy();
  const add = () => {
    change('Date of check', '2024-02-29');
    fireEvent.click(button('Add entry'));
  };
  add();
  expect(document.activeElement).toBe(screen.getByLabelText('Date of check'));
  expect(screen.getByText(/Entries recorded/, live)).toBeTruthy();
  add();
  expect(screen.getByRole('alert').textContent).toContain('duplicate');
  fireEvent.click(button('Edit 1'));
  change('Date of check', '2024-03-01');
  fireEvent.click(button('Save entry'));
  expect(preview()).not.toContain('2024-02-29');
  expect(button('Print').disabled).toBe(true);
  fireEvent.click(screen.getByLabelText(/I reviewed/));
  expect(button('Download text').disabled).toBe(false);
  fireEvent.click(screen.getByLabelText('Approved plan reference'));
  expect(button('Download text').disabled).toBe(true);
  change('Issuing jurisdiction', 'Mira Bhayandar');
  fireEvent.click(button('Cancel'));
  expect(preview()).toContain('2024-03-01');
  change('Issuing jurisdiction', 'Mira Bhayandar');
  fireEvent.click(button(/Clear worksheet and change/));
  expect(preview()).not.toMatch(/2024-03-01|kmcgov/);
  expect(document.activeElement).toBe(screen.getByLabelText('Issuing jurisdiction'));
  add();
  useOptionalAuth.mockReturnValue({ user: { id: 'synthetic-other' } });
  rerender(<Navigator />);
  expect(preview()).not.toContain('2024-02-29');
});

it('withholds explanations, requires reviewer confirmation and handles concurrent changes', async () => {
  const held = { ...kmc, publication: 'withheld', pending: ['conflict'] };
  const request = vi.fn().mockResolvedValueOnce(respond({ reviews: [held] }))
    .mockResolvedValueOnce({ ok: false, status: 409 });
  vi.stubGlobal('fetch', request);
  const { rerender } = render(<Navigator />);
  await screen.findByText(/Explanation withheld/, { selector: 'b' });
  const article = within(screen.getByText(/Building Completion Certificate Search/, { selector: 'a' }).closest('article'));
  expect(article.queryByText(/Use Completion Certificate/)).toBeNull();
  useOptionalAuth.mockReturnValue({ user: { isClerk: true, role: 'admin' }, getSessionToken: async () => 'synthetic' });
  rerender(<Navigator />);
  const approve = article.getByText('Approve source');
  expect(approve.disabled).toBe(true);
  fireEvent.click(article.getByLabelText(/I checked this version/));
  fireEvent.click(approve);
  await article.findByText(/check permissions/);
  expect(request.mock.calls[1][1].headers.Authorization).toBe('Bearer synthetic');
  expect(article.queryByText('Review decision saved')).toBeNull();
});
