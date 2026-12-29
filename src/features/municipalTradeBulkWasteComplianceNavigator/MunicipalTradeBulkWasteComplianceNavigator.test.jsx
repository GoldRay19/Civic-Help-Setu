// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MunicipalTradeBulkWasteComplianceNavigator from './MunicipalTradeBulkWasteComplianceNavigator.jsx';
import { clearNavigatorState } from './storage.js';

beforeEach(() => {
  clearNavigatorState();
});

afterEach(() => {
  cleanup();
  clearNavigatorState();
});

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <MunicipalTradeBulkWasteComplianceNavigator {...props} />
    </MemoryRouter>,
  );
}

describe('MunicipalTradeBulkWasteComplianceNavigator UI', () => {
  it('renders single h1, disclaimer, privacy safeguard, and switches city conflict alerts', () => {
    renderNavigator();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/not a government service/i)).toBeTruthy();
    expect(screen.getByText(/Privacy & data-minimization safeguard/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/City \/ Urban Local Body/i), {
      target: { value: 'bengaluru' },
    });
    expect(screen.getByText(/Jurisdiction \/ data-freshness alert \(Bengaluru\)/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/City \/ Urban Local Body/i), {
      target: { value: 'other_unmapped' },
    });
    expect(screen.getByText(/Local by-law data unavailable in this catalog/i)).toBeTruthy();
  });

  it('validates BWG self-check metrics and triggers national BWG threshold guidance', () => {
    renderNavigator();
    const wasteInput = screen.getByLabelText(/Daily solid waste/i);

    fireEvent.change(wasteInput, { target: { value: '-12' } });
    expect(screen.getByRole('alert').textContent).toContain('cannot be negative');

    fireEvent.change(wasteInput, { target: { value: '125' } });
    expect(screen.getByText(/Likely meets national BWG threshold/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across all five workflow sections', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: /1\. City Routing/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(document.activeElement?.textContent).toContain('2. National vs Local Rules');
    expect(screen.getByText(/National SWM Rules, 2026 vs\. Legacy 2016/i)).toBeTruthy();

    fireEvent.keyDown(document.activeElement, { key: 'End' });
    expect(document.activeElement?.textContent).toContain('5. Sources & Escalation');
    expect(screen.getByText(/Official Sources Directory & Freshness Audit/i)).toBeTruthy();
  });

  it('blocks sensitive input in the local register, saves valid entries, loads samples, and exports CSV', () => {
    renderNavigator({ initialTab: 'register' });

    fireEvent.change(screen.getByLabelText(/Masked facility label/i), {
      target: { value: '9876543210' },
    });
    fireEvent.change(screen.getByLabelText(/Quantity \(kg\)/i), {
      target: { value: '40' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save entry locally/i }));
    expect(screen.getByRole('alert').textContent).toContain('Remove sensitive details');

    fireEvent.change(screen.getByLabelText(/Masked facility label/i), {
      target: { value: 'BLDG-EAST-01' },
    });
    fireEvent.change(screen.getByLabelText(/Quantity \(kg\)/i), {
      target: { value: '82' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save entry locally/i }));
    expect(screen.getByText('BLDG-EAST-01')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Load illustrative samples/i }));
    expect(screen.getByText('DEMO-RWA-BLOCK-A')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview CSV export/i }));
    expect(screen.getByLabelText(/Formula-safe CSV preview/i).value).toContain('BLDG-EAST-01');
  });

  it('renders loading, empty, error with retry recovery, offline banner, and Hindi toggle', () => {
    const { unmount } = renderNavigator({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading compliance navigator/i)).toBeTruthy();
    unmount();

    const { unmount: unmountEmpty } = renderNavigator({ initialLoadState: 'empty' });
    expect(screen.getByText(/No matching city profiles/i)).toBeTruthy();
    unmountEmpty();

    renderNavigator({ simulateLoadError: true, simulateOffline: true });
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
    expect(screen.getByText(/Unable to display compliance navigator/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Select your city & generator profile/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी/i }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('नगरपालिका ट्रेड वेस्ट');
  });
});
