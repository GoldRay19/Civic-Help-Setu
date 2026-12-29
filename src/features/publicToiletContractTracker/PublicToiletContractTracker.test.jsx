// @vitest-environment jsdom
import { describe, expect, it, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicToiletContractTracker from './PublicToiletContractTracker.jsx';
import { clearTrackerState, loadTrackerState } from './storage.js';

afterEach(() => {
  cleanup();
  clearTrackerState();
});

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <PublicToiletContractTracker {...props} />
    </MemoryRouter>
  );
}

describe('PublicToiletContractTracker UI', () => {
  it('renders disclaimer, routing provenance, and handles keyboard tab navigation', () => {
    renderTracker();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Public Toilet Maintenance Contract/i
    );
    expect(screen.getByText(/NOT affiliated with any government agency/i)).toBeTruthy();
    expect(screen.getByText(/\[NO LIVE STATUS\]/i)).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /1\. Route & Agency/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('tab', { name: /2\. Contract & Fee Check/i }).getAttribute('aria-selected')
    ).toBe('true');
    expect(
      screen.getByRole('heading', { level: 2, name: /Maintenance Contract & User-Charge/i })
    ).toBeTruthy();
  });

  it('switches jurisdictions and flags transit agency mismatch', () => {
    renderTracker();
    fireEvent.change(screen.getByLabelText(/City \/ Jurisdiction/i), {
      target: { value: 'chennai_gcc' },
    });
    expect(screen.getAllByText(/\[CONFLICT\]/i).length).toBeGreaterThanOrEqual(2);

    fireEvent.change(screen.getByLabelText(/Facility Type \/ Ownership/i), {
      target: { value: 'transit_or_agency' },
    });
    expect(screen.getByText(/Agency Mismatch Warning/i)).toBeTruthy();
  });

  it('validates and adds a local follow-up entry and enforces consent-gated storage', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /4\. Follow-Up History/i }));

    // Trigger invalid submit first
    fireEvent.click(screen.getByRole('button', { name: /Add Local Follow-Up Entry/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/landmark/i);

    // Valid submit
    fireEvent.change(screen.getByLabelText(/Public Landmark/i), {
      target: { value: 'Market Gate Ward 7' },
    });
    fireEvent.change(screen.getByLabelText(/Observation \/ Follow-Up Summary/i), {
      target: { value: 'No running water and broken latch observed during afternoon check.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Local Follow-Up Entry/i }));
    expect(screen.getByText(/Follow-up entry added locally/i)).toBeTruthy();
    expect(screen.getByText(/Market Gate Ward 7/)).toBeTruthy();

    // Consent off => nothing saved
    expect(loadTrackerState()).toBeNull();

    // Opt in => saved locally
    fireEvent.click(screen.getByLabelText(/Save my selections/i));
    expect(loadTrackerState()?.followUpHistory?.length).toBe(1);

    // Purge => cleared
    fireEvent.click(screen.getByRole('button', { name: /Withdraw Consent & Purge Data/i }));
    expect(loadTrackerState()).toBeNull();
  });

  it('renders loading, empty, and error states cleanly', () => {
    renderTracker({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading tracker guidance/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/View state/i), { target: { value: 'empty' } });
    expect(screen.getByText(/No local follow-up entries yet/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/View state/i), { target: { value: 'error' } });
    expect(screen.getByRole('alert').textContent).toMatch(/PTCT_LOCAL_VIEW/);

    fireEvent.click(screen.getByRole('button', { name: /Return to Tracker/i }));
    expect(screen.getByRole('tab', { name: /1\. Route & Agency/i })).toBeTruthy();
  });

  it('switches language to Hindi', () => {
    renderTracker();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/सार्वजनिक शौचालय/);
  });
});
