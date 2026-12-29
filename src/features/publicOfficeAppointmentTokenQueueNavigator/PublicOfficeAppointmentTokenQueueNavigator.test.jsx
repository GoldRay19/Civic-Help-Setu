// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicOfficeAppointmentTokenQueueNavigator from './PublicOfficeAppointmentTokenQueueNavigator.jsx';
import { clearNavigatorState } from './storage.js';

afterEach(() => {
  cleanup();
  clearNavigatorState();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <PublicOfficeAppointmentTokenQueueNavigator {...props} />
    </MemoryRouter>
  );
}

describe('PublicOfficeAppointmentTokenQueueNavigator interactive workflow', () => {
  it('renders single h1, disclaimer, unconfirmed live banner, and switches jurisdictions', () => {
    renderNavigator();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/not a government website, token booking service/i)).toBeTruthy();
    expect(screen.getByText(/Live queue status is UNCONFIRMED/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ UT \/ Jurisdiction/i), {
      target: { value: 'punjab' },
    });
    expect(screen.getByText(/Data Freshness Notice/i)).toBeTruthy();
  });

  it('supports keyboard navigation across WAI-ARIA tabs', () => {
    renderNavigator();
    const overviewTab = screen.getByRole('tab', { name: /Overview & Provenance/i });
    const routesTab = screen.getByRole('tab', { name: /Routes & Fallbacks/i });
    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    expect(routesTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(routesTab);
    expect(screen.getByText(/Official Complaint & Escalation Routes/i)).toBeTruthy();

    fireEvent.keyDown(routesTab, { key: 'End' });
    const sourcesTab = screen.getByRole('tab', { name: /Official Sources/i });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(sourcesTab, { key: 'Home' });
    expect(overviewTab.getAttribute('aria-selected')).toBe('true');
  });

  it('suppresses unverified/stale live queue samples and marks valid sample illustrative', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Live Queue Gatekeeper/i }));
    expect(screen.getByText(/Unavailable — no live integration/i)).toBeTruthy();

    const select = screen.getByLabelText(/Inspect feed verification scenario/i);
    fireEvent.change(select, { target: { value: 'stale_feed' } });
    expect(screen.getByText(/numeric wait suppressed/i)).toBeTruthy();

    fireEvent.change(select, { target: { value: 'missing_values' } });
    expect(screen.getByText(/never shown as 0/i)).toBeTruthy();

    fireEvent.change(select, { target: { value: 'fresh_official_illustrative' } });
    expect(screen.getAllByText(/ILLUSTRATIVE SAMPLE ONLY/i).length).toBeGreaterThanOrEqual(3);
  });

  it('validates correction drafts and handles consent-gated save/restore/clear', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Follow-Up & Corrections/i }));
    fireEvent.click(screen.getByRole('button', { name: /Generate safe local draft/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Describe the outdated/i), {
      target: { value: 'Official district portal updated its morning token guidance.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate safe local draft/i }));
    expect(screen.getByText(/Safe local correction draft ready/i)).toBeTruthy();

    // Try saving without consent
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getByText(/Please tick the local-save consent box/i)).toBeTruthy();

    // Consent and save
    fireEvent.click(screen.getByLabelText(/Allow saving my non-sensitive checklist/i));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getByText(/Draft saved locally/i)).toBeTruthy();

    // Clear
    fireEvent.click(screen.getByRole('button', { name: /Clear local data/i }));
    expect(screen.getByText(/All local navigator data has been cleared/i)).toBeTruthy();
  });

  it('renders loading, empty, and error states cleanly and recovers on retry', () => {
    const { unmount } = renderNavigator({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading public office navigator/i)).toBeTruthy();
    unmount();

    const emptyView = renderNavigator({ initialViewState: 'empty' });
    expect(screen.getByText(/No matching source records/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset and retry/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    emptyView.unmount();

    renderNavigator({ initialViewState: 'error' });
    expect(screen.getByRole('alert')).toBeTruthy();
  });

  it('switches UI language to Hindi and updates checklist count', () => {
    renderNavigator();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('सरकारी कार्यालय');

    fireEvent.change(screen.getByLabelText(/भाषा/i), { target: { value: 'en' } });
    fireEvent.click(screen.getByRole('tab', { name: /Document Checklist/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[1]);
    expect(screen.getByText(/1 \/ \d+ ready/)).toBeTruthy();
  });
});
