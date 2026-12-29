// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StreetVendorCovTvcGuide from './StreetVendorCovTvcGuide.jsx';
import { clearGuideState } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <StreetVendorCovTvcGuide {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearGuideState();
});

afterEach(() => {
  cleanup();
  clearGuideState();
});

describe('StreetVendorCovTvcGuide interactive flows', () => {
  it('supports keyboard tab navigation and renders safeguards and offline banners', () => {
    renderGuide({ simulateOffline: true });
    expect(screen.getByText(/You are offline/i)).toBeTruthy();
    expect(screen.getByText(/Independent Informational Platform/i)).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: 'Workflow Router' });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Zones & PM SVANidhi' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Vending Zones, Categories & PM SVANidhi Separation/i })).toBeTruthy();
  });

  it('shows loading state and recovers from error state via Retry button', () => {
    const { unmount } = renderGuide({ initialLoadState: 'loading' });
    expect(screen.getByRole('status').textContent).toContain('Loading guide data');
    unmount();

    renderGuide({ simulateLoadError: true });
    expect(screen.getByRole('alert').textContent).toContain('Could not initialize the guide');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText('Jurisdiction-Aware Street Vendor Workflow Router')).toBeTruthy();
  });

  it('routes between MCD and NDMC without leaking MCD helpline and shows empty contact search state', () => {
    renderGuide({ initialTab: 'contacts' });
    const search = screen.getByLabelText(/Search by city, state, or local body/i);

    fireEvent.change(search, { target: { value: 'NDMC' } });
    expect(screen.getByText(/New Delhi Municipal Council/i)).toBeTruthy();
    expect(screen.queryByText('155305')).toBeNull();

    fireEvent.change(search, { target: { value: 'UnknownTownNoRecord' } });
    expect(screen.getByText('No matching local-body contacts found')).toBeTruthy();
  });

  it('validates, saves, masks, and deletes local follow-up tracker entries', () => {
    renderGuide({ initialTab: 'checklist' });
    expect(screen.getByText('No follow-up steps logged yet')).toBeTruthy();

    // Invalid empty submit shows validation errors
    fireEvent.click(screen.getByRole('button', { name: 'Save Follow-Up Locally' }));
    expect(screen.getByRole('alert').textContent).toContain('at least 4 characters');

    fireEvent.change(screen.getByLabelText(/Step Title/i), { target: { value: 'Visited zonal TVC desk' } });
    fireEvent.change(screen.getByLabelText(/Short Notes/i), { target: { value: 'Spoke to desk; phone 9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Follow-Up Locally' }));

    expect(screen.getByText(/Follow-up step saved locally/i)).toBeTruthy();
    expect(screen.getByText('Visited zonal TVC desk')).toBeTruthy();
    expect(screen.queryByText('9876543210')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Remove Entry' }));
    expect(screen.getByText('No follow-up steps logged yet')).toBeTruthy();
  });

  it('builds a masked grievance draft and switches to Hindi copy', () => {
    renderGuide({ initialTab: 'grievance' });
    fireEvent.change(screen.getByLabelText(/Factual Summary/i), {
      target: { value: 'Survey omission reported on 20 Dec; phone 9876543210.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Generate Masked Draft' }));
    expect(screen.getByLabelText('Generated masked grievance draft').textContent).toContain('NOT SUBMITTED');
    expect(screen.getByLabelText('Generated masked grievance draft').textContent).not.toContain('9876543210');

    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'hi' } });
    expect(screen.getByText(/स्वतंत्र जानकारी मंच/i)).toBeTruthy();
  });

  it('supports administrator staging updates, rejects invalid URLs, and resets to baseline', () => {
    renderGuide({ initialMode: 'admin' });
    expect(screen.getByText(/Administrator Data Maintenance Workspace/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Source ID/i), { target: { value: 'src-custom-ulb' } });
    fireEvent.change(screen.getByLabelText(/^Title/i), { target: { value: 'Bad Test Link' } });
    fireEvent.change(screen.getByLabelText(/Issuing Authority/i), { target: { value: 'Test ULB' } });
    fireEvent.change(screen.getByLabelText(/Jurisdiction \*/i), { target: { value: 'Test City' } });
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), { target: { value: 'https://unofficial.example.com' } });
    fireEvent.change(screen.getByLabelText(/Last-Verified Date/i), { target: { value: '2026-12-29' } });
    fireEvent.change(screen.getByLabelText(/Review Rationale/i), { target: { value: 'Checking rejection path' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Local Staging Update' }));

    expect(screen.getByRole('alert').textContent).toContain('.gov.in or .nic.in');

    // Fix URL to official domain and save
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), { target: { value: 'https://pmc.gov.in/' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Local Staging Update' }));
    expect(screen.getByText(/Saved local staging override for "src-custom-ulb"/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Reset to Baseline Catalog' }));
    expect(screen.getByText(/Cleared all local admin staging overrides/i)).toBeTruthy();
  });
});
