// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PdsPortabilityDisputeAssistant from './PdsPortabilityDisputeAssistant.jsx';
import { STORAGE_KEY, clearAssistantState } from './storage.js';

function renderAssistant(props = {}) {
  return render(
    <MemoryRouter>
      <PdsPortabilityDisputeAssistant {...props} />
    </MemoryRouter>
  );
}

describe('PdsPortabilityDisputeAssistant UI, states, accessibility & privacy', () => {
  beforeEach(() => {
    clearAssistantState();
  });

  afterEach(() => {
    cleanup();
    clearAssistantState();
    vi.restoreAllMocks();
  });

  it('renders scope disclaimer, 4-tier jurisdiction breakdown, and point-of-use official sources with freshness badges', () => {
    renderAssistant();

    expect(screen.getByText(/Information and navigation aid only/i)).toBeTruthy();
    expect(screen.getByText(/4-Tier Jurisdiction Breakdown/i)).toBeTruthy();
    expect(screen.getByRole('region', { name: /Central \/ National/i })).toBeTruthy();
    expect(screen.getByRole('region', { name: /State \/ UT Food Department/i })).toBeTruthy();
    expect(screen.getByRole('region', { name: /District Administration/i })).toBeTruthy();
    expect(screen.getByRole('region', { name: /Local Body & Service Point/i })).toBeTruthy();

    // Point-of-use official link metadata
    const impdsCard = screen.getByTestId('source-card-src-impds');
    expect(within(impdsCard).getByText(/Issuing authority/i)).toBeTruthy();
    expect(within(impdsCard).getByText(/Rule \/ notice version/i)).toBeTruthy();
    expect(within(impdsCard).getByText(/Last verified/i)).toBeTruthy();
    expect(within(impdsCard).getByRole('link', { name: /https:\/\/impds\.nic\.in\//i })).toBeTruthy();
    expect(within(impdsCard).getByLabelText('Status: Verified')).toBeTruthy();

    // Conflicting & unavailable edge cases visible at point of use
    expect(screen.getByTestId('source-card-src-nfsa-helpline-dir').textContent).toContain(
      'Conflicting guidance'
    );
    expect(screen.getByTestId('source-card-src-district-dgro-unverified').textContent).toContain(
      'Unavailable / unindexed'
    );
  });

  it('shows loading, error, and retry states cleanly', async () => {
    const user = userEvent.setup();
    const { unmount } = renderAssistant({ initialViewState: 'loading' });
    expect(screen.getByRole('status').textContent).toContain('Loading PDS portability guide');
    unmount();

    renderAssistant({ initialViewState: 'error' });
    expect(screen.getByRole('alert').textContent).toContain('Unable to display workflow');
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Guided Questions/i)).toBeTruthy();
  });

  it('shows offline banner when browser offline event fires', () => {
    renderAssistant();
    expect(screen.queryByText(/You appear to be offline/i)).toBeNull();
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();
    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/You appear to be offline/i)).toBeNull();
  });

  it('validates same home/destination state in inter-state mode and invalid dates', async () => {
    const user = userEvent.setup();
    renderAssistant();

    const destSelect = screen.getByLabelText(/Destination State \/ UT/i);
    await user.selectOptions(destSelect, 'maharashtra');
    expect(screen.getByText(/choose a destination state different from the home state/i)).toBeTruthy();
    expect(destSelect.getAttribute('aria-invalid')).toBe('true');

    const dateInput = screen.getByLabelText(/Visit \/ incident date/i);
    await user.type(dateInput, '2026-02-30');
    expect(screen.getByText(/valid calendar date in YYYY-MM-DD/i)).toBeTruthy();
    expect(dateInput.getAttribute('aria-invalid')).toBe('true');
  });

  it('supports keyboard tablist navigation (ArrowRight, ArrowLeft, Home, End)', async () => {
    renderAssistant();
    const tabs = screen.getAllByRole('tab');
    tabs[0].focus();

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[tabs.length - 1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[tabs.length - 1], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
    expect(tabs[tabs.length - 1].getAttribute('aria-selected')).toBe('true');
  });

  it('handles empty state, validation, redaction, and add/remove in the follow-up log', async () => {
    const user = userEvent.setup();
    renderAssistant({ initialTab: 'process' });

    expect(screen.getByText(/No local follow-up entries yet/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Add log entry/i }));
    expect(screen.getByText(/short non-sensitive label/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/Short label/i), 'FPS auth visit');
    await user.type(
      screen.getByLabelText(/Non-sensitive note/i),
      'Shop asked for OTP 482910 and phone 9876543210'
    );
    expect(screen.getByText(/Privacy shield active/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Add log entry/i }));
    const savedList = screen.getByRole('list', { name: /Saved local follow-up entries/i });
    expect(savedList.textContent).toContain('FPS auth visit');
    expect(savedList.textContent).not.toContain('482910');
    expect(savedList.textContent).not.toContain('9876543210');

    await user.click(screen.getByRole('button', { name: /Remove entry FPS auth visit/i }));
    expect(screen.getByText(/No local follow-up entries yet/i)).toBeTruthy();
  });

  it('filters sources directory, shows empty state with reset action, and keeps consent-gated storage off by default', async () => {
    const user = userEvent.setup();
    renderAssistant({ initialTab: 'sources' });

    // Opt-in storage off by default -> no localStorage write
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    await user.type(screen.getByLabelText(/Search authority, state, or version/i), 'zzzz-nonexistent');
    expect(screen.getByText(/No sources match your current filters/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByTestId('source-card-src-nfsa-portal')).toBeTruthy();

    // Enable consent toggle, verify storage works, then clear data
    await user.click(screen.getByLabelText(/Save draft on this device only/i));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Clear saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('generates redacted grievance draft and sanitized correction preview without leaking identifiers', async () => {
    const user = userEvent.setup();
    const { unmount } = renderAssistant({ initialTab: 'escalate' });

    await user.type(
      screen.getByLabelText(/Brief factual summary/i),
      'Denied ration; Aadhaar 5544 3322 1100 and card MH2026123456'
    );
    const preview = screen.getByLabelText(/Sanitized preparation draft preview/i);
    expect(preview.textContent).toContain('NOT SUBMITTED TO GOVERNMENT');
    expect(preview.textContent).not.toContain('5544 3322 1100');
    expect(preview.textContent).not.toContain('MH2026123456');
    unmount();

    renderAssistant({ initialTab: 'correction' });
    await user.type(
      screen.getByLabelText(/What changed or looks inaccurate/i),
      'Portal link moved to new page; test phone 9876543210 removed automatically.'
    );
    await user.click(screen.getByRole('button', { name: /Generate sanitized correction preview/i }));
    const corrPreview = screen.getByLabelText(/Sanitized correction report preview/i);
    expect(corrPreview.textContent).toContain('Source Correction Report');
    expect(corrPreview.textContent).not.toContain('9876543210');
  });

  it('switches language to Hindi and toggles plain-language mode', async () => {
    const user = userEvent.setup();
    renderAssistant();

    await user.selectOptions(screen.getByLabelText(/Display language/i), 'hi');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('PDS पोर्टेबिलिटी');
    expect(screen.getByText(/आधिकारिक स्रोत विवरण अंग्रेज़ी में रखे गए हैं/i)).toBeTruthy();

    await user.click(screen.getByLabelText(/सरल भाषा/i));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('सही कार्यालय');
  });
});
