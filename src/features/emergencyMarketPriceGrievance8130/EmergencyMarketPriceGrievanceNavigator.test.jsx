// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import EmergencyMarketPriceGrievanceNavigator from './EmergencyMarketPriceGrievanceNavigator.jsx';
import { STORAGE_KEY } from './schema.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyMarketPriceGrievanceNavigator
        referenceTimestamp="2026-12-30T16:55:00+05:30"
        {...props}
      />
    </MemoryRouter>
  );
}

describe('EmergencyMarketPriceGrievanceNavigator UI (#8130)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders safety banner, non-stock-promise disclosure, official links, and timestamps', () => {
    renderWorkspace();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/does not promise stock availability/i)).toBeTruthy();
    expect(screen.getByText(/does not publish unverified accusations/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /National Consumer Helpline \(1915\)/i }).getAttribute('href')).toBe(
      'https://consumerhelpline.gov.in/'
    );
    expect(screen.getByRole('link', { name: /SACHET Disaster Alerts/i }).getAttribute('href')).toBe(
      'https://sachet.ndma.gov.in/'
    );
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard tab navigation and displays honest unavailable Legal Metrology gap', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    const firstTab = screen.getByRole('tab', { name: 'Closure Notices' });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Distribution Points' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/No stock-availability guarantee/i)).toBeTruthy();

    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: 'Sources & Corrections' }).getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(screen.getByRole('tab', { name: 'Closure Notices' }).getAttribute('aria-selected')).toBe('true');

    await user.click(screen.getByRole('tab', { name: 'Helplines & Legal Metrology' }));
    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'UP');
    expect(screen.getByText(/Standalone HTTPS URL Not Confirmed/i)).toBeTruthy();
    expect(screen.getAllByText(/Direct HTTPS URL unavailable/i).length).toBeGreaterThanOrEqual(1);
  });

  it('keeps resident-reported prices isolated and flags unverified accusations in scratchpad', async () => {
    const user = userEvent.setup();
    renderWorkspace({ initialTab: 'prices' });

    await user.type(screen.getByLabelText(/Item name/i), 'Onion');
    await user.type(screen.getByLabelText(/Reported price \(INR, optional\)/i), '90');
    await user.type(screen.getByLabelText(/General market area/i), 'Ward 5 mandi');
    await user.type(screen.getByLabelText(/Neutral factual note/i), 'Possible hoarder scam.');
    await user.click(screen.getByRole('button', { name: /Save unverified local note/i }));

    expect(screen.getByText(/Accusatory wording flagged/i)).toBeTruthy();
    expect(screen.getByText(/Unverified resident note \(local draft only — not published\)/i)).toBeTruthy();
    // Never written to localStorage
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('routes grievances, redacts PII in drafts, and manages consent-gated storage', async () => {
    const user = userEvent.setup();
    renderWorkspace({ initialTab: 'grievance' });

    await user.selectOptions(screen.getByLabelText(/What issue are you checking/i), 'medicine_overcharge');
    expect(screen.getAllByText(/NPPA Pharma Jan Samadhan/i).length).toBeGreaterThanOrEqual(1);

    await user.type(screen.getByLabelText(/General market area/i), 'Main Bazaar Ward 3');
    await user.type(
      screen.getByLabelText(/Factual discrepancy observed/i),
      'Medicine strip billed INR 250; contact 9876543210; printed MRP lower.'
    );
    await user.click(screen.getByRole('button', { name: /Generate redacted local draft/i }));
    expect(screen.getByText(/\[REDACTED_PHONE\]/i)).toBeTruthy();

    const consentCheckbox = screen.getByRole('checkbox', {
      name: /Remember state selection and checklist ticks/i,
    });
    await user.click(consentCheckbox);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    await user.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('handles loading, error retry, and empty search states cleanly', async () => {
    const user = userEvent.setup();
    const { unmount: u1 } = renderWorkspace({ initialLoading: true });
    expect(screen.getByRole('status').getAttribute('aria-busy')).toBe('true');
    u1();

    const { unmount: u2 } = renderWorkspace({ forceError: true });
    expect(screen.getByRole('alert')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Reload directory/i }));
    expect(screen.getByRole('heading', { level: 1 })).toBeTruthy();
    u2();

    renderWorkspace();
    await user.type(screen.getByLabelText(/Search official authorities/i), 'zzzz-no-match-xyz');
    expect(screen.getByText(/No matching official alert channels/i)).toBeTruthy();
    await user.click(screen.getAllByRole('button', { name: /Reset filters/i })[0]);
    expect(screen.getByText(/SACHET — National Disaster Alert Portal/i)).toBeTruthy();
  });
});
