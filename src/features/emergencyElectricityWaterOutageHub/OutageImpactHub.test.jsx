// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import OutageImpactHub from './OutageImpactHub.jsx';
import { STORAGE_KEY } from './storage.js';

function renderHub(props = {}) {
  return render(
    <MemoryRouter>
      <OutageImpactHub {...props} />
    </MemoryRouter>
  );
}

describe('OutageImpactHub', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders separated confirmed vs unverified sections and data-quality alerts', () => {
    renderHub();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Emergency Electricity & Water Outage Impact Reporting Hub'
    );
    expect(screen.getByText(/Confirmed official estimates \(4\)/i)).toBeTruthy();
    expect(screen.getByText(/Unverified observations \(2\)/i)).toBeTruthy();
    expect(screen.getByText(/Conflicting ETAs or statuses detected/i)).toBeTruthy();
    expect(screen.getByText(/Possible duplicate incidents/i)).toBeTruthy();
    expect(screen.getByText(/Stale-data warning:/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable or missing data feeds/i)).toBeTruthy();
  });

  it('filters by locality and displays empty state with reset action', async () => {
    const user = userEvent.setup();
    renderHub();
    const search = screen.getByLabelText('Locality or keyword');
    await user.type(search, 'NoSuchLocality999');
    expect(screen.getByText('No outage notices match these filters')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getByText(/Confirmed official estimates \(4\)/i)).toBeTruthy();
  });

  it('renders loading, empty, and error states with retry recovery', async () => {
    const user = userEvent.setup();
    const { unmount } = renderHub({ initialStatus: 'loading' });
    expect(screen.getByText('Loading outage notices')).toBeTruthy();
    unmount();

    const { unmount: unmountEmpty } = renderHub({ initialStatus: 'empty' });
    expect(screen.getByText('No outage notices available')).toBeTruthy();
    unmountEmpty();

    renderHub({ initialStatus: 'error', initialError: 'Feed timeout' });
    expect(screen.getByRole('alert').textContent).toContain('Unable to load outage feed');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText(/Confirmed official estimates \(4\)/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across hub sections', async () => {
    const user = userEvent.setup();
    renderHub();
    const firstTab = screen.getByRole('tab', { name: 'Notices & Updates' });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(
      screen.getByRole('tab', { name: 'Report Impact' }).getAttribute('aria-selected')
    ).toBe('true');
    await user.keyboard('{End}');
    expect(
      screen.getByRole('tab', { name: 'Sources & Channels' }).getAttribute('aria-selected')
    ).toBe('true');
    await user.keyboard('{Home}');
    expect(
      screen.getByRole('tab', { name: 'Notices & Updates' }).getAttribute('aria-selected')
    ).toBe('true');
  });

  it('blocks sensitive health details in impact report, supports redaction, and adds clean report as unverified', async () => {
    const user = userEvent.setup();
    renderHub();
    await user.click(screen.getByRole('tab', { name: 'Report Impact' }));
    await user.type(
      screen.getByLabelText(/General locality or ward/i),
      'Mayur Vihar Phase 1'
    );
    await user.type(
      screen.getByLabelText(/Factual note/i),
      'Resident uses dialysis machine and feeder is down.'
    );
    expect(screen.getByText(/Sensitive content detected:/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Save local impact report' }));
    expect(screen.getByText(/Could not save report:/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Redact flagged text' }));
    await user.click(screen.getByRole('button', { name: 'Save local impact report' }));
    expect(
      screen.getByText(/Structured impact report added under Unverified Observations/i)
    ).toBeTruthy();
    expect(screen.getByText(/Possible duplicate matched:/i)).toBeTruthy();

    // Consent is off by default so nothing is written to localStorage
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    await user.click(screen.getByRole('tab', { name: 'Notices & Updates' }));
    expect(screen.getByText(/Unverified observations \(3\)/i)).toBeTruthy();
  });

  it('shows offline summary text and stale/unavailable source metadata', async () => {
    const user = userEvent.setup();
    renderHub();
    await user.click(screen.getByRole('tab', { name: 'Offline Summary' }));
    expect(screen.getByLabelText('Offline outage summary text').textContent).toContain(
      'CONFIRMED OFFICIAL ESTIMATES (4)'
    );

    await user.click(screen.getByRole('tab', { name: 'Sources & Channels' }));
    expect(screen.getByText(/Stale \(.*d ago — re-verify\)/i)).toBeTruthy();
    expect(screen.getAllByText('Unavailable / missing')).toHaveLength(2);
    expect(screen.getByText('https://delhijalboard.delhi.gov.in/')).toBeTruthy();
  });
});
