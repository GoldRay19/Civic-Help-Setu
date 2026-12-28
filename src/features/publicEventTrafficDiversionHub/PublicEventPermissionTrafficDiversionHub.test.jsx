// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OFFICIAL_SOURCES } from './catalog.js';
import PublicEventPermissionTrafficDiversionHub from './PublicEventPermissionTrafficDiversionHub.jsx';
import { STORAGE_KEY } from './storage.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe('PublicEventPermissionTrafficDiversionHub UI', () => {
  it('supports guided keyboard navigation across tabs and reflects jurisdiction choices', () => {
    render(<PublicEventPermissionTrafficDiversionHub nowMs={Date.parse('2026-12-28T12:00:00Z')} />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Public Event Permission and Temporary Traffic Diversion Information Hub',
    );
    expect(screen.getByText(/NOT issue event permissions/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ City Jurisdiction Profile/i), {
      target: { value: 'goa-north' },
    });
    fireEvent.change(screen.getByLabelText(/Road \/ Venue Frontage Ownership/i), {
      target: { value: 'national_highway' },
    });
    expect(screen.getByText(/National Highway require separate highway-authority coordination/i)).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /1\. Event & Jurisdiction/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /2\. Central, State, District/i })).toBeTruthy();
    expect(screen.getAllByText(/District Magistrate \+ Goa Police model/i).length).toBeGreaterThanOrEqual(1);

    const secondTab = screen.getByRole('tab', { name: /2\. Authorities/i });
    fireEvent.keyDown(secondTab, { key: 'End' });
    expect(screen.getByRole('heading', { name: /6\. Privacy-Minimized Source Correction/i })).toBeTruthy();

    const lastTab = screen.getByRole('tab', { name: /6\. Report Correction/i });
    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(screen.getByRole('heading', { name: /1\. Event & Jurisdiction Intake/i })).toBeTruthy();
  });

  it('tracks document checklist progress and opt-in save/restore/clear draft', () => {
    render(<PublicEventPermissionTrafficDiversionHub nowMs={Date.parse('2026-12-28T12:00:00Z')} />);

    fireEvent.click(screen.getByRole('tab', { name: /3\. Documents/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1 of \d+ core items checked/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save selections on this device/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    fireEvent.click(screen.getByRole('checkbox', { name: /Written event brief/i }));
    fireEvent.click(screen.getByRole('button', { name: /Restore saved draft/i }));
    expect(screen.getByText(/1 of \d+ core items checked/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear saved copy/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/0 of \d+ core items checked/i)).toBeTruthy();
  });

  it('renders offline, conflict, outdated, and empty source states transparently', () => {
    render(
      <PublicEventPermissionTrafficDiversionHub
        initialOffline
        nowMs={Date.parse('2026-12-28T12:00:00Z')}
      />,
    );

    expect(screen.getByText(/You are offline/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Sources & Escalation/i }));

    fireEvent.change(screen.getByLabelText(/Review Scenario/i), {
      target: { value: 'conflict_focus' },
    });
    expect(screen.getByText(/Conflicting Road-Reopening Time Notices/i)).toBeTruthy();
    expect(screen.getByText(/Verify directly before relying on this record/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Review Scenario/i), {
      target: { value: 'empty_state' },
    });
    expect(screen.getByText(/No matching records found/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getByText(/Showing \d+ references/i)).toBeTruthy();
  });

  it('shows loading, error, and retry recovery when custom source loader fails then succeeds', async () => {
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce(OFFICIAL_SOURCES.slice(0, 2));

    render(<PublicEventPermissionTrafficDiversionHub loadSources={loader} />);

    await waitFor(() => {
      expect(screen.getByRole('alert').textContent).toMatch(/Unable to load curated source records/i);
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry loading sources/i }));
    await waitFor(() => {
      expect(loader).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('validates correction form and redacts sensitive fields in preview', () => {
    render(<PublicEventPermissionTrafficDiversionHub nowMs={Date.parse('2026-12-28T12:00:00Z')} />);
    fireEvent.click(screen.getByRole('tab', { name: /6\. Report Correction/i }));

    fireEvent.click(screen.getByRole('button', { name: /Generate Redacted Draft Preview/i }));
    expect(screen.getByText(/Enter the affected state, district, or local body/i)).toBeTruthy();
    expect(screen.getByText(/Provide a factual summary of at least 15 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Affected State, District, or Local Body/i), {
      target: { value: 'North Goa, Goa' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS/i), {
      target: { value: 'https://dip.goa.gov.in/road-closure-for-triathlon-event/' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Summary/i), {
      target: { value: 'Notice updated; contact 9876543210 about vehicle GA-01-CD-4321.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Redacted Draft Preview/i }));

    const preview = screen.getByRole('region', { name: /Redacted correction draft preview/i });
    expect(preview.textContent).toContain('North Goa, Goa');
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).not.toContain('GA-01-CD-4321');
    expect(preview.textContent).toContain('[REDACTED_PHONE]');
    expect(preview.textContent).toContain('[REDACTED_VEHICLE_NO]');
  });
});
