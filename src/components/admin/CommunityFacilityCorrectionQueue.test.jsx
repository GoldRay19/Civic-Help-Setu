// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import CommunityFacilityCorrectionQueue from './CommunityFacilityCorrectionQueue.jsx';
import { ToastProvider } from '../../context/ToastContext.jsx';

const { getSessionToken } = vi.hoisted(() => ({ getSessionToken: vi.fn(async () => 'admin-session-token') }));

vi.mock('../../context/AuthContext', () => ({
  useAuth: () => ({ getSessionToken }),
}));

const pending = {
  id: 'a'.repeat(64),
  facilityId: 'sample-civic-hall-01',
  facilityName: 'Sample Civic Hall',
  correctionType: 'incorrect_hours',
  jurisdiction: { country: 'IN', state: 'Karnataka', district: 'Sample district' },
  listedInformation: 'Listed hours: 9:00–17:00',
  proposedInformation: 'Please review the opening hours.',
  description: 'The public notice appears to show different opening hours.',
  reference: { url: 'https://example.gov.in/public-notice', issuingAuthority: 'Sample authority', publicationDate: '2026-04-15', verificationState: 'user_supplied_unverified' },
  status: 'submitted',
  revision: 1,
  submittedAt: '2026-12-25T12:00:00Z',
};

const response = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });

function renderQueue() {
  return render(<ToastProvider><CommunityFacilityCorrectionQueue /></ToastProvider>);
}

beforeEach(() => vi.stubGlobal('fetch', vi.fn()));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('CommunityFacilityCorrectionQueue (#2854)', () => {
  it('shows loading and does not invent seed reports', async () => {
    fetch.mockImplementation(() => new Promise(() => {}));
    renderQueue();
    expect(screen.getByRole('status').textContent).toMatch(/Loading facility reports/);
    expect(screen.queryByText(/Dr\. S\.P\. Mukherjee/)).toBeNull();
    expect(screen.queryByText(/CF-CORR-4A12-98E0/)).toBeNull();
  });

  it('loads, filters and paginates real API results with a moderator token', async () => {
    fetch.mockResolvedValueOnce(response({ items: [pending], nextCursor: 'next-page' }));
    fetch.mockResolvedValueOnce(response({ items: [{ ...pending, id: 'b'.repeat(64), facilityName: 'Other Civic Hall' }], nextCursor: null }));
    renderQueue();
    expect(await screen.findByText('Sample Civic Hall')).toBeTruthy();
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer admin-session-token');
    fireEvent.change(screen.getByLabelText('Filter status'), { target: { value: 'under_review' } });
    expect(screen.getByRole('status').textContent).toMatch(/No reports match/);
    fireEvent.change(screen.getByLabelText('Filter status'), { target: { value: 'all' } });
    fireEvent.click(screen.getByRole('button', { name: /Load more reports/i }));
    expect(await screen.findByText('Other Civic Hall')).toBeTruthy();
  });

  it('sorts loaded reports in deterministic date order', async () => {
    fetch.mockResolvedValueOnce(response({
      items: [
        { ...pending, id: 'b'.repeat(64), facilityName: 'Later Civic Hall', submittedAt: '2026-12-25T12:00:00Z' },
        { ...pending, id: 'a'.repeat(64), facilityName: 'Earlier Civic Hall', submittedAt: '2026-12-24T12:00:00Z' },
      ],
      nextCursor: null,
    }));
    renderQueue();
    await screen.findByText('Later Civic Hall');
    const names = () => screen.getAllByRole('article').map((article) => within(article).getByRole('heading', { level: 4 }).textContent);
    expect(names()).toEqual(['Later Civic Hall', 'Earlier Civic Hall']);
    fireEvent.change(screen.getByLabelText('Sort reports'), { target: { value: 'oldest' } });
    expect(names()).toEqual(['Earlier Civic Hall', 'Later Civic Hall']);
  });

  it('records moderator state transitions and shows audit history without claiming listing publication', async () => {
    fetch.mockImplementation(async (url, init = {}) => {
      if (String(url).includes('/reviews')) return response({ items: [pending], nextCursor: null });
      if (String(url).includes('/audit')) return response({ entries: [
        { id: `${pending.id}-0001`, action: 'report_submitted', nextStatus: 'submitted', reason: 'Report submitted.', occurredAt: pending.submittedAt },
      ] });
      if (String(url).endsWith('/review') && init.method === 'POST') {
        const requestBody = JSON.parse(init.body);
        if (requestBody.action === 'verify') return response({
          item: {
            ...pending,
            status: 'verified_pending_catalog_update',
            revision: 3,
            referenceVerification: {
              sourceUrl: requestBody.verifiedSource.url,
              issuingAuthority: requestBody.verifiedSource.issuingAuthority,
              publicationDate: requestBody.verifiedSource.publicationDate || null,
              publicationDateState: requestBody.verifiedSource.publicationDate ? 'published' : 'not_stated',
              lastVerifiedAt: '2026-12-25T12:00:00Z',
            },
          },
          message: 'Source review was recorded. The public facility listing has not changed.',
        });
        return response({
          item: { ...pending, status: 'under_review', revision: 2 },
          message: 'Moderator status and audit entry were recorded.',
        });
      }
      throw new Error(`Unexpected request ${url}`);
    });
    renderQueue();
    fireEvent.click(await screen.findByRole('button', { name: /Start review/i }));
    const article = screen.getByRole('article');
    await waitFor(() => expect(within(article).getByText('Under review')).toBeTruthy());
    expect(screen.getByText(/does not automatically change the public listing/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /View review history/i }));
    expect(await screen.findByText(/Report submitted/)).toBeTruthy();
    expect(fetch.mock.calls[1][1].headers.Authorization).toBe('Bearer admin-session-token');
    expect(fetch.mock.calls[1][1].body).toContain('start_review');
    const verify = screen.getByRole('button', { name: /Verify source; listing update pending/i });
    expect(verify.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Public HTTPS source URL'), { target: { value: 'https://municipality.example.gov.in/facility-hours' } });
    fireEvent.change(screen.getByLabelText('Issuing authority shown on source'), { target: { value: 'Sample Municipal Authority' } });
    fireEvent.click(verify);
    await waitFor(() => expect(within(article).getByText(/Verified — listing update pending/)).toBeTruthy());
    const verifyRequest = fetch.mock.calls.find(([, init]) => init?.method === 'POST' && JSON.parse(init.body).action === 'verify');
    expect(JSON.parse(verifyRequest[1].body).verifiedSource).toEqual({
      url: 'https://municipality.example.gov.in/facility-hours',
      issuingAuthority: 'Sample Municipal Authority',
    });
  });

  it('shows a retry action after an API failure', async () => {
    fetch.mockResolvedValueOnce(response({ error: 'Review service is unavailable.' }, 503));
    fetch.mockResolvedValueOnce(response({ items: [], nextCursor: null }));
    renderQueue();
    expect(await screen.findByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByText(/No facility reports have been submitted/)).toBeTruthy();
  });
});
