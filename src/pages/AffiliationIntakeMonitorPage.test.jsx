// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext.jsx';
import { MONITORED_INSTITUTIONS } from '../data/affiliationIntakeMonitorData.js';
import AffiliationIntakeMonitorPage from './AffiliationIntakeMonitorPage.jsx';

const renderPage = (props = {}) =>
  render(
    <LanguageProvider>
      <MemoryRouter>
        <AffiliationIntakeMonitorPage asOfDate="2026-12-26T12:00:00.000Z" {...props} />
      </MemoryRouter>
    </LanguageProvider>
  );

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('AffiliationIntakeMonitorPage (#6234)', () => {
  it('renders disclaimers, authoritative portal links, separate provisional/final columns, and editorial flags', () => {
    renderPage();

    expect(
      screen.getByRole('heading', {
        name: /University Affiliated College Recognition & Course Intake Change Monitor/i,
      })
    ).toBeTruthy();

    expect(screen.getByText(/Informational listing only:/i)).toBeTruthy();
    expect(screen.getByText(/Illustrative fixture notice:/i)).toBeTruthy();

    // Authoritative official sources
    expect(screen.getByRole('link', { name: /Open University Grants Commission/i }).getAttribute('href')).toBe(
      'https://www.ugc.gov.in/'
    );
    expect(
      screen.getByRole('link', { name: /Open All India Council for Technical Education/i }).getAttribute('href')
    ).toBe('https://www.aicte-india.org/');

    // Accessible table headers separating provisional affiliation from final recognition
    expect(screen.getByRole('columnheader', { name: /Affiliation Status & Period/i })).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: /Final Recognition Status/i })).toBeTruthy();

    // Visible stale, missing renewal, conflict, and broken link flags
    expect(screen.getByText(/Stale or unverified records detected:/i)).toBeTruthy();
    expect(screen.getByText(/Missing renewal order past 2026-06-30/i)).toBeTruthy();
    expect(screen.getByText(/Institutional website broken \(HTTP 404\)/i)).toBeTruthy();
    expect(screen.getByText(/brochure lists 120 B.Tech CSE seats/i)).toBeTruthy();
  });

  it('supports alias/renamed college lookup, merged campus search, filter reset, and mobile filter toggle', () => {
    renderPage();

    const toggle = screen.getByRole('button', { name: /Show filters/i });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    const search = screen.getByLabelText(/Search college, alias, former name, campus, or course/i);
    fireEvent.change(search, { target: { value: 'Old City Arts College' } });
    expect(screen.getByText(/Showing 1 of 3 indexed campus records/i)).toBeTruthy();
    expect(screen.getByText(/Sample Vidya Arts & Science College/i)).toBeTruthy();

    // Empty state + reset
    fireEvent.change(search, { target: { value: 'does not exist college' } });
    expect(screen.getByText(/No institutions match these filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Showing 3 of 3 indexed campus records/i)).toBeTruthy();
  });

  it('opens accessible version history details and shows mid-session amendments', () => {
    renderPage();

    fireEvent.click(
      screen.getByRole('button', {
        name: /View details and version history for Sample Metro Institute of Engineering/i,
      })
    );

    const detailHeading = screen.getByRole('heading', {
      name: /Sample Metro Institute of Engineering .* Record History & Course Orders/i,
    });
    expect(detailHeading).toBeTruthy();
    expect(screen.getByText(/Mid-session addendum reduced B\.Tech\. CSE intake from 90 to 60/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Close details/i }));
    expect(
      screen.queryByRole('heading', {
        name: /Sample Metro Institute of Engineering .* Record History & Course Orders/i,
      })
    ).toBeNull();
  });

  it('tracks student pre-admission checklist progress and validates correction request drafts', () => {
    renderPage();

    const firstCheckbox = screen.getByLabelText(/Read the dated affiliation or continuation order/i);
    fireEvent.click(firstCheckbox);
    expect(screen.getByText('1 / 7 checked')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset checklist/i }));
    expect(screen.getByText('0 / 7 checked')).toBeTruthy();

    // Invalid empty submit
    fireEvent.click(screen.getByRole('button', { name: /Build redacted correction draft/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Select an institution to review/i);

    // Valid submit
    fireEvent.change(screen.getByLabelText(/^Institution$/i), {
      target: { value: 'sample-tech-institute-prov' },
    });
    fireEvent.change(screen.getByLabelText(/Official supporting source URL/i), {
      target: { value: 'https://www.aicte-india.org/' },
    });
    fireEvent.change(screen.getByLabelText(/Factual discrepancy summary/i), {
      target: { value: 'Order intake is 60 seats for the current academic session.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Build redacted correction draft/i }));

    expect(screen.getByText(/Nothing was sent to any server/i)).toBeTruthy();
    const preview = screen.getByLabelText(/Review drafted correction summary/i);
    expect(preview.value).toContain('NOT filed, verified, or transmitted');
    expect(preview.value).toContain('https://www.aicte-india.org/');
  });

  it('handles loading, failed source retrieval with retry recovery, unavailable source, and amended feeds', async () => {
    const amendedRecord = {
      ...MONITORED_INSTITUTIONS[0],
      version: MONITORED_INSTITUTIONS[0].version + 1,
      activeOrder: {
        ...MONITORED_INSTITUTIONS[0].activeOrder,
        orderRef: 'AMENDED-ORDER-2026-77',
      },
    };

    const loadData = vi
      .fn()
      .mockRejectedValueOnce(new Error('University portal timed out'))
      .mockResolvedValueOnce({ institutions: [amendedRecord] });

    renderPage({ loadData });

    expect(screen.getByText(/Loading affiliation records/i)).toBeTruthy();

    await waitFor(() => {
      expect(screen.getByText(/Unable to retrieve affiliation source/i)).toBeTruthy();
    });
    expect(screen.getByText(/University portal timed out/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));

    await waitFor(() => {
      expect(screen.getByText(/AMENDED-ORDER-2026-77/i)).toBeTruthy();
    });

    cleanup();

    renderPage({
      loadData: vi.fn().mockResolvedValueOnce({
        unavailable: true,
        message: 'Live order feed is offline; displaying reference snapshot.',
      }),
    });

    await waitFor(() => {
      expect(screen.getByText(/Live order feed is offline; displaying reference snapshot/i)).toBeTruthy();
    });
  });

  it('is registered in App routes, Navbar, RouteMetadata, Services, and diagnostics', () => {
    const appSource = readFileSync(resolve('src/App.jsx'), 'utf8');
    const navSource = readFileSync(resolve('src/components/Navbar.jsx'), 'utf8');
    const metaSource = readFileSync(resolve('src/components/RouteMetadata.jsx'), 'utf8');
    const servicesSource = readFileSync(resolve('src/pages/Services.jsx'), 'utf8');
    const diagSource = readFileSync(resolve('src/utils/diagnostics.js'), 'utf8');

    expect(appSource).toContain('path="/university-affiliation-monitor"');
    expect(appSource).toContain('path="/college-recognition-monitor"');
    expect(appSource).toContain('path="/services/university-affiliation-monitor"');
    expect(navSource).toContain("to: '/university-affiliation-monitor'");
    expect(metaSource).toContain('university-affiliation-monitor');
    expect(servicesSource).toContain('to="/university-affiliation-monitor"');
    expect(diagSource).toContain("'/university-affiliation-monitor'");
  });
});
