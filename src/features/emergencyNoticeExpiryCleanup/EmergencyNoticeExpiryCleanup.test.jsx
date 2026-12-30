// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import EmergencyNoticeExpiryCleanup from './EmergencyNoticeExpiryCleanup.jsx';
import { clearCleanupState } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyNoticeExpiryCleanup {...props} />
    </MemoryRouter>
  );
}

describe('EmergencyNoticeExpiryCleanup workspace', () => {
  beforeEach(() => {
    clearCleanupState();
  });

  afterEach(() => {
    cleanup();
    clearCleanupState();
  });

  it('renders active view, stale-data warning, unavailable-source alert, and offline notice', () => {
    renderWorkspace({ initialOffline: true });

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Emergency Public Notice Expiry & Superseded Alert Cleanup'
    );
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
    expect(screen.getByText(/Stale-data warning:/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable source warning:/i)).toBeTruthy();

    const activePanel = screen.getByRole('tabpanel', { name: 'Active Alert View' });
    expect(within(activePanel).getByText(/Heavy rainfall advisory/i)).toBeTruthy();
  });

  it('supports keyboard tab switching and removes eligible notices from active view while keeping history', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    const activeTab = screen.getByRole('tab', { name: 'Active Alert View' });
    activeTab.focus();
    await user.keyboard('{ArrowRight}');

    const cleanupTab = screen.getByRole('tab', { name: 'Cleanup Queue' });
    expect(cleanupTab.getAttribute('aria-selected')).toBe('true');

    const cleanupPanel = screen.getByRole('tabpanel', { name: 'Cleanup Queue' });
    const removeButtons = within(cleanupPanel).getAllByRole('button', {
      name: /Remove from active view \(keep history\)/i,
    });
    expect(removeButtons.length).toBe(3);

    await user.click(removeButtons[0]);
    expect(screen.getByText(/Full revision history is preserved/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: 'Full History & Revisions' }));
    const historyPanel = screen.getByRole('tabpanel', { name: 'Full History & Revisions' });
    expect(within(historyPanel).getByText(/Removed from active view \(history kept\)/i)).toBeTruthy();
    expect(within(historyPanel).getByText(/High-wave caution/i)).toBeTruthy();
  });

  it('shows empty state on unmatched search and resets via Clear filters', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    const search = screen.getByLabelText('Search notices');
    await user.type(search, 'zzzz-no-match');
    const activePanel = screen.getByRole('tabpanel', { name: 'Active Alert View' });
    expect(within(activePanel).getByText('No active notices match your filters')).toBeTruthy();

    await user.click(within(activePanel).getByRole('button', { name: 'Clear filters' }));
    expect(within(activePanel).getByText(/Heavy rainfall advisory/i)).toBeTruthy();
  });

  it('validates and redacts personal data in the local-only update form', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.click(screen.getByRole('tab', { name: 'Stage Local Update' }));
    await user.click(screen.getByRole('button', { name: 'Save local staging update' }));
    expect(screen.getByText(/at least 10 characters/i)).toBeTruthy();

    const noteInput = screen.getByLabelText(/Plain-language verification note/i);
    await user.type(noteInput, 'Checked official bulletin; contact 9876543210 removed.');
    expect(screen.getByText(/Privacy redaction preview:/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: 'Save local staging update' }));
    expect(screen.getByText(/Not published to any government portal/i)).toBeTruthy();
    const audit = screen.getByRole('region', { name: 'Local audit trail' });
    expect(audit.textContent).not.toContain('9876543210');
    expect(audit.textContent).toContain('[REDACTED_PHONE]');
  });

  it('renders loading state and error state with retry recovery', async () => {
    const user = userEvent.setup();
    const { unmount } = renderWorkspace({ initialLoading: true });
    expect(screen.getByText('Evaluating notice lifecycles')).toBeTruthy();
    unmount();

    const onReload = vi.fn().mockResolvedValueOnce([]);
    renderWorkspace({ initialError: 'Simulated upstream timeout', onReload });
    const alerts = screen.getAllByRole('alert');
    expect(alerts.some((el) => el.textContent.includes('Simulated upstream timeout'))).toBe(true);

    await user.click(screen.getByRole('button', { name: 'Retry evaluation' }));
    expect(onReload).toHaveBeenCalledTimes(1);
    const activePanel = screen.getByRole('tabpanel', { name: 'Active Alert View' });
    expect(within(activePanel).getByText('No active notices match your filters')).toBeTruthy();
  });

  it('switches reference clock across UTC/IST expiry boundary', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    const activePanel = screen.getByRole('tabpanel', { name: 'Active Alert View' });
    const clockSelect = screen.getByRole('combobox', { name: /Reference clock/i });
    await user.selectOptions(clockSelect, '2026-12-30T00:14:59+05:30');
    expect(within(activePanel).getByText(/High-wave caution/i)).toBeTruthy();

    await user.selectOptions(clockSelect, '2026-12-29T18:45:00Z');
    expect(within(activePanel).queryByText(/High-wave caution/i)).toBeNull();
  });
});
