// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HomelessDisplacedEmergencySupportNavigator from './HomelessDisplacedEmergencySupportNavigator.jsx';
import { clearIssueReports } from './storage.js';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <HomelessDisplacedEmergencySupportNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('HomelessDisplacedEmergencySupportNavigator', () => {
  beforeEach(() => {
    clearIssueReports();
    window.HTMLElement.prototype.scrollIntoView = () => {};
  });

  afterEach(() => {
    cleanup();
  });

  it('renders one h1, no-proof notice, stale alert, duplicate alert, and all 5 categories', () => {
    renderNavigator();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/No proof required to browse:/i)).toBeTruthy();
    expect(screen.getByText(/Stale-data notice:/i)).toBeTruthy();
    expect(screen.getByText(/Duplicate shelter alert:/i)).toBeTruthy();

    expect(screen.getByText(/Ward 4 Municipal Night Shelter/i)).toBeTruthy();
    expect(screen.getByText(/Ward 7 Multipurpose Temporary Relief Centre/i)).toBeTruthy();
    expect(screen.getByText(/Ward 2 Emergency Community Kitchen/i)).toBeTruthy();
    expect(screen.getByText(/Ward 5 Public Sanitation/i)).toBeTruthy();
    expect(screen.getByText(/Ward 1 Displaced Resident Document Facilitation Desk/i)).toBeTruthy();
  });

  it('filters duplicates, district coverage gaps, and resets cleanly', () => {
    renderNavigator();

    fireEvent.click(screen.getByRole('button', { name: /Show duplicate records/i }));
    expect(screen.getByText(/Showing/i).textContent).toContain('2');
    expect(screen.getByText(/Alternate Feed Entry/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear all filters/i }));
    fireEvent.change(screen.getByLabelText(/^District$/i), { target: { value: 'kalahandi' } });
    expect(screen.getByText(/Coverage gap: No published listings for Kalahandi/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Ward 4 Municipal Night Shelter/i)).toBeTruthy();
  });

  it('supports loading, unavailable-source, and feed-error retry states', () => {
    renderNavigator();

    fireEvent.click(screen.getByRole('button', { name: /Preview loading/i }));
    expect(screen.getByText(/Refreshing emergency support directory/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview unavailable source/i }));
    const unavailAlert = screen.getByRole('alert');
    expect(unavailAlert.textContent).toContain('Official upstream source temporarily unavailable');
    expect(within(unavailAlert).getByRole('link', { name: /SACHET/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview feed error/i }));
    const errAlert = screen.getByRole('alert');
    expect(errAlert.textContent).toContain('Upstream support status feed unavailable');

    fireEvent.click(screen.getByRole('button', { name: /Retry loading navigator/i }));
    expect(screen.getByText(/Ward 4 Municipal Night Shelter/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across coverage gaps, duplicates, and official sources', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: /Navigator & Filters/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });

    const qualityTab = screen.getByRole('tab', { name: /Coverage Gaps & Duplicates/i });
    expect(qualityTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Coverage gap \(0 listings\)/i)).toBeTruthy();
    expect(screen.getByText(/Detected duplicate location groups \(1\)/i)).toBeTruthy();

    fireEvent.keyDown(qualityTab, { key: 'ArrowRight' });
    const sourcesTab = screen.getByRole('tab', { name: /Official Sources/i });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Archived Emergency Relief Checklist Reference/i)).toBeTruthy();
    expect(screen.getAllByText(/Stale \(/i).length).toBeGreaterThanOrEqual(1);
  });

  it('validates safe reporting form, redacts sensitive data live, saves locally, and deletes', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Report Inaccessible \/ Closed/i }));

    fireEvent.click(screen.getByRole('button', { name: /Generate redacted local draft/i }));
    expect(screen.getByText(/Describe the access barrier or closure/i)).toBeTruthy();
    expect(
      screen.getByLabelText(/What barrier, closure, or outage did you observe/i).getAttribute('aria-invalid'),
    ).toBe('true');

    fireEvent.change(screen.getByLabelText(/Optional notice \/ memo reference/i), {
      target: { value: 'DDMA-2026-8821' },
    });
    expect(screen.getByText(/••••8821/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What barrier, closure, or outage did you observe/i), {
      target: { value: 'Ramp blocked; contact phone 9876543210 was printed on gate notice.' },
    });
    expect(screen.getByText(/Privacy redaction active:/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I confirm this draft contains no resident names/i));
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted local draft/i }));

    expect(
      screen.getByRole('heading', { name: /Latest prepared draft \(NOT SUBMITTED\)/i }),
    ).toBeTruthy();
    expect(screen.getByText(/Saved local drafts \(1\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Delete draft/i }));
    expect(screen.getByText(/Saved local drafts \(0\)/i)).toBeTruthy();
  });
});
