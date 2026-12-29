// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CropInsuranceClaimEventAssessmentNavigator from './CropInsuranceClaimEventAssessmentNavigator.jsx';
import { clearNavigatorState } from './storage.js';

describe('CropInsuranceClaimEventAssessmentNavigator', () => {
  beforeEach(() => {
    clearNavigatorState();
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders header, guardrail banner, and reacts to state & event selections', () => {
    render(
      <MemoryRouter>
        <CropInsuranceClaimEventAssessmentNavigator referenceDate="2026-12-29" />
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Crop Insurance Claim Event & Assessment Navigator',
    );
    expect(screen.getByText(/not a government portal or insurer/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ UT jurisdiction/i), {
      target: { value: 'RJ' },
    });
    fireEvent.change(screen.getByLabelText(/Claim event type/i), {
      target: { value: 'weather_trigger_rwbcis' },
    });

    expect(screen.getByText(/Conflicting disclosure:/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable record:/i)).toBeTruthy();
    expect(
      screen.getAllByText(/No individual 72-hour loss intimation required/i).length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard tab navigation, official source filtering, and separate community reports', () => {
    render(
      <MemoryRouter>
        <CropInsuranceClaimEventAssessmentNavigator referenceDate="2026-12-29" />
      </MemoryRouter>,
    );

    const firstTab = screen.getByRole('tab', { name: /Workflow Navigator/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('tab', { name: /Authorities & States/i }).getAttribute('aria-selected'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    expect(screen.getByText(/Community reports are excluded from this table/i)).toBeTruthy();
    expect(screen.getByText(/Needs human review:/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Community Reports/i }));
    expect(screen.getByText(/Strictly separated — Unverified Community Reports/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Unverified observation summary/i), {
      target: {
        value: 'Observed slow acknowledgement update after hailstorm, phone 9876543210.',
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save unverified note locally/i }));
    expect(screen.getByText(/\[REDACTED-PHONE\]/)).toBeTruthy();
    expect(screen.getAllByText(/UNVERIFIED COMMUNITY REPORT/i).length).toBeGreaterThanOrEqual(2);
  });

  it('saves redacted local timeline entries, checks evidence, and clears all data', () => {
    render(
      <MemoryRouter>
        <CropInsuranceClaimEventAssessmentNavigator
          initialTab="tracker"
          referenceDate="2026-12-29"
        />
      </MemoryRouter>,
    );

    const refInput = screen.getByLabelText(/Masked local reference/i);
    fireEvent.change(refInput, { target: { value: 'KH26-PLOT7' } });
    fireEvent.change(screen.getByLabelText(/Notes \(auto-redacted before save\)/i), {
      target: { value: 'Called KRPH; aadhaar 1234 5678 9012 noted by mistake.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add local entry/i }));

    expect(screen.getByText('KH26-PLOT7')).toBeTruthy();
    expect(screen.getAllByText(/\[REDACTED-AADHAAR\]/).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(screen.getByText(/No local timeline entries saved yet/i)).toBeTruthy();
  });

  it('renders loading, offline, error/retry, and Hindi language modes', () => {
    const { rerender } = render(
      <MemoryRouter>
        <CropInsuranceClaimEventAssessmentNavigator initialLoadState="loading" />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Loading claim event navigator/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <CropInsuranceClaimEventAssessmentNavigator simulateLoadError simulateOffline />
      </MemoryRouter>,
    );
    expect(screen.getByText(/You are offline/i)).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Unable to initialize navigator');

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tab', { name: /Workflow Navigator/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'फसल बीमा दावा घटना एवं मूल्यांकन नेविगेटर',
    );
  });
});
