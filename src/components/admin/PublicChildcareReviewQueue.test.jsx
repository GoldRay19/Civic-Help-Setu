// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import PublicChildcareReviewQueue from './PublicChildcareReviewQueue.jsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('PublicChildcareReviewQueue (#4900)', () => {
  it('renders nothing for non-admin or non-Clerk actors', () => {
    const { container } = render(
      <PublicChildcareReviewQueue auth={{ user: { isClerk: true, role: 'citizen' } }} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('loads pending childcare submissions and records moderation decisions for Clerk admins', async () => {
    const fetchMock = vi.fn(async (url, opts) => {
      if (String(url).includes('view=queue')) {
        return {
          ok: true,
          json: async () => ({
            items: [
              {
                id: 'PCC-1001-ABCD',
                submissionKind: 'community_feedback',
                category: 'cleanliness_water_safety_feedback',
                jurisdictionLabel: 'Lucknow, Uttar Pradesh',
                schemeYear: '2026-27',
                status: 'pending_review',
                details: 'Drinking water filter cartridge replaced and ramp clear.',
                officialSourceUrl: 'https://balvikasup.gov.in/',
              },
            ],
          }),
        };
      }
      if (opts?.method === 'PATCH') {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            item: {
              id: 'PCC-1001-ABCD',
              submissionKind: 'community_feedback',
              category: 'cleanliness_water_safety_feedback',
              jurisdictionLabel: 'Lucknow, Uttar Pradesh',
              schemeYear: '2026-27',
              status: 'approved',
              details: 'Drinking water filter cartridge replaced and ramp clear.',
              officialSourceUrl: 'https://balvikasup.gov.in/',
            },
          }),
        };
      }
      return { ok: false, json: async () => ({}) };
    });

    vi.stubGlobal('fetch', fetchMock);

    render(
      <PublicChildcareReviewQueue
        auth={{
          user: { isClerk: true, role: 'admin' },
          getSessionToken: async () => 'clerk-admin-token',
        }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /Load Pending Childcare Submissions/i }));

    await waitFor(() => {
      expect(screen.getByText(/PCC-1001-ABCD/i)).toBeTruthy();
    });

    fireEvent.change(screen.getByLabelText(/Moderation reason/i), {
      target: { value: 'Verified privacy-safe facility observation.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'approved' }));

    await waitFor(() => {
      expect(screen.getByRole('status').textContent).toMatch(/Decision "approved" recorded/i);
    });
  });
});
