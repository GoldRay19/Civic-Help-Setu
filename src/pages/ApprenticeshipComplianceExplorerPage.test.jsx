// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ApprenticeshipComplianceExplorerPage from './ApprenticeshipComplianceExplorerPage.jsx';
import ApprenticeshipComplianceReviewQueue from '../components/admin/ApprenticeshipComplianceReviewQueue.jsx';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ApprenticeshipComplianceExplorerPage (#4904)', () => {
  it('renders explorer heading and updates document title', () => {
    render(<ApprenticeshipComplianceExplorerPage />);
    expect(document.title).toContain('Apprenticeship Employer Compliance');
    expect(
      screen.getByRole('heading', {
        name: /Public Apprenticeship Employer Compliance & Training Quality Evidence Explorer/i,
      })
    ).toBeTruthy();
  });

  it('renders explicit offline notice when offline mode is active', () => {
    render(<ApprenticeshipComplianceExplorerPage offline={true} />);
    expect(screen.getByText(/Offline \/ low-bandwidth mode active/i)).toBeTruthy();
  });

  it('gates Admin discrepancy review queue strictly to verified Clerk admin sessions', async () => {
    const user = userEvent.setup();
    const { rerender } = render(
      <ApprenticeshipComplianceReviewQueue auth={{ user: { isClerk: true, role: 'citizen' } }} />
    );
    expect(screen.queryByRole('button', { name: /Load Pending Discrepancy Observations/i })).toBeNull();

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    });
    vi.stubGlobal('fetch', fetchMock);

    rerender(
      <ApprenticeshipComplianceReviewQueue
        auth={{
          user: { isClerk: true, role: 'admin' },
          getSessionToken: async () => 'tok-admin',
        }}
      />
    );
    await user.click(screen.getByRole('button', { name: /Load Pending Discrepancy Observations/i }));
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/apprenticeship-compliance-reports?view=queue',
      expect.objectContaining({ headers: { Authorization: 'Bearer tok-admin' } })
    );
  });
});
