// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OutageCorrelationDashboard from './OutageCorrelationDashboard.jsx';
import { STORAGE_KEY } from './storage.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  vi.restoreAllMocks();
});

function renderDashboard(props = {}) {
  return render(
    <MemoryRouter>
      <OutageCorrelationDashboard {...props} />
    </MemoryRouter>
  );
}

describe('OutageCorrelationDashboard', () => {
  it('renders single h1, non-government disclaimer, emergency notice, and synthetic warning', () => {
    renderDashboard();
    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(screen.getByText(/NOT a government service/i)).toBeTruthy();
    expect(screen.getByText(/Never rely on this guide for emergency dispatch/i)).toBeTruthy();
    expect(screen.getAllByText(/Synthetic Scenario/i).length).toBeGreaterThan(0);
    // Point-of-use official source link visible right on the initial dashboard
    expect(screen.getAllByRole('link', { name: /Official Source:/i }).length).toBeGreaterThan(0);
  });

  it('supports keyboard arrow navigation across tabs', () => {
    renderDashboard();
    const dashboardTab = screen.getByRole('tab', { name: 'Correlation Dashboard' });
    dashboardTab.focus();
    fireEvent.keyDown(dashboardTab, { key: 'ArrowRight' });

    const guideTab = screen.getByRole('tab', { name: 'Guided Authority Finder' });
    expect(guideTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(guideTab);

    fireEvent.keyDown(guideTab, { key: 'End' });
    const glossaryTab = screen.getByRole('tab', { name: 'Glossary' });
    expect(glossaryTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(dashboardTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows empty state when filters match nothing and recovers via Reset filters', () => {
    renderDashboard();
    const search = screen.getByLabelText(/Search Corridor or Department/i);
    fireEvent.change(search, { target: { value: 'nonexistent-corridor-xyz' } });

    expect(screen.getByText(/No matching incident clusters/i)).toBeTruthy();
    const resetButtons = screen.getAllByRole('button', { name: /Reset filters/i });
    fireEvent.click(resetButtons[resetButtons.length - 1]);
    expect(screen.queryByText(/No matching incident clusters/i)).toBeNull();
  });

  it('displays loading state and error state with working retry', async () => {
    const { unmount } = renderDashboard({ initialStatus: 'loading' });
    expect(screen.getByText(/Loading correlation view/i)).toBeTruthy();
    unmount();

    const onRefreshData = vi.fn().mockResolvedValue(undefined);
    renderDashboard({
      initialStatus: 'error',
      initialError: 'Synthetic load failure',
      onRefreshData,
    });
    expect(screen.getByText(/Unable to refresh correlation dataset/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRefreshData).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(/Filter Multi-Department Incident Clusters/i)).toBeTruthy();
  });

  it('shows offline banner when browser goes offline', () => {
    renderDashboard();
    expect(screen.queryByText(/Offline Mode:/i)).toBeNull();
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline Mode:/i)).toBeTruthy();
    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/Offline Mode:/i)).toBeNull();
  });

  it('switches jurisdictions across Central/State/District/Local-Body and handles unindexed regions', () => {
    renderDashboard();
    fireEvent.click(screen.getByRole('tab', { name: 'Guided Authority Finder' }));

    const stateSelect = screen.getByLabelText(/Select State \/ Jurisdiction Profile/i);
    fireEvent.change(stateSelect, { target: { value: 'IN-UP' } });
    expect(screen.getAllByText(/Outdated \(>90d\)/i).length).toBeGreaterThan(0);

    fireEvent.change(stateSelect, { target: { value: 'IN-UNINDEXED' } });
    expect(screen.getByText(/Unindexed Region Notice:/i)).toBeTruthy();

    // Emergency triage radio reveals hazard helplines
    fireEvent.click(screen.getByLabelText(/Hazard present/i));
    expect(screen.getByText(/Immediate Life-Safety Action Required:/i)).toBeTruthy();
  });

  it('flags and redacts sensitive PII in the document summary builder', () => {
    renderDashboard();
    fireEvent.click(screen.getByRole('tab', { name: 'Document Prep & Brief' }));

    const notesInput = screen.getByLabelText(/Non-Personal Incident Notes/i);
    fireEvent.change(notesInput, { target: { value: 'Contact 9876543210 or Aadhaar 1234 5678 9012' } });

    expect(screen.getByText(/Sensitive data detected:/i)).toBeTruthy();
    const preview = screen.getByLabelText(/Redacted multi-department incident summary/i);
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).not.toContain('1234 5678 9012');
    expect(preview.textContent).toContain('[REDACTED_PHONE]');
    expect(preview.textContent).toContain('[REDACTED_AADHAAR]');
  });

  it('enforces validation and zero-network local staging on source correction form', () => {
    renderDashboard();
    fireEvent.click(screen.getByRole('tab', { name: 'Report Correction' }));

    fireEvent.click(screen.getByRole('button', { name: /Validate & Stage Local Correction/i }));
    expect(screen.getByText(/at least 15 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Suggested Official HTTPS URL/i), {
      target: { value: 'https://uppcl.org' },
    });
    fireEvent.change(screen.getByLabelText(/What Needs Correction/i), {
      target: { value: 'Re-verified UPERC outage circular URL for 2026 feeder restoration standards.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Stage Local Correction/i }));

    expect(screen.getByText(/Correction draft saved locally/i)).toBeTruthy();
    expect(screen.getByText(/Staged Local Correction Drafts/i)).toBeTruthy();
  });

  it('persists only after explicit opt-in consent and clears immediately on revoke/wipe', () => {
    renderDashboard();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const consentCheckbox = screen.getByLabelText(/Save non-sensitive preferences/i);
    fireEvent.click(consentCheckbox);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Clear Saved Data' }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
