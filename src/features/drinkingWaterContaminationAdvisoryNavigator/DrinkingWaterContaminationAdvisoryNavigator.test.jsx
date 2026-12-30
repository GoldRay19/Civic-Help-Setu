// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DrinkingWaterContaminationAdvisoryNavigator from './DrinkingWaterContaminationAdvisoryNavigator.jsx';

function renderPage(props = {}) {
  return render(
    <MemoryRouter>
      <DrinkingWaterContaminationAdvisoryNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('DrinkingWaterContaminationAdvisoryNavigator UI workflows & states', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders disclaimer, stale-data banner, unavailable-source banner, conflict alert, withdrawn and missing-locality cards', () => {
    renderPage();

    expect(
      screen.getByText(/does NOT issue health diagnoses or water-treatment instructions/i),
    ).toBeTruthy();
    expect(screen.getByText(/Some records need re-verification/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable source links detected/i)).toBeTruthy();
    expect(screen.getByText(/overlapping conflict group\(s\) detected/i)).toBeTruthy();
    expect(screen.getByText(/Sample Scenario: Withdrawn Advisory/i)).toBeTruthy();
    expect(screen.getByText(/Sample Scenario: Notice Missing Ward or Locality Boundary/i)).toBeTruthy();

    // Dismissing stale banner works non-blockingly without hiding advisory records.
    fireEvent.click(screen.getByRole('button', { name: /Dismiss stale-data warning/i }));
    expect(screen.queryByText(/Some records need re-verification/i)).toBeNull();
    expect(screen.getByText(/Sample Scenario: Stale Record Needing Re-Verification/i)).toBeTruthy();
  });

  it('supports filtering advisories, empty state recovery, and keeping withdrawn notices toggleable', () => {
    renderPage();

    fireEvent.change(screen.getByLabelText(/Search area, authority, or title/i), {
      target: { value: 'zzz-no-match-zzz' },
    });
    expect(screen.getByText(/No matching advisory records/i)).toBeTruthy();

    fireEvent.click(screen.getAllByRole('button', { name: /^Reset filters$/i })[0]);
    expect(screen.getByText(/Sample Scenario: Withdrawn Advisory/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Keep withdrawn notices visible/i));
    expect(screen.queryByText(/Sample Scenario: Withdrawn Advisory/i)).toBeNull();
  });

  it('supports WAI-ARIA keyboard tab switching with ArrowRight, ArrowLeft, Home, and End', () => {
    renderPage();

    const firstTab = screen.getByRole('tab', { name: /Advisories & Revisions/i });
    const labsTab = screen.getByRole('tab', { name: /Testing Labs/i });
    const sourcesTab = screen.getByRole('tab', { name: /Sources & Report Issue/i });

    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(labsTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Public Laboratory & Testing Authority Pathways/i)).toBeTruthy();

    fireEvent.keyDown(labsTab, { key: 'End' });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Source Freshness Registry/i)).toBeTruthy();

    fireEvent.keyDown(sourcesTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(firstTab, { key: 'ArrowLeft' });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
  });

  it('enforces boundary confirmation before showing 1916 helpline and shows honest fallback for unlisted states', () => {
    renderPage({ initialTab: 'authorities' });

    expect(screen.getByText(/No local board substituted/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'delhi' },
    });
    expect(screen.queryByText(/1916 \(Listed on official DJB/i)).toBeNull();

    fireEvent.click(screen.getByLabelText(/I confirmed my ward\/colony is inside/i));
    expect(screen.getByText(/1916 \(Listed on official DJB/i)).toBeTruthy();
  });

  it('renders loading, error with retry recovery, and offline states', () => {
    const { unmount } = renderPage({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading water advisory reference/i)).toBeTruthy();
    unmount();

    const { unmount: unmountErr } = renderPage({ initialViewState: 'error' });
    expect(screen.getByText(/Unable to load advisory navigator data/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /National Portal of India/i })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    unmountErr();

    renderPage({ simulateOffline: true });
    expect(screen.getByText(/You appear offline/i)).toBeTruthy();
  });

  it('validates discrepancy report form, auto-redacts personal data, and falls back when clipboard is unavailable', () => {
    renderPage({ initialTab: 'sources' });

    // Submit empty form -> validation errors
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    expect(screen.getByText(/Please review the form/i)).toBeTruthy();

    // Fill with sensitive info and submit
    fireEvent.change(screen.getByLabelText(/General state, district, or ward/i), {
      target: { value: 'Jaipur Ward 4, House No. 22' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://phedwater.rajasthan.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Describe what looks outdated/i), {
      target: {
        value: 'Notice date looks conflicting. Do not call 9876543210 or mail citizen@example.org.',
      },
    });
    fireEvent.click(
      screen.getByLabelText(/I confirm this report excludes personal names/i),
    );
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));

    expect(screen.getByText(/Sensitive data auto-redacted/i)).toBeTruthy();
    const preview = screen.getByLabelText(/Redacted draft preview/i);
    expect(preview.value).not.toContain('9876543210');
    expect(preview.value).not.toContain('citizen@example.org');
    expect(preview.value).not.toContain('House No. 22');

    // Clipboard unavailable fallback
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    fireEvent.click(screen.getByRole('button', { name: /Copy redacted draft/i }));
    expect(screen.getByText(/Clipboard unavailable/i)).toBeTruthy();
  });

  it('never writes to localStorage or sessionStorage during interactive use', () => {
    const setLocal = vi.spyOn(window.localStorage.__proto__, 'setItem');
    const setSession = vi.spyOn(window.sessionStorage.__proto__, 'setItem');

    renderPage({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/Search authority, title, or jurisdiction/i), {
      target: { value: 'WQMIS' },
    });
    const table = screen.getByRole('table');
    expect(within(table).getByText(/JJM-WQMIS User Manual/i)).toBeTruthy();
    expect(setLocal).not.toHaveBeenCalled();
    expect(setSession).not.toHaveBeenCalled();
  });
});
