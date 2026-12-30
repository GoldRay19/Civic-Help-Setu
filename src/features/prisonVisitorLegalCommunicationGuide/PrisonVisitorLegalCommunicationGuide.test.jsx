// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PrisonVisitorLegalCommunicationGuide from './PrisonVisitorLegalCommunicationGuide.jsx';
import { GUIDE_RECORDS } from './catalog.js';
import routeDef from '../../learn/routes/prison-visitor-legal-communication-guide.js';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PrisonVisitorLegalCommunicationGuide integration tests', () => {
  it('registers a valid learn route definition pointing to the component', () => {
    expect(routeDef).toHaveLength(1);
    expect(routeDef[0].path).toBe('prison-visitor-legal-communication-guide');
    expect(routeDef[0].path.startsWith('/')).toBe(false);
    expect(typeof routeDef[0].load).toBe('function');
    expect(routeDef[0].title).toBeTruthy();
  });

  it('supports jurisdiction separation, partial state confirmation gaps, outdated-link filtering, and safety scanner', async () => {
    const user = userEvent.setup();
    render(<PrisonVisitorLegalCommunicationGuide asOfDate="2026-12-30" />);

    await waitFor(() => {
      expect(screen.getByText(/Showing \d+ of \d+ official records/i)).toBeTruthy();
    });

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Prison Visitor Procedure & Legal Communication Guide'
    );
    expect(screen.getByText(/Catalog last reviewed: 2026-12-30/i)).toBeTruthy();
    expect(
      screen.getByText(/No Visit Request Approval & No Restricted Facility Details/i)
    ).toBeTruthy();

    // State-specific rules separated from national baseline (Maharashtra)
    await user.selectOptions(screen.getByLabelText('Jurisdiction'), 'IN-MH');
    expect(screen.getByText(/State-specific rules \(Maharashtra\)/i)).toBeTruthy();
    expect(screen.getByText(/National baseline references \(IN-UNION\)/i)).toBeTruthy();
    expect(screen.getByText(/Maharashtra Prisons & Correctional Services Visitor Procedures/i)).toBeTruthy();
    expect(screen.queryByText(/Delhi Prisons Department Visitor Procedure Notice Hub/i)).toBeNull();

    // Karnataka partial coverage shows direct-confirmation callout
    await user.selectOptions(screen.getByLabelText('Jurisdiction'), 'IN-KA');
    expect(screen.getByText(/Partial state coverage — direct confirmation required/i)).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 4, name: /Karnataka State Legal Services Authority \(KSLSA\)/i })
    ).toBeTruthy();

    // Reset and filter outdated / flagged links
    await user.click(screen.getByRole('button', { name: 'Reset filters' }));
    await user.selectOptions(screen.getByLabelText('Link verification'), 'flagged');
    expect(
      screen.getByRole('heading', { level: 4, name: /Prison Legal Aid Clinic \(PLAC\) Weekly Schedules/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { level: 4, name: /Delhi State Legal Services Authority \(DSLSA\)/i })
    ).toBeTruthy();
    expect(screen.queryByText(/ePrisons India \/ National Prisons Information Portal/i)).toBeNull();

    // Filter direct confirmation required vs general published
    await user.selectOptions(screen.getByLabelText('Link verification'), 'all');
    await user.selectOptions(screen.getByLabelText('Confirmation requirement'), 'general');
    expect(screen.getByText(/NALSA Free Legal Aid/i)).toBeTruthy();
    expect(screen.queryByText(/Accessibility Arrangements for Visitors/i)).toBeNull();

    // Empty state via search
    await user.type(screen.getByLabelText('Search guide'), 'zzznonexistenttopic');
    expect(screen.getByText(/No matching official records found/i)).toBeTruthy();

    // Safety scanner warns on restricted facility details and approval implications
    const note = screen.getByLabelText(/Local preparation check/i);
    await user.type(note, 'Barrack 2 and your visit is approved');
    expect(screen.getByText(/Remove restricted details or approval claims/i)).toBeTruthy();
    expect(screen.getByText(/Possible restricted facility location/i)).toBeTruthy();
    expect(screen.getByText(/Addresses visitor as approved/i)).toBeTruthy();
  });

  it('rejects unsafe/outdated injected records honestly and supports error + retry recovery', async () => {
    const user = userEvent.setup();
    let attempt = 0;
    const loadData = vi.fn(() => {
      attempt += 1;
      if (attempt === 1) {
        return Promise.reject(new Error('Network unavailable'));
      }
      return Promise.resolve({
        records: [
          GUIDE_RECORDS[0],
          {
            ...GUIDE_RECORDS[0],
            id: 'unsafe-record',
            visitApproved: true,
          },
          {
            ...GUIDE_RECORDS[0],
            id: 'http-404-record',
            title: 'Old State Portal Link',
            httpStatus: 404,
          },
        ],
      });
    });

    render(<PrisonVisitorLegalCommunicationGuide loadData={loadData} asOfDate="2026-12-30" />);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Network unavailable');
    });

    await user.click(screen.getByRole('button', { name: 'Retry loading sources' }));

    await waitFor(() => {
      expect(screen.getByText(/Restricted or invalid records excluded/i)).toBeTruthy();
    });
    expect(screen.getByText(/Old State Portal Link/i)).toBeTruthy();
    expect(screen.getByText(/HTTP 404/i)).toBeTruthy();
  });
});
