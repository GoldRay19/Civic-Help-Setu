// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Explorer from './Explorer';
import { cities, needsReview } from './records';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('scopes fees, unknowns and citations to the selected city', () => {
  render(<Explorer />);
  expect(screen.getByRole('region').tabIndex).toBe(0);
  expect(screen.getAllByText(/Unknown/).length).toBeGreaterThan(0);
  expect(document.querySelector('a[href*="2026_2027.pdf"]').parentElement.textContent).toContain('2026-12-24');
  fireEvent.change(screen.getByLabelText('Municipality'), { target: { value: 'chennai' } });
  expect(screen.queryByText(/₹220/)).toBeNull();
  expect(screen.getAllByText(/Free cremation/)).toHaveLength(2);
  fireEvent.click(screen.getByText('हिन्दी'));
  expect(screen.getByLabelText('नगर निगम').value).toBe('chennai');
});

it('flags old, invalid and expired records', () => {
  const { fee } = cities.kolkata.sites[0];
  expect(needsReview(fee, fee.checked)).toBe(false);
  expect(needsReview(fee, '2027-03-28')).toBe(true);
  expect(needsReview({ ...fee, checked: '2027-03-31' }, '2027-04-01')).toBe(true);
  expect(needsReview({ checked: '' })).toBe(true);
});

it('sends only a fixed public correction and handles retry', async () => {
  const request = vi.fn().mockRejectedValueOnce(new Error()).mockResolvedValueOnce({
    status: 201, json: async () => ({ ok: true, submissionId: 'test' }),
  });
  vi.stubGlobal('fetch', request);
  render(<Explorer />);
  fireEvent.click(screen.getByText('Report outdated information'));
  const button = screen.getAllByText('Request correction review')[0];
  fireEvent.click(button);
  await screen.findByText(/Receipt unconfirmed/);
  fireEvent.click(button);
  await screen.findByText(/Queued for review/);
  expect(button.disabled).toBe(true);
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({
    facilityId: 'nimtola', facilityName: 'Nimtola Burning Ghat', contributorRole: 'citizen',
    officialSourceUrl: cities.kolkata.sites[0].listing.url,
    proposedChange: 'Please verify Location for this facility.',
  });
});
