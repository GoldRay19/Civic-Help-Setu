// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PublicCrematoriumFeeExplorer from './PublicCrematoriumFeeExplorer.jsx';
import { clearExplorerState } from './storage.js';
import { EXPLORER_META } from './catalog.js';

beforeEach(() => {
  window.localStorage.clear();
  clearExplorerState();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearExplorerState();
});

function renderExplorer(props = {}) {
  return render(
    <MemoryRouter>
      <PublicCrematoriumFeeExplorer {...props} />
    </MemoryRouter>,
  );
}

describe('PublicCrematoriumFeeExplorer UI & accessibility', () => {
  it('renders a single h1, skip link, non-submission notice, and supports keyboard tab navigation', async () => {
    const user = userEvent.setup();
    renderExplorer();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('link', { name: /skip to explorer content/i })).toBeTruthy();
    expect(screen.getByText(/no live furnace\/slot feed/i)).toBeTruthy();

    const dirTab = screen.getByRole('tab', { name: /facilities & fees/i });
    const authTab = screen.getByRole('tab', { name: /authority & steps/i });
    const glossaryTab = screen.getByRole('tab', { name: /plain-language glossary/i });

    dirTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(authTab);
    expect(authTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{End}');
    expect(document.activeElement).toBe(glossaryTab);
    expect(screen.getByText(/ULB \(Urban Local Body\)/i)).toBeTruthy();

    await user.keyboard('{Home}');
    expect(document.activeElement).toBe(dirTab);
  });

  it('filters facilities, toggles demo samples, shows empty state, and resets filters', async () => {
    const user = userEvent.setup();
    renderExplorer();

    expect(screen.getByText(/Sample Municipal Sector-A Electric Crematorium/i)).toBeTruthy();

    const demoCheckbox = screen.getByRole('checkbox', { name: /include clearly labeled/i });
    await user.click(demoCheckbox);
    expect(screen.queryByText(/Sample Municipal Sector-A Electric Crematorium/i)).toBeNull();

    const searchInput = screen.getByLabelText(/search facilities or terms/i);
    await user.type(searchInput, 'unmatched-query-zzz');
    expect(screen.getByText(/no matching facilities found/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /reset all filters/i }));
    expect(screen.getByText(/Sample Municipal Sector-A Electric Crematorium/i)).toBeTruthy();
  });

  it('supports arbitrary state/district routing and cantonment warnings in Authority & Steps tab', async () => {
    const user = userEvent.setup();
    renderExplorer();

    await user.click(screen.getByRole('tab', { name: /authority & steps/i }));
    const stateInput = screen.getByLabelText(/state \/ union territory/i);
    await user.clear(stateInput);
    await user.type(stateInput, 'Kerala');
    await user.selectOptions(
      screen.getByLabelText(/authority \/ ownership type/i),
      'cantonment_board',
    );

    expect(screen.getByText(/Cantonment jurisdiction notice/i)).toBeTruthy();
    expect(screen.getByText(/Step 3: Collect Cremation \/ Burial Slip/i)).toBeTruthy();
  });

  it('validates report checklist fields, redacts sensitive inputs, and gates persistence behind consent', async () => {
    const user = userEvent.setup();
    renderExplorer();

    // Pre-fill from a facility card
    const reportButtons = screen.getAllByRole('button', {
      name: /prepare issue checklist for this authority/i,
    });
    await user.click(reportButtons[0]);

    // Trigger inline validation errors
    await user.click(screen.getByRole('button', { name: /generate redacted unsent draft/i }));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('Please fix the highlighted fields');
    expect(screen.getByLabelText(/objective description/i).getAttribute('aria-invalid')).toBe(
      'true',
    );

    // Fill valid unofficial_charge report with PII and reference number
    await user.type(screen.getByLabelText(/district \/ zone/i), 'Central Zone');
    await user.type(screen.getByLabelText(/amount demanded/i), '900');
    await user.type(screen.getByLabelText(/published approved fee/i), '300');
    expect(screen.getByText(/exceeds the entered published rate by ₹600/i)).toBeTruthy();

    await user.type(
      screen.getByLabelText(/objective description/i),
      'Unreceipted excess fee asked. Phone 9876543210, Slip no: SLIP-123456.',
    );
    await user.type(screen.getByLabelText(/optional local reference marker/i), 'RCPT-2026-4455');

    // Generate WITHOUT consent — nothing persisted to localStorage
    await user.click(screen.getByRole('button', { name: /generate redacted unsent draft/i }));
    const preview = screen.getByRole('region', { name: /generated unsent draft/i });
    expect(preview.textContent).toContain('UNSENT LOCAL DRAFT');
    expect(preview.textContent).toContain('••••55');
    expect(preview.textContent).not.toContain('9876543210');
    expect(preview.textContent).not.toContain('SLIP-123456');
    expect(window.localStorage.getItem(EXPLORER_META.storageKey)).toBeNull();

    // Opt in to local storage consent -> saved
    await user.click(screen.getByRole('checkbox', { name: /optional local save consent/i }));
    expect(window.localStorage.getItem(EXPLORER_META.storageKey)).not.toBeNull();

    // Delete all saved drafts -> purged
    await user.click(screen.getByRole('button', { name: /delete all saved drafts/i }));
    expect(window.localStorage.getItem(EXPLORER_META.storageKey)).toBeNull();
  });

  it('switches checklist modes for missing_facility and maintenance_failure', async () => {
    const user = userEvent.setup();
    renderExplorer();

    await user.click(screen.getByRole('tab', { name: /reporting checklist/i }));
    await user.click(screen.getByRole('radio', { name: /report a missing or unlisted facility/i }));
    expect(screen.getByLabelText(/ward \/ gram panchayat \/ sector/i)).toBeTruthy();

    await user.click(
      screen.getByRole('radio', { name: /report maintenance or accessibility failures/i }),
    );
    expect(screen.getByText(/electric\/cng furnace or chamber out of order/i)).toBeTruthy();
  });

  it('surfaces stale, conflicting, unavailable, and incomplete sources in Sources & Health tab', async () => {
    const user = userEvent.setup();
    renderExplorer();

    await user.click(screen.getByRole('tab', { name: /sources & health/i }));
    const table = screen.getByRole('table', {
      name: /official government sources and verification dates/i,
    });
    expect(within(table).getAllByText('[STALE]').length).toBeGreaterThanOrEqual(2);
    expect(within(table).getAllByText('[CONFLICT]').length).toBeGreaterThanOrEqual(1);
    expect(within(table).getAllByText('[UNAVAILABLE]').length).toBeGreaterThanOrEqual(1);
    expect(within(table).getAllByText('[INCOMPLETE]').length).toBeGreaterThanOrEqual(1);

    await user.selectOptions(screen.getByLabelText(/filter sources by health status/i), 'unavailable');
    expect(within(table).getAllByText('[UNAVAILABLE]').length).toBe(1);
    expect(within(table).queryByText('[VERIFIED PORTAL]')).toBeNull();
  });

  it('displays retryable error state when source feed fails', async () => {
    const user = userEvent.setup();
    renderExplorer({ sourceError: 'Upstream municipal source temporarily unavailable.' });

    const errorAlert = screen.getByRole('alert');
    expect(errorAlert.textContent).toContain('Source feed unavailable');
    await user.click(screen.getByRole('button', { name: /load fallback verified snapshot/i }));
    expect(screen.queryByText(/Source feed unavailable/i)).toBeNull();
  });
});
