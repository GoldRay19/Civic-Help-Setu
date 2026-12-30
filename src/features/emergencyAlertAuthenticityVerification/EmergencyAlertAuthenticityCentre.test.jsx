// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyAlertAuthenticityCentre from './EmergencyAlertAuthenticityCentre.jsx';
import { clearLocalReportsState } from './storage.js';
import { STORAGE_KEY } from './schema.js';

function renderCentre(props = {}) {
  return render(
    <MemoryRouter initialEntries={['/learn/emergency-alert-authenticity-verification']}>
      <EmergencyAlertAuthenticityCentre {...props} />
    </MemoryRouter>
  );
}

describe('EmergencyAlertAuthenticityCentre UI (#8031)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearLocalReportsState();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders header, disclaimer, rules, stale and unavailable banners, and summary stats', () => {
    renderCentre();

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Emergency Public Alert Authenticity & Misinformation Verification Centre'
    );
    expect(screen.getByText(/Independent Tool — Not an Official Government Alert Feed/i)).toBeTruthy();
    expect(screen.getByText(/Never trust a screenshot alone/i)).toBeTruthy();
    expect(screen.getByText(/Upstream source unavailable/i)).toBeTruthy();
    expect(screen.getByText(/Stale verification warning/i)).toBeTruthy();
  });

  it('shows validation errors on empty submission and bad issue time', () => {
    renderCentre();

    fireEvent.click(screen.getByRole('button', { name: 'Verify notice' }));
    expect(screen.getByText(/Paste the notice text\/headline or enter a link to check/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Notice text or headline/i), {
      target: { value: 'Heavy rainfall advisory for coastal region' },
    });
    fireEvent.change(screen.getByLabelText(/Claimed issue time/i), {
      target: { value: 'tomorrow morning' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Verify notice' }));
    expect(screen.getByText(/Use a full ISO timestamp with timezone/i)).toBeTruthy();
  });

  it('tests screenshot-only, forged link (defanged), expired, revised, withdrawn, and conflicting presets', () => {
    renderCentre();

    // Screenshot-only safeguard
    fireEvent.click(screen.getByRole('button', { name: 'Screenshot-only forward' }));
    expect(
      screen.getByText(/Cannot authenticate from a forwarded screenshot alone/i)
    ).toBeTruthy();

    // Forged lookalike link must be defanged and NOT rendered as a clickable anchor
    fireEvent.click(screen.getByRole('button', { name: 'Forged lookalike link' }));
    const verdict = screen.getByRole('region', { name: 'Verification result' });
    expect(within(verdict).getByText(/High risk: forged or unsafe link detected/i)).toBeTruthy();
    expect(within(verdict).getByText(/hxxps\[:\/\/\]sachet\[\.\]ndma\[\.\]gov\[\.\]in/i)).toBeTruthy();
    expect(within(verdict).queryByRole('link', { name: /alert-check/i })).toBeNull();

    // Expired warning
    fireEvent.click(screen.getByRole('button', { name: 'Expired marine warning' }));
    expect(within(verdict).getByText(/Warning has expired/i)).toBeTruthy();

    // Superseded v1 notice + plain-text brief toggle
    fireEvent.click(screen.getByRole('button', { name: 'Superseded v1 notice' }));
    expect(within(verdict).getByText(/Outdated version — alert has been revised/i)).toBeTruthy();
    expect(within(verdict).getByText(/Newer revision available: v2/i)).toBeTruthy();
    fireEvent.click(within(verdict).getByRole('button', { name: 'View plain-text brief' }));
    expect(within(verdict).getByText(/NOT AN OFFICIAL GOVERNMENT ALERT FEED/i)).toBeTruthy();

    // Withdrawn notice
    fireEvent.click(screen.getByRole('button', { name: 'Withdrawn wind advisory' }));
    expect(within(verdict).getByText(/Official alert was withdrawn/i)).toBeTruthy();

    // Conflicting authority statements
    fireEvent.click(screen.getByRole('button', { name: 'Conflicting authority alert' }));
    expect(within(verdict).getByText(/Conflicting official authority statements detected/i)).toBeTruthy();
    expect(within(verdict).getByText(/Conflicting statements to compare/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across all sections', () => {
    renderCentre();

    const verifyTab = screen.getByRole('tab', { name: 'Verify Notice' });
    verifyTab.focus();
    fireEvent.keyDown(verifyTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Alert Board' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(document.activeElement, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Official Sources' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(document.activeElement, { key: 'Home' });
    expect(verifyTab.getAttribute('aria-selected')).toBe('true');
  });

  it('filters Alert Board including empty state, and displays history and official sources', () => {
    renderCentre();

    fireEvent.click(screen.getByRole('tab', { name: 'Alert Board' }));
    expect(screen.getByText(/Conflicting official statements detected/i)).toBeTruthy();
    expect(screen.getByText(/Duplicate alerts flagged/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Search alerts'), {
      target: { value: 'zzzz-no-such-alert' },
    });
    expect(screen.getByText(/No alerts match these filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(screen.getAllByText(/Heavy rainfall advisory for Odisha coastal belt/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('tab', { name: 'Correction & Withdrawal History' }));
    expect(screen.getByText(/Correction, Revision & Withdrawal History/i)).toBeTruthy();
    expect(screen.getByText(/Official early withdrawal recorded/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Official Sources' }));
    const sourcesPanel = screen.getByRole('tabpanel', { name: 'Official Sources' });
    expect(within(sourcesPanel).getByRole('link', { name: 'https://sachet.ndma.gov.in/' })).toBeTruthy();
    expect(within(sourcesPanel).getByText('unavailable')).toBeTruthy();
  });

  it('submits redacted suspicious reports, detects duplicates, persists locally, and clears reports', () => {
    renderCentre();

    fireEvent.click(screen.getByRole('tab', { name: 'Report Suspicious Message' }));
    fireEvent.change(screen.getByLabelText(/Message description/i), {
      target: {
        value: 'Fake dam burst forward circulated with phone 9876543210 asking urgent share.',
      },
    });
    fireEvent.change(screen.getByLabelText(/Affected jurisdiction/i), {
      target: { value: 'Assam' },
    });
    fireEvent.change(screen.getByLabelText(/Suspicious link/i), {
      target: { value: 'https://ndma-gov-in.xyz/dam' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save redacted local report' }));

    expect(screen.getByText(/NOT_PUBLISHED_LOCAL_ONLY/i)).toBeTruthy();
    expect(screen.getByText(/redacted 1 sensitive pattern/i)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.getByText(/hxxps\[:\/\/\]ndma-gov-in\[\.\]xyz\/dam/i)).toBeTruthy();

    // Re-submit duplicate
    fireEvent.change(screen.getByLabelText(/Message description/i), {
      target: {
        value: 'Fake dam burst forward circulated with phone 9112233445 asking urgent share.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save redacted local report' }));
    expect(screen.getByText(/Duplicate detected/i)).toBeTruthy();

    // Clear all local reports
    fireEvent.click(screen.getByRole('button', { name: 'Clear local reports' }));
    expect(screen.getByText(/No suspicious reports logged/i)).toBeTruthy();
  });

  it('renders loading, empty, error, recovery, and corrupted-storage recovery states', () => {
    const { unmount } = renderCentre({ initialStatus: 'loading' });
    expect(screen.getByText(/Loading verification registry/i)).toBeTruthy();
    unmount();

    const emptyView = renderCentre({ initialSources: [], initialAlerts: [] });
    expect(screen.getByText(/No official alert records loaded/i)).toBeTruthy();
    emptyView.unmount();

    window.localStorage.setItem(STORAGE_KEY, '{invalid-json');
    renderCentre();
    fireEvent.click(screen.getByRole('button', { name: 'Simulate source error' }));
    expect(screen.getByText(/Unable to verify against snapshot/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByRole('tab', { name: 'Verify Notice' })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Report Suspicious Message' }));
    expect(screen.getByText(/Corrupted local storage data was safely reset/i)).toBeTruthy();
  });
});
