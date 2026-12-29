// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AirPollutionIndustrialEmissionGuide from './AirPollutionIndustrialEmissionGuide.jsx';
import { clearGuideState } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <AirPollutionIndustrialEmissionGuide {...props} />
    </MemoryRouter>
  );
}

describe('AirPollutionIndustrialEmissionGuide UI', () => {
  beforeEach(() => {
    clearGuideState();
  });

  afterEach(() => {
    cleanup();
    clearGuideState();
  });

  it('renders independent-platform safeguard banner and state routing controls', () => {
    renderGuide();
    expect(
      screen.getByText(/Independent Informational Guide — Not a Government Portal/i)
    ).toBeTruthy();
    expect(screen.getByLabelText(/State \/ Union Territory/i)).toBeTruthy();
    expect(
      screen.getByText(/Maharashtra Pollution Control Board \(MPCB\) — Regional Office/i)
    ).toBeTruthy();
  });

  it('supports Delhi CAQM override and emergency 112 alert for chemical gas release', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'delhi' },
    });
    expect(screen.getByText(/CAQM jurisdiction always applies in NCT Delhi/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Emission \/ issue type/i), {
      target: { value: 'chemical_gas_release' },
    });
    expect(screen.getByText(/Emergency Safety First — Dial 112/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across tabs (ArrowRight, End, Home)', () => {
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: /1\. Find Regulator/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Public Monitoring Data Interpreter/i })).toBeTruthy();

    const secondTab = screen.getByRole('tab', { name: /2\. Monitoring & Limits/i });
    fireEvent.keyDown(secondTab, { key: 'End' });
    expect(screen.getByRole('heading', { name: /Plain-Language Air Pollution Regulatory Glossary/i })).toBeTruthy();

    const lastTab = screen.getByRole('tab', { name: /8\. Glossary/i });
    fireEvent.keyDown(lastTab, { key: 'Home' });
    expect(screen.getByRole('heading', { name: /State-Aware Regulator Jurisdiction Finder/i })).toBeTruthy();
  });

  it('distinguishes citizen observation from verified violation in monitoring tab', () => {
    renderGuide({ initialTab: 'monitoring' });
    expect(screen.getByText(/Citizen Observation Only \(Not a Verified Violation\)/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Observation \/ monitoring source/i), {
      target: { value: 'official_inspection_report' },
    });
    fireEvent.click(
      screen.getByLabelText(/Signed SPCB\/CPCB\/CAQM lab report or final direction order verified/i)
    );
    expect(
      screen.getByText(/Regulator-Documented Finding \/ Violation/i)
    ).toBeTruthy();
  });

  it('shows validation errors, saves redacted local follow-up entry, and shows empty state after removal', () => {
    renderGuide({ initialTab: 'followup' });
    expect(screen.getByText(/No local follow-up notes yet/i)).toBeTruthy();

    // Invalid submit
    fireEvent.click(screen.getByRole('button', { name: /Save Local Follow-Up Note/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    // Valid submit with sensitive text that should be redacted
    fireEvent.change(screen.getByLabelText(/Short label/i), {
      target: { value: 'Night smoke check' },
    });
    fireEvent.change(screen.getByLabelText(/General area/i), {
      target: { value: 'Sector B gate' },
    });
    fireEvent.change(screen.getByLabelText(/Notes \(redacted before saving\)/i), {
      target: { value: 'Saw smoke call 9876543210' },
    });
    fireEvent.click(
      screen.getByLabelText(/I confirm this observation was made safely from a public place/i)
    );
    fireEvent.click(screen.getByRole('button', { name: /Save Local Follow-Up Note/i }));

    expect(screen.getByText(/Saved locally on this device/i)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.getByText(/\[REDACTED_PHONE\]/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /^Remove$/i }));
    expect(screen.getByText(/No local follow-up notes yet/i)).toBeTruthy();
  });

  it('filters sources and resets cleanly from empty filter state', () => {
    renderGuide({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/Search authority, state, or rule/i), {
      target: { value: 'zzzz-no-match-xyz' },
    });
    expect(screen.getByText(/No matching source records/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Central Pollution Control Board \(CPCB\)/i)).toBeTruthy();
  });

  it('supports loading state, error state with retry, and Hindi language switch', () => {
    const loadingView = renderGuide({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading guide data/i)).toBeTruthy();
    loadingView.unmount();

    renderGuide({ initialViewState: 'error' });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('heading', { name: /State-Aware Regulator Jurisdiction Finder/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/स्वतंत्र सूचनात्मक मार्गदर्शिका/i)).toBeTruthy();
  });
});
