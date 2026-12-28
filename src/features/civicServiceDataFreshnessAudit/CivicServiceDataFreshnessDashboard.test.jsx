// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CivicServiceDataFreshnessDashboard from './CivicServiceDataFreshnessDashboard.jsx';
import { STORAGE_KEY } from './storage.js';

function renderDashboard(props = {}) {
  return render(
    <MemoryRouter>
      <CivicServiceDataFreshnessDashboard {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.removeItem(STORAGE_KEY);
});

afterEach(() => {
  cleanup();
  window.localStorage.removeItem(STORAGE_KEY);
});

describe('CivicServiceDataFreshnessDashboard UI & accessibility (#7338)', () => {
  it('renders loading, error with retry, and offline states properly', () => {
    const { unmount } = renderDashboard({ initialLoadState: 'loading' });
    const loadingText = screen.getByText(/Loading freshness audit workspace/i);
    expect(loadingText.closest('[role="status"]')).toBeTruthy();
    unmount();

    const { unmount: unmountErr } = renderDashboard({ simulateLoadError: true });
    expect(screen.getByRole('alert').textContent).toMatch(/Unable to load freshness audit catalog/i);
    fireEvent.click(screen.getByRole('button', { name: /Retry loading catalog/i }));
    expect(screen.getByRole('heading', { name: /Summary metrics/i })).toBeTruthy();
    unmountErr();

    renderDashboard({ simulateOffline: true });
    expect(screen.getByText(/You are currently offline/i)).toBeTruthy();
  });

  it('supports keyboard navigation across ARIA tablist (ArrowRight, ArrowLeft, End, Home)', () => {
    renderDashboard();
    const overviewTab = screen.getByRole('tab', { name: /Overview & Routing/i });
    const queueTab = screen.getByRole('tab', { name: /Review Queue/i });
    const sourcesTab = screen.getByRole('tab', { name: /Sources & Follow-Up/i });

    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    expect(queueTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(queueTab);

    fireEvent.keyDown(queueTab, { key: 'End' });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(sourcesTab);

    fireEvent.keyDown(sourcesTab, { key: 'Home' });
    expect(overviewTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(overviewTab, { key: 'ArrowLeft' });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
  });

  it('handles jurisdiction switching, custom fallback, and Hindi language switch', () => {
    renderDashboard();
    const jurSelect = screen.getByLabelText(/^Jurisdiction$/i);
    fireEvent.change(jurSelect, { target: { value: 'CUSTOM' } });
    fireEvent.change(screen.getByLabelText(/Custom code/i), { target: { value: 'KL' } });
    const fallbackBanner = screen.getByText(/Jurisdiction fallback active/i).closest('[role="status"]');
    expect(fallbackBanner).toBeTruthy();
    expect(fallbackBanner.textContent).toContain('KL');

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(
      screen.getByRole('heading', {
        name: /नागरिक सेवा डेटा ताज़गी और आधिकारिक स्रोत ऑडिट डैशबोर्ड/i,
      }),
    ).toBeTruthy();
  });

  it('validates and saves review queue decisions, evidence snapshots, and shows empty filter state', () => {
    renderDashboard({ initialTab: 'queue' });

    // Empty search state + reset
    fireEvent.change(screen.getByLabelText(/^Search$/i), { target: { value: 'nonexistent-xyz' } });
    expect(screen.getByText(/No queue items match your filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));

    // Validation error when submitting blank rationale
    fireEvent.change(screen.getByLabelText(/Next queue state/i), {
      target: { value: 'verified_resolved' },
    });
    fireEvent.change(screen.getByLabelText(/Verified official HTTPS URL/i), {
      target: { value: 'https://unofficial.example.com/page' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local review decision/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Please fix the following/i);

    // Valid decision with PII scrubbed
    fireEvent.change(screen.getByLabelText(/Verified official HTTPS URL/i), {
      target: { value: 'https://sevasindhu.karnataka.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Review rationale/i), {
      target: { value: 'Verified replacement portal page; phone 9876543210 removed.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local review decision/i }));
    expect(screen.getByText(/Saved local review decision "verified_resolved"/i)).toBeTruthy();
    expect(screen.getByText(/1 sensitive item\(s\) auto-redacted/i)).toBeTruthy();

    // Switch to Evidence Snapshots and capture a snapshot
    fireEvent.click(screen.getByRole('tab', { name: /Evidence Snapshots/i }));
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://www.india.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Public excerpt/i), {
      target: { value: 'Observed active portal notice on 2026-12-28 with email test@example.org.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save evidence snapshot locally/i }));
    expect(screen.getByText(/Evidence snapshot saved locally/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_EMAIL\]/)).toBeTruthy();
  });

  it('toggles checklists, previews citizen warnings, and clears local state', () => {
    renderDashboard({ initialTab: 'checklists' });
    const firstCheckbox = screen.getByLabelText(/Confirm URL uses HTTPS/i);
    fireEvent.click(firstCheckbox);
    expect(firstCheckbox.checked).toBe(true);
    expect(screen.getByText(/1\/10 checked/i)).toBeTruthy();
    expect(screen.getByRole('region', { name: /Preview of citizen-facing warning banner/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear local audit data/i }));
    expect(screen.getByText(/0\/10 checked/i)).toBeTruthy();
  });
});
