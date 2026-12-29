// @vitest-environment jsdom
import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StateOrganDonationPledgeNavigator from './StateOrganDonationPledgeNavigator.jsx';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <StateOrganDonationPledgeNavigator {...props} />
    </MemoryRouter>
  );
}

describe('StateOrganDonationPledgeNavigator UI & accessibility', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, skip link, non-claim banners, and dated official authority info', () => {
    renderNavigator();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /Skip to navigator content/i })).toBeTruthy();
    expect(screen.getByText(/No Government Submission or Status Verification/i)).toBeTruthy();
    expect(
      screen.getByText(/Medical Eligibility Decided by Authorized Professionals/i)
    ).toBeTruthy();
    expect(screen.getAllByText(/1800-11-4770/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/2026-12-29/).length).toBeGreaterThanOrEqual(1);
  });

  it('switches states, flags stale and institutional-partner domains, and supports fallback state', () => {
    renderNavigator();
    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);

    fireEvent.change(stateSelect, { target: { value: 'KA' } });
    expect(screen.getByText(/Stale State Source Warning/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'MH' } });
    expect(screen.getByText(/Institutional Partner Domain Notice/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'other_state_ut' } });
    expect(screen.getByText(/All-India NOTTO Fallback Active/i)).toBeTruthy();
    const customInput = screen.getByLabelText(/Enter Your State \/ UT/i);
    fireEvent.change(customInput, { target: { value: 'Assam' } });
    expect(screen.getAllByText(/Assam \(All-India NOTTO Fallback\)/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard navigation across accessible workflow tabs', () => {
    renderNavigator();
    const tablist = screen.getByRole('tablist');
    const tabs = within(tablist).getAllByRole('tab');
    expect(tabs).toHaveLength(5);

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Official Pledge Registration/i })).toBeTruthy();

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('heading', { name: /Official Sources, Trust Tiers/i })).toBeTruthy();

    fireEvent.keyDown(tabs[4], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('handles family checklist, medical-eligibility refusal, validation, redaction, and clearing data', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /4\. Family Communication/i }));

    // Checklist toggle
    const checkbox = screen.getByRole('checkbox', {
      name: /Share your personal wish calmly/i,
    });
    fireEvent.click(checkbox);
    expect(checkbox.checked).toBe(true);
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('1');

    // Medical eligibility prompt refusal
    const medInput = screen.getByLabelText(/Have a question about medical eligibility/i);
    fireEvent.change(medInput, {
      target: { value: 'Am I eligible to donate with diabetes?' },
    });
    expect(screen.getByText(/Refused:/i)).toBeTruthy();

    // Validation on empty label
    fireEvent.click(screen.getByRole('button', { name: /Add Masked Local Reminder/i }));
    const labelInput = screen.getByLabelText(/Reminder Label/i);
    expect(labelInput.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText(/at least 3 characters/i)).toBeTruthy();

    // Masked PII redaction on submit
    fireEvent.change(labelInput, { target: { value: 'Saved Form 7 copy' } });
    fireEvent.change(screen.getByLabelText(/Acknowledgment Code/i), {
      target: { value: 'NOTTO-2026-4821' },
    });
    fireEvent.change(screen.getByLabelText(/Personal Reminder Note/i), {
      target: { value: 'Phone 9876543210 blood group O+' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Masked Local Reminder/i }));

    expect(screen.getByText('[MASKED_REF:***4821]')).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-HEALTH-DETAIL\]/)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();

    // Persistence off by default
    expect(window.localStorage.length).toBe(0);

    // Clear all local data
    fireEvent.click(screen.getByRole('button', { name: /Clear All Local Data/i }));
    expect(screen.getByText(/Saved Local Reminders \(0\)/i)).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('value')).toBe('0');
  });

  it('shows stale/unavailable synthetic source fixtures with suppressed links and empty-filter state', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Official Sources/i }));

    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);
    fireEvent.change(stateSelect, { target: { value: 'other_state_ut' } });

    const edgeToggle = screen.getByRole('checkbox', {
      name: /Include synthetic stale \/ unavailable source fixtures/i,
    });
    fireEvent.click(edgeToggle);

    expect(screen.getByText(/Simulated Unavailable State SOTTO Endpoint/i)).toBeTruthy();
    expect(screen.getByText(/Non-Government Third-Party Domain Blocked/i)).toBeTruthy();
    expect(screen.getAllByText(/Link suppressed/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByRole('link', { name: /example-paid-donor-agent\.test/i })).toBeNull();

    // Empty search state + reset
    const search = screen.getByLabelText(/Search Sources/i);
    fireEvent.change(search, { target: { value: 'zzz-no-match-999' } });
    expect(screen.getByRole('heading', { name: /No matching sources/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Reset Filters$/i }));
    expect(screen.queryByRole('heading', { name: /No matching sources/i })).toBeNull();
  });

  it('renders error and empty view states with safe recovery controls', () => {
    renderNavigator({ initialViewState: 'error' });
    expect(
      screen.getByRole('heading', { name: /Unable to load organ donation source directory/i })
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry Loading Built-In Directory/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();

    cleanup();
    renderNavigator({ initialViewState: 'empty' });
    expect(screen.getByRole('heading', { name: /No official source records loaded/i })).toBeTruthy();
  });
});
