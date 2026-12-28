// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import PublicMarketLicenceEvictionNavigator from './PublicMarketLicenceEvictionNavigator.jsx';
import { clearNavigatorState } from './storage.js';

afterEach(() => {
  cleanup();
  clearNavigatorState();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <PublicMarketLicenceEvictionNavigator asOfDate="2026-12-29" {...props} />
    </MemoryRouter>
  );
}

describe('PublicMarketLicenceEvictionNavigator UI', () => {
  it('renders single h1, disclaimer, jurisdiction warnings, and switches language', () => {
    renderNavigator();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('note').textContent).toContain('independent information and navigation aid only');

    fireEvent.change(screen.getByLabelText(/Jurisdiction \/ Local Body/i), {
      target: { value: 'other_state_ulb' },
    });
    expect(screen.getByRole('alert').textContent).toContain('UNAVAILABLE');

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('सार्वजनिक बाज़ार');
  });

  it('supports keyboard navigation across tabs and toggles evidence checklist', () => {
    renderNavigator();
    const routeTab = screen.getByRole('tab', { name: /Routing & Summary/i });
    routeTab.focus();
    fireEvent.keyDown(routeTab, { key: 'ArrowRight' });

    const docsTab = screen.getByRole('tab', { name: /Evidence Checklist/i });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');

    const firstCheckbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(firstCheckbox);
    expect(firstCheckbox.checked).toBe(true);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).not.toBe('0');

    fireEvent.keyDown(docsTab, { key: 'Home' });
    expect(routeTab.getAttribute('aria-selected')).toBe('true');
  });

  it('validates notice deadline errors and fee comparison inputs', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Notice Timeline/i }));
    fireEvent.change(screen.getByLabelText(/Notice issue date/i), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByLabelText(/Printed response/i), {
      target: { value: '2026-12-10' },
    });
    expect(screen.getByRole('alert').textContent).toContain('earlier than the notice issue date');

    fireEvent.click(screen.getByRole('tab', { name: /Fee & Allotment/i }));
    fireEvent.change(screen.getByLabelText(/Previous paid fee/i), {
      target: { value: 'invalid' },
    });
    expect(screen.getByRole('alert').textContent).toContain('non-negative number');
  });

  it('enforces consent before local save and supports clearing saved data', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('button', { name: /Save Draft Locally/i }));
    expect(screen.getByRole('alert').textContent).toContain('consent');

    fireEvent.click(screen.getByLabelText(/I understand and consent/i));
    fireEvent.change(screen.getByLabelText(/Optional private preparation notes/i), {
      target: { value: 'Stall No: M-12 call 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Draft Locally/i }));
    expect(screen.getByRole('status').textContent).toContain('automatically redacted');

    fireEvent.click(screen.getByRole('button', { name: /Clear Saved Data/i }));
    expect(screen.getByRole('status').textContent).toContain('cleared');
  });

  it('shows empty state in source register when no match and validates correction form', () => {
    renderNavigator();
    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'no-such-market-record-zzz' },
    });
    expect(screen.getByText(/No matching source records/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Flag Outdated Rule/i }));
    fireEvent.click(screen.getByRole('button', { name: /Validate Local Correction Note/i }));
    expect(screen.getByRole('alert').textContent).toContain('Could not validate draft');

    fireEvent.change(screen.getByLabelText(/State \/ UT \/ City/i), {
      target: { value: 'Mumbai BMC' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS/i), {
      target: { value: 'https://portal.mcgm.gov.in/' },
    });
    fireEvent.change(screen.getByLabelText(/Summary of discrepancy/i), {
      target: { value: 'Market licence renewal circular needs updated date verification.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate Local Correction Note/i }));
    expect(screen.getByRole('status').textContent).toContain('Validated local draft ready');
  });

  it('renders loading, empty, and error states cleanly and allows recovery', () => {
    renderNavigator({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading market navigator/i)).toBeTruthy();
    cleanup();

    renderNavigator({ initialViewState: 'empty' });
    fireEvent.click(screen.getByRole('button', { name: /Restore Navigator/i }));
    expect(screen.getByRole('heading', { name: /Select Your Jurisdiction/i })).toBeTruthy();
    cleanup();

    renderNavigator({ initialViewState: 'error' });
    expect(screen.getByRole('alert').textContent).toContain('Unable to display navigator view');
    fireEvent.click(screen.getByRole('button', { name: /Try Again/i }));
    expect(screen.getByRole('heading', { name: /Select Your Jurisdiction/i })).toBeTruthy();
  });
});
