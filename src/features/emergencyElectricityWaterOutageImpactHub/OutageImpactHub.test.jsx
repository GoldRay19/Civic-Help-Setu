// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OutageImpactHub from './OutageImpactHub.jsx';
import { STORAGE_KEY } from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function renderHub(props = {}) {
  return render(
    <MemoryRouter>
      <OutageImpactHub {...props} />
    </MemoryRouter>
  );
}

describe('OutageImpactHub integration', () => {
  it('separates confirmed estimates from unverified observations and surfaces conflict/feed warnings', () => {
    renderHub();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Emergency Electricity & Water Outage Impact Reporting Hub'
    );
    expect(screen.getByText(/Confirmed Estimates & Official Announcements/i)).toBeTruthy();
    expect(screen.getByText(/Unverified Observations \(/i)).toBeTruthy();
    expect(screen.getByText(/Conflicting restoration ETAs detected/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable or missing data feed:/i)).toBeTruthy();
    expect(screen.getByText(/Stale data warning:/i)).toBeTruthy();
  });

  it('filters by locality and toggles grouped duplicate records', () => {
    renderHub();

    const jurisdictionSelect = screen.getByLabelText('Jurisdiction');
    fireEvent.change(jurisdictionSelect, { target: { value: 'IN-DL' } });

    const localitySelect = screen.getByLabelText('Locality / ward');
    fireEvent.change(localitySelect, {
      target: { value: 'Central Delhi · Karol Bagh Corridor' },
    });

    expect(screen.getByText(/Reposted feeder isolation advisory/i)).toBeTruthy();

    const dupToggle = screen.getByLabelText(/Show grouped duplicate records/i);
    fireEvent.click(dupToggle);
    expect(screen.queryByText(/Reposted feeder isolation advisory/i)).toBeNull();
    expect(screen.getByText(/Feeder inspection shutdown/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Keyword or reference code'), {
      target: { value: 'nonexistent-keyword-xyz' },
    });
    expect(screen.getByText(/No matching outage notices/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across ArrowRight, End, and Home', () => {
    renderHub();

    const firstTab = screen.getByRole('tab', { name: 'Outage Updates' });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Channels & Supply' }).getAttribute('aria-selected')).toBe(
      'true'
    );
    expect(screen.getByText(/Data Feed Availability/i)).toBeTruthy();

    const channelsTab = screen.getByRole('tab', { name: 'Channels & Supply' });
    fireEvent.keyDown(channelsTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Sources & Glossary' }).getAttribute('aria-selected')).toBe(
      'true'
    );

    const lastTab = screen.getByRole('tab', { name: 'Sources & Glossary' });
    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Outage Updates' }).getAttribute('aria-selected')).toBe(
      'true'
    );
  });

  it('renders loading, empty, and error states cleanly with retry recovery', () => {
    const { unmount } = renderHub({ initialStatus: 'loading' });
    expect(screen.getByText(/Loading outage notices/i)).toBeTruthy();
    unmount();

    const emptyView = renderHub({ initialStatus: 'empty' });
    expect(screen.getByText(/No outage notices available/i)).toBeTruthy();
    emptyView.unmount();

    renderHub({ initialStatus: 'error', initialError: 'Source timeout' });
    expect(screen.getByText(/Unable to load live outage feed/i)).toBeTruthy();
    expect(screen.getByText(/Source timeout/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText(/Feeder inspection shutdown/i)).toBeTruthy();
  });

  it('blocks sensitive health/vulnerability and PII details in impact reports and accepts safe drafts', () => {
    renderHub({ initialTab: 'report' });

    fireEvent.change(screen.getByLabelText(/Broad ward \/ sector \/ corridor/i), {
      target: { value: 'Rohini Sector 7 main road' },
    });
    fireEvent.change(screen.getByLabelText(/Service symptom summary/i), {
      target: { value: 'Resident uses oxygen concentrator and call 9876543210.' },
    });
    expect(screen.getByText(/Sensitive content blocked:/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Create local impact draft' }));
    expect(screen.getByText(/Do not include personal, health, or household vulnerability details/i)).toBeTruthy();
    expect(screen.getByText(/No local impact drafts saved in this session/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Service symptom summary/i), {
      target: { value: 'Streetlights and feeder supply off across three blocks.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create local impact draft' }));
    expect(screen.getByText(/Local unverified impact draft saved/i)).toBeTruthy();
    expect(screen.getByText(/Local Unverified Drafts \(1\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Remove draft' }));
    expect(screen.getByText(/No local impact drafts saved in this session/i)).toBeTruthy();
  });

  it('shows offline banner when navigator reports offline and keeps storage off by default', () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderHub();

    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Offline Summary' }));
    expect(screen.getByLabelText('Plain-text offline outage summary').textContent).toContain(
      'CIVIC HELP SETU — EMERGENCY ELECTRICITY & WATER OUTAGE SUMMARY'
    );
  });
});
