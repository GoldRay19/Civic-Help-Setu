// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import DistrictFactorySafetyGuide from './DistrictFactorySafetyGuide.jsx';
import { OFFICIAL_SOURCES } from './catalog.js';
import routeDefs from '../../learn/routes/district-factory-safety-inspection-notice-guide.js';

describe('DistrictFactorySafetyGuide UI & accessibility', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders single h1, skip link, boundary guardrail, urgent helplines, and accessible tablist', () => {
    render(<DistrictFactorySafetyGuide />);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Skip to main content/i })).toBeTruthy();
    expect(screen.getByRole('region', { name: /Scope and limitations/i }).textContent).toMatch(
      /No Official Submission or Eligibility Check/i,
    );
    expect(screen.getByRole('link', { name: '112' }).getAttribute('href')).toBe('tel:112');
    expect(screen.getByRole('link', { name: '1098' }).getAttribute('href')).toBe('tel:1098');
    expect(screen.getByRole('link', { name: '15100' }).getAttribute('href')).toBe('tel:15100');
    expect(screen.getByRole('link', { name: '1930' }).getAttribute('href')).toBe('tel:1930');
    expect(screen.getByRole('tablist')).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(5);
  });

  it('supports keyboard navigation across tabs and role switching', () => {
    render(<DistrictFactorySafetyGuide />);

    const routerTab = screen.getByRole('tab', { name: 'Authority Router' });
    routerTab.focus();
    fireEvent.keyDown(routerTab, { key: 'ArrowRight' });

    const noticesTab = screen.getByRole('tab', { name: 'Inspection Notices' });
    expect(noticesTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(noticesTab);

    fireEvent.click(screen.getByRole('button', { name: 'Establishment / Occupier' }));
    expect(screen.getAllByText(/For establishments:/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.keyDown(noticesTab, { key: 'End' });
    const trackerTab = screen.getByRole('tab', { name: 'Milestones & Tracker' });
    expect(trackerTab.getAttribute('aria-selected')).toBe('true');
  });

  it('updates authority routing across state, sphere, concern, and fallback state', () => {
    render(<DistrictFactorySafetyGuide />);

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'other_state_ut' },
    });
    expect(screen.getByText(/Never substitute another state/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'gujarat' },
    });
    fireEvent.change(screen.getByLabelText(/District \/ Industrial Belt/i), {
      target: { value: 'Bharuch (Ankleshwar)' },
    });
    fireEvent.change(screen.getByLabelText(/Concern or Notice Category/i), {
      target: { value: 'chemical_pollution_offsite' },
    });
    expect(screen.getByText(/Bharuch \(Ankleshwar\), Gujarat/i)).toBeTruthy();
    expect(
      screen.getByRole('heading', {
        level: 3,
        name: /State Pollution Control Board \(SPCB\/PCC\).*Gujarat/i,
      }),
    ).toBeTruthy();
  });

  it('shows empty state and reset control when notice search has no matches', () => {
    render(<DistrictFactorySafetyGuide />);

    fireEvent.click(screen.getByRole('tab', { name: 'Inspection Notices' }));
    fireEvent.change(screen.getByLabelText(/Search Notices/i), {
      target: { value: 'no-such-notice-xyz' },
    });
    expect(screen.getByText(/No inspection notices matched/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset notice filters/i }));
    expect(screen.getByText(/Routine \/ Risk-Based Inspection Notice/i)).toBeTruthy();
  });

  it('surfaces stale, missing-date, and unavailable sources honestly', () => {
    const customSources = {
      ...OFFICIAL_SOURCES,
      mhDish: {
        ...OFFICIAL_SOURCES.mhDish,
        url: 'https://untrusted.example.com/fake',
        lastVerifiedDate: '2026-12-20',
      },
    };
    render(<DistrictFactorySafetyGuide sourceMap={customSources} referenceDate="2026-12-30" />);

    expect(
      screen.getAllByText(/Source link unavailable \/ unverified host/i).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Source freshness notice:/i)).toBeTruthy();
  });

  it('registers a valid LearnRoutes route definition without leading slash', async () => {
    expect(routeDefs).toHaveLength(1);
    const [route] = routeDefs;
    expect(route.path).toBe('district-factory-safety-inspection-notice-guide');
    expect(route.path.startsWith('/')).toBe(false);
    expect(route.title).toContain('District Factory Safety');
    expect(typeof route.load).toBe('function');
    const mod = await route.load();
    expect(typeof mod.default).toBe('function');
  });

  it('validates local tracker input, blocks PII, loads sample data, and removes entries', () => {
    render(<DistrictFactorySafetyGuide />);

    fireEvent.click(screen.getByRole('tab', { name: 'Milestones & Tracker' }));
    expect(screen.getByText(/No local reference notes saved yet/i)).toBeTruthy();

    // Submit empty / invalid with PII
    fireEvent.change(screen.getByLabelText(/Reference \/ Docket ID/i), {
      target: { value: 'BAD ID!' },
    });
    fireEvent.change(screen.getByLabelText(/Non-Identifying Summary/i), {
      target: { value: 'Contact 9876543210 for blocked exit' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save reference locally/i }));
    expect(screen.getByText(/Use 3–40 letters, numbers/i)).toBeTruthy();
    expect(screen.getByText(/Remove sensitive info/i)).toBeTruthy();

    // Valid save
    fireEvent.change(screen.getByLabelText(/Reference \/ Docket ID/i), {
      target: { value: 'LOCAL-DISH-2026-77' },
    });
    fireEvent.change(screen.getByLabelText(/Non-Identifying Summary/i), {
      target: { value: 'Missing guard on lathe machine' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save reference locally/i }));
    expect(screen.getByText('LOCAL-DISH-2026-77')).toBeTruthy();

    // Load privacy-safe sample records
    fireEvent.click(screen.getByRole('button', { name: /Load privacy-safe sample data/i }));
    expect(screen.getByText('SAMPLE-DISH-2026-104')).toBeTruthy();
    expect(screen.getAllByText(/\[Sample — Privacy-Safe\]/i).length).toBeGreaterThanOrEqual(2);

    // Clear all
    fireEvent.click(screen.getByRole('button', { name: /Clear all local notes/i }));
    expect(screen.getByText(/No local reference notes saved yet/i)).toBeTruthy();
  });

  it('uses safe target/rel attributes on external official source links', () => {
    render(<DistrictFactorySafetyGuide />);
    const links = screen.getAllByRole('link', { name: /Open official source/i });
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.getAttribute('href').startsWith('https://')).toBe(true);
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
  });
});
