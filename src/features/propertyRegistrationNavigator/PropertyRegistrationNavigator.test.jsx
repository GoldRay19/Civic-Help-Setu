// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import PropertyRegistrationNavigator from './PropertyRegistrationNavigator.jsx';
import { clearNavigatorState, STORAGE_KEY } from './storage.js';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <PropertyRegistrationNavigator {...props} />
    </MemoryRouter>
  );
}

describe('PropertyRegistrationNavigator UI & Accessibility (#6454)', () => {
  beforeEach(() => {
    clearNavigatorState();
  });

  afterEach(() => {
    cleanup();
    clearNavigatorState();
  });

  it('mounts cleanly via LearnRoutes auto-discovery with single H1 and zero initial localStorage writes', async () => {
    render(
      <MemoryRouter initialEntries={['/learn/property-registration-stamp-duty-defect-navigator']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: /Property Registration Appointment, Stamp Duty Reference & Document Defect Navigator/i,
    });
    expect(heading).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Independent Preparation Tool — Not a Government Portal/i)).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('adapts authority, dual-portal conflicts, and stale source alerts by state', () => {
    renderNavigator();
    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);

    fireEvent.change(stateSelect, { target: { value: 'delhi' } });
    expect(screen.getByText(/Dual\/transition portal notice/i)).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /DORIS Delhi — Legacy Search & Portal Transition Notice/i })
    ).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'west_bengal' } });
    expect(screen.getByText(/\[STALE\] Last verified/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across all 6 tabs (ArrowRight, ArrowLeft, End, Home)', () => {
    renderNavigator();
    const tab1 = screen.getByRole('tab', { name: /1\. Authority & Appointment/i });
    tab1.focus();

    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    expect(
      screen.getByRole('heading', { name: /Stamp Duty & Registration Fee Reference Estimator/i })
    ).toBeTruthy();

    const tab2 = screen.getByRole('tab', { name: /2\. Stamp Duty Reference/i });
    fireEvent.keyDown(tab2, { key: 'End' });
    expect(
      screen.getByRole('heading', { name: /Official Sources, Jurisdictions & Freshness Audit/i })
    ).toBeTruthy();

    const tab6 = screen.getByRole('tab', { name: /6\. Official Sources/i });
    fireEvent.keyDown(tab6, { key: 'Home' });
    expect(
      screen.getByRole('heading', { name: /State-Aware Authority & Appointment Preparation/i })
    ).toBeTruthy();

    fireEvent.keyDown(tab1, { key: 'ArrowLeft' });
    expect(
      screen.getByRole('heading', { name: /Official Sources, Jurisdictions & Freshness Audit/i })
    ).toBeTruthy();
  });

  it('shows estimate disclaimers, Section 47A alert, validation errors, and unconfigured rate fallback', () => {
    renderNavigator({ initialTab: 'calculator' });
    expect(screen.getByText(/ILLUSTRATIVE ESTIMATE ONLY — NOT AN OFFICIAL ASSESSMENT/i)).toBeTruthy();

    // Section 47A undervaluation check
    fireEvent.change(screen.getByLabelText(/Declared Consideration \/ Price/i), {
      target: { value: '4000000' },
    });
    fireEvent.change(screen.getByLabelText(/Official Circle \/ Ready Reckoner/i), {
      target: { value: '5500000' },
    });
    expect(screen.getByText(/Section 47A \/ Circle-Rate Alert/i)).toBeTruthy();

    // Invalid consideration triggers validation error
    fireEvent.change(screen.getByLabelText(/Declared Consideration \/ Price/i), {
      target: { value: '0' },
    });
    expect(screen.getByRole('alert')).toBeTruthy();

    // Valid consideration + unconfigured state shows explicit verify-portal state
    fireEvent.change(screen.getByLabelText(/Declared Consideration \/ Price/i), {
      target: { value: '3000000' },
    });
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'other_state_ut' },
    });
    expect(screen.getByText(/\[VERIFY-PORTAL\] No Guessed Rate/i)).toBeTruthy();
  });

  it('filters document defects and resets cleanly from empty filter state', () => {
    renderNavigator({ initialTab: 'defects' });
    const searchInput = screen.getByLabelText(/Search defect, section, or document/i);
    fireEvent.change(searchInput, { target: { value: 'zzzz-no-defect-match' } });
    expect(screen.getByText(/No matching document objections/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(
      screen.getByText(/Declared Consideration Below Circle \/ Guideline \/ Ready Reckoner Value/i)
    ).toBeTruthy();
  });

  it('validates local prep notes, auto-redacts sensitive references, and handles empty state after removal', () => {
    renderNavigator({ initialTab: 'prep' });
    expect(screen.getByText(/No local preparation notes yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save Local Preparation Note/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Short label/i), {
      target: { value: 'Sample Flat Registration Prep' },
    });
    fireEvent.change(screen.getByLabelText(/District \/ SRO jurisdiction hint/i), {
      target: { value: 'Sample Suburban SRO' },
    });
    fireEvent.change(screen.getByLabelText(/Notes \(auto-redacted/i), {
      target: { value: 'Verify e-Stamp IN-MH12345678901234U and call 9876543210' },
    });
    fireEvent.click(screen.getByLabelText(/I confirm this note excludes real Aadhaar/i));
    fireEvent.click(screen.getByRole('button', { name: /Save Local Preparation Note/i }));

    expect(screen.getByText(/Privacy shield automatically redacted/i)).toBeTruthy();
    expect(screen.queryByText(/IN-MH12345678901234U/)).toBeNull();
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.getByText(/\[REDACTED_ESTAMP_ID\]/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Remove$/i }));
    expect(screen.getByText(/No local preparation notes yet/i)).toBeTruthy();
  });

  it('renders stale/unavailable sources, empty filter state, loading/error retry, and sample presets', () => {
    const loadingView = renderNavigator({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading registration rules and portals/i)).toBeTruthy();
    loadingView.unmount();

    const errorView = renderNavigator({ initialViewState: 'error' });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(
      screen.getByRole('heading', { name: /State-Aware Authority & Appointment Preparation/i })
    ).toBeTruthy();
    errorView.unmount();

    renderNavigator({ initialTab: 'sources' });
    expect(screen.getByText(/\[UNAVAIL\] No HTTPS link available/i)).toBeTruthy();
    expect(
      screen.getByRole('heading', {
        name: /Directorate of Registration & Stamp Revenue, West Bengal/i,
      })
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search authority, state, or portal/i), {
      target: { value: 'no-portal-matches-xyz' },
    });
    expect(screen.getByText(/No matching official source records/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(
      screen.getByRole('heading', { name: /The Registration Act, 1908/i })
    ).toBeTruthy();

    // Load synthetic sample preset
    fireEvent.click(
      screen.getByRole('button', {
        name: /Sample A — Urban Apartment Sale, Sole Female Buyer/i,
      })
    );
    expect(screen.getByText(/Loaded synthetic non-PII preset/i)).toBeTruthy();
  });
});
