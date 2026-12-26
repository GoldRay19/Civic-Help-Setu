// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PrisonLegalAidNavigator from './PrisonLegalAidNavigator.jsx';
import { CATALOG_RECORDS } from './catalog.js';
import routeDef from '../../learn/routes/prison-legal-aid-navigator.js';

const allRouteModules = import.meta.glob('../../learn/routes/*.js', { eager: true });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('PrisonLegalAidNavigator integration tests', () => {
  it('registers a unique learn route without colliding with other routes', () => {
    expect(routeDef).toHaveLength(1);
    expect(routeDef[0].path).toBe('prison-legal-aid-navigator');
    const paths = Object.values(allRouteModules)
      .flatMap((mod) => mod.default || [])
      .map((entry) => entry.path);
    expect(paths.filter((p) => p === routeDef[0].path)).toHaveLength(1);
  });

  it('completes the main journey: loading, filtering, language switching, checklist, and empty reset', async () => {
    const user = userEvent.setup();
    let resolveLoad;
    const loadData = () =>
      new Promise((resolve) => {
        resolveLoad = resolve;
      });

    render(<PrisonLegalAidNavigator loadData={loadData} asOfDate="2026-12-26" />);

    // Loading state
    expect(screen.getByText(/Loading verified public reference records/i)).toBeTruthy();

    resolveLoad({ records: CATALOG_RECORDS, amendments: [], facilities: [] });

    // Ready state & semantic heading hierarchy
    await waitFor(() => {
      expect(screen.getByText(/Showing \d+ of \d+ verified records/i)).toBeTruthy();
    });
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);

    // Filter by jurisdiction
    await user.selectOptions(screen.getByLabelText('Jurisdiction'), 'IN-DL');
    expect(screen.getByText(/Delhi Prisons Department/i)).toBeTruthy();
    expect(screen.queryByText(/Maharashtra Prisons and Correctional Services/i)).toBeNull();

    // Multilingual guidance switch (Hindi -> Tamil -> Bengali -> English)
    await user.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('कारागार विधिक सहायता');

    await user.click(screen.getByRole('button', { name: 'தமிழ்' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('சிறை சட்ட உதவி');

    await user.click(screen.getByRole('button', { name: 'বাংলা' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('কারাগার আইনি সহায়তা');

    await user.click(screen.getByRole('button', { name: 'English' }));

    // Lawful request checklist toggle
    const firstCheck = screen.getByLabelText(/Identify the responsible State\/UT prison administration/i);
    await user.click(firstCheck);
    expect(screen.getByText(/Completed 1 of 5 preparation steps/i)).toBeTruthy();

    // Empty state via search query, then reset
    await user.type(screen.getByLabelText(/Search authorities or rules/i), 'zzzz-nonexistent-term');
    expect(screen.getByText(/No matching official records found/i)).toBeTruthy();

    await user.click(screen.getAllByRole('button', { name: 'Reset filters' })[0]);
    expect(screen.getByText(/Showing \d+ of \d+ verified records/i)).toBeTruthy();
  });

  it('handles failed source retrieval with an error alert and successful retry', async () => {
    const user = userEvent.setup();
    let attempt = 0;
    const loadData = vi.fn(() => {
      attempt += 1;
      if (attempt === 1) {
        return Promise.reject(new Error('Upstream portal unavailable (503)'));
      }
      return Promise.resolve({ records: CATALOG_RECORDS, amendments: [], facilities: [] });
    });

    render(<PrisonLegalAidNavigator loadData={loadData} asOfDate="2026-12-26" />);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toContain('Unable to load source records');
    });
    expect(screen.getByText(/503/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Retry loading sources' }));

    await waitFor(() => {
      expect(screen.getByText(/Showing \d+ of \d+ verified records/i)).toBeTruthy();
    });
    expect(loadData).toHaveBeenCalledTimes(2);
  });

  it('renders stale-data, unavailable-source, conflict, suspension, and jurisdiction-change notices', async () => {
    const loadData = () =>
      Promise.resolve({
        records: [
          ...CATALOG_RECORDS,
          {
            id: 'unsafe-dropped',
            title: 'Should Be Filtered',
            jurisdiction: 'IN-DL',
            category: 'authority',
            sourceUrl: 'https://eprisons.nic.in',
            publicationDate: '2026-01-01',
            effectiveDate: '2026-01-01',
            lastVerifiedDate: '2026-12-26',
            prisonerName: 'Redacted Person',
          },
        ],
        amendments: [
          {
            id: 'susp-fixture-1',
            amendmentType: 'temporary-suspension',
            jurisdiction: 'IN-DL',
            title: 'Fixture Temporary Visit Suspension',
            summary: 'Visits suspended for scheduled security maintenance.',
            effectiveDate: '2026-12-24',
            expiresOn: '2026-12-28',
            sourceUrl: 'https://tiharprisons.delhi.gov.in/',
          },
        ],
        facilities: [
          {
            id: 'fac-fixture-1',
            name: 'Fixture Regional Facility',
            jurisdiction: 'IN-DL',
            authority: 'Former Department',
            sourceUrl: 'https://eprisons.nic.in',
            jurisdictionHistory: [
              {
                effectiveDate: '2026-12-20',
                toJurisdiction: 'IN-MH',
                toAuthority: 'Updated Department',
                reason: 'Boundary transfer notification.',
              },
            ],
          },
        ],
      });

    render(<PrisonLegalAidNavigator loadData={loadData} asOfDate="2026-12-26" />);

    await waitFor(() => {
      expect(screen.getByText(/Active Temporary Visitor Suspensions \(1\)/i)).toBeTruthy();
    });
    expect(screen.getByText(/Fixture Temporary Visit Suspension/i)).toBeTruthy();
    expect(screen.getByText(/Facility Jurisdiction Changes/i)).toBeTruthy();
    expect(screen.getByText(/Boundary transfer notification/i)).toBeTruthy();
    expect(screen.getByText(/Stale Verification Notice/i)).toBeTruthy();
    expect(screen.getByText(/Editorial Review Flags/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable \/ Verify-at-Source Items/i)).toBeTruthy();
    expect(screen.getByText(/1 record was excluded/i)).toBeTruthy();
    expect(screen.queryByText(/Should Be Filtered/i)).toBeNull();
  });

  it('warns users when sensitive personal or prisoner details are entered in local notes', async () => {
    const user = userEvent.setup();
    render(
      <PrisonLegalAidNavigator
        loadData={() => Promise.resolve({ records: CATALOG_RECORDS, amendments: [], facilities: [] })}
        asOfDate="2026-12-26"
      />
    );
    await waitFor(() => {
      expect(screen.getByText(/Showing \d+ of \d+ verified records/i)).toBeTruthy();
    });

    const notes = screen.getByLabelText(/Optional non-sensitive preparation note/i);
    await user.type(notes, 'FIR 123/2026 barrack 2 phone 9876543210');

    expect(screen.getByText(/Sensitive information warning/i)).toBeTruthy();
    expect(screen.getByText(/Possible case or FIR reference detected/i)).toBeTruthy();
    expect(screen.getByText(/Possible personal mobile number detected/i)).toBeTruthy();
  });

  it('supports keyboard-only navigation and accessible print/download actions', async () => {
    const user = userEvent.setup();
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const createObjectUrlSpy = vi.fn(() => 'blob:mock-sheet');
    const revokeObjectUrlSpy = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectUrlSpy, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectUrlSpy, configurable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    render(
      <PrisonLegalAidNavigator
        loadData={() => Promise.resolve({ records: CATALOG_RECORDS, amendments: [], facilities: [] })}
        asOfDate="2026-12-26"
      />
    );
    await waitFor(() => {
      expect(screen.getByText(/Showing \d+ of \d+ verified records/i)).toBeTruthy();
    });

    // Keyboard tab lands on first skip navigation link
    await user.tab();
    expect(document.activeElement?.tagName).toBe('A');
    expect(document.activeElement?.getAttribute('href')).toBe('#pla-guidance');

    // Print and download actions work cleanly
    await user.click(screen.getByRole('button', { name: 'Print accessible summary' }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Download contact sheet (.txt)' }));
    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(revokeObjectUrlSpy).toHaveBeenCalledTimes(1);
  });
});
