// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AnganwadiCentreServiceNavigator from './AnganwadiCentreServiceNavigator.jsx';
import { STORAGE_KEY, clearNavigatorState } from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
  clearNavigatorState();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearNavigatorState();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <AnganwadiCentreServiceNavigator {...props} />
    </MemoryRouter>
  );
}

describe('AnganwadiCentreServiceNavigator', () => {
  it('completes the primary user journey: locate -> service categories -> grievance note', () => {
    renderNavigator();

    // 1. Locate services shows official links, last-verified dates, and 1515 helpline update
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Anganwadi Centre Service Information and Grievance Navigator/i
    );
    expect(screen.getAllByText(/1515/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/14408/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/\[UNAVAILABLE\]/).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'maharashtra' },
    });
    expect(screen.getByRole('link', { name: /womenchild\.maharashtra\.gov\.in/i })).toBeTruthy();

    // 2. Service categories tab shows all 6 core services and supports filtering + reset
    fireEvent.click(screen.getByRole('tab', { name: /Service categories/i }));
    expect(screen.getByRole('heading', { name: 'Supplementary Nutrition' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Pre-school Non-formal Education' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Nutrition and Health Education' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Immunization' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Health Check-up' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Referral Services' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Delivery mode/i), {
      target: { value: 'nhm_convergence' },
    });
    expect(screen.queryByRole('heading', { name: 'Pre-school Non-formal Education' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Immunization' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Keyword search/i), {
      target: { value: 'zzz-no-match' },
    });
    expect(screen.getByText(/No service categories match your filter/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset service filters/i }));
    expect(screen.getByRole('heading', { name: 'Pre-school Non-formal Education' })).toBeTruthy();

    // 3. Grievance tab prepares a clean unsent local preparation note
    fireEvent.click(screen.getByRole('tab', { name: /Raise a grievance/i }));
    fireEvent.change(screen.getByLabelText(/General area/i), {
      target: { value: 'Haveli Block, Pune District' },
    });
    fireEvent.change(screen.getByLabelText(/Date observed/i), {
      target: { value: '2026-12-28' },
    });
    fireEvent.change(screen.getByLabelText(/Factual facility summary/i), {
      target: { value: 'Centre remained closed during morning hours on two working days.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & build unsent note/i }));
    expect(screen.getByText(/Unsent draft ready/i)).toBeTruthy();
    expect(screen.getByText(/Status: UNSENT DRAFT/)).toBeTruthy();
    expect(screen.getByText(/No response time or outcome is guaranteed/i)).toBeTruthy();
  });

  it('supports keyboard navigation across the tablist', () => {
    renderNavigator();
    const locateTab = screen.getByRole('tab', { name: /Locate services/i });
    locateTab.focus();

    fireEvent.keyDown(locateTab, { key: 'ArrowRight' });
    const servicesTab = screen.getByRole('tab', { name: /Service categories/i });
    expect(servicesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(servicesTab, { key: 'End' });
    const sourcesTab = screen.getByRole('tab', { name: /Sources & dates/i });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(sourcesTab, { key: 'Home' });
    expect(locateTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(locateTab, { key: 'ArrowLeft' });
    expect(sourcesTab.getAttribute('aria-selected')).toBe('true');
  });

  it('toggles low-bandwidth mode with aria-pressed state', () => {
    const { container } = renderNavigator();
    const toggle = screen.getByRole('button', { name: /Low-bandwidth mode: OFF/i });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: /Low-bandwidth mode: ON/i })).toBeTruthy();
    expect(container.querySelector('.acsn-root--low-bandwidth')).not.toBeNull();
  });

  it('surfaces outdated, conflicting, and incomplete jurisdiction warnings explicitly', () => {
    renderNavigator();
    const select = screen.getByLabelText(/State \/ Union Territory/i);

    fireEvent.change(select, { target: { value: 'delhi' } });
    expect(screen.getAllByText(/\[OUTDATED\]/).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(select, { target: { value: 'bihar' } });
    expect(screen.getAllByText(/\[CONFLICT\]/).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(select, { target: { value: 'other' } });
    expect(screen.getAllByText(/\[INCOMPLETE\]/).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole('link', { name: /india\.gov\.in\/official-website-states-and-union-territories/i })
    ).toBeTruthy();
  });

  it('validates grievance input, blocks sensitive PII without echoing, and hides form for SHe-Box route', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Raise a grievance/i }));

    // Empty/short submission fails cleanly
    fireEvent.click(screen.getByRole('button', { name: /Validate & build unsent note/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/general area/i);

    // Sensitive data rejected without echoing raw values
    fireEvent.change(screen.getByLabelText(/General area/i), {
      target: { value: 'Block East' },
    });
    fireEvent.change(screen.getByLabelText(/Date observed/i), {
      target: { value: '2026-02-30' },
    });
    fireEvent.change(screen.getByLabelText(/Factual facility summary/i), {
      target: { value: 'Child: Aarav Aadhaar 2345 6789 0123 phone 9876543210 missed meal.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & build unsent note/i }));
    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('valid calendar date');
    expect(alert.textContent).toContain('aadhaar');
    expect(alert.textContent).not.toContain('2345 6789 0123');
    expect(alert.textContent).not.toContain('9876543210');

    // Workplace sexual harassment routes strictly to SHe-Box without free-text form
    fireEvent.change(screen.getByLabelText(/Facility issue type/i), {
      target: { value: 'workplace_harassment_note' },
    });
    expect(screen.queryByLabelText(/Factual facility summary/i)).toBeNull();
    expect(screen.getByRole('link', { name: /shebox\.wcd\.gov\.in/i })).toBeTruthy();
  });

  it('requires opt-in consent before saving locally and purges on clear', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Raise a grievance/i }));

    const saveBtn = screen.getByRole('button', { name: /Save locally/i });
    expect(saveBtn.disabled).toBe(true);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.change(screen.getByLabelText(/General area/i), {
      target: { value: 'Ward 2, Mysuru' },
    });
    fireEvent.click(screen.getByRole('checkbox', { name: /allow saving this redacted note locally/i }));
    expect(saveBtn.disabled).toBe(false);

    fireEvent.click(saveBtn);
    expect(window.localStorage.getItem(STORAGE_KEY)).toContain('Ward 2, Mysuru');

    fireEvent.click(screen.getByRole('button', { name: /Clear saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('handles loading, error/retry, corrupted localStorage, and empty source search', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const { unmount } = renderNavigator({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading Anganwadi service guide/i)).toBeTruthy();
    unmount();

    renderNavigator({ initialViewState: 'error' });
    expect(screen.getByRole('alert').textContent).toMatch(/Unable to display guide view/i);
    fireEvent.click(screen.getByRole('button', { name: /Retry loading guide/i }));
    expect(screen.getByRole('tab', { name: /Locate services/i })).toBeTruthy();

    // Empty source filter state & recovery
    fireEvent.click(screen.getByRole('tab', { name: /Sources & dates/i }));
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'no-such-source-xyz' },
    });
    expect(screen.getByText(/No sources match your filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset source filters/i }));
    expect(screen.getByRole('link', { name: /bhuvan-app1\.nrsc\.gov\.in/i })).toBeTruthy();
  });
});
