// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyCropLossReliefWorkflow from './EmergencyCropLossReliefWorkflow.jsx';
import { STORAGE_KEY } from './schema.js';

const REF_DATE = '2026-12-30';

function renderWorkflow(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyCropLossReliefWorkflow referenceDate={REF_DATE} {...props} />
    </MemoryRouter>,
  );
}

describe('EmergencyCropLossReliefWorkflow UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders safety warning, non-promise notice, and single h1', () => {
    const { container } = renderWorkflow();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(/Do NOT enter flooded fields/i)).toBeTruthy();
    expect(
      screen.getAllByText(/No eligibility or compensation outcome is guaranteed/i).length,
    ).toBeGreaterThan(0);
    expect(container.querySelector('input[type="file"]')).toBeNull();
  });

  it('updates state variation profile when switching to Bihar, MP, and OTHER', () => {
    renderWorkflow();
    const stateSelect = screen.getByLabelText(/State \/ UT/i);

    fireEvent.change(stateSelect, { target: { value: 'BR' } });
    expect(screen.getByText(/State-Specific Profile: Bihar/i)).toBeTruthy();
    expect(
      screen.getAllByText(/Bihar Rajya Fasal Sahayata Yojana \(BSRSY\)/i).length,
    ).toBeGreaterThan(0);

    fireEvent.change(stateSelect, { target: { value: 'MP' } });
    expect(screen.getByText(/No verified HTTPS link available/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'OTHER' } });
    expect(screen.getByText(/NOT indexed for this State\/UT yet/i)).toBeTruthy();
  });

  it('calculates 72-hour and 14-day reference windows for post-harvest loss', () => {
    renderWorkflow();
    fireEvent.change(screen.getByLabelText(/Disaster \/ Peril Type/i), {
      target: { value: 'post_harvest_loss' },
    });
    fireEvent.change(screen.getByLabelText(/Damage \/ Peril Date/i), {
      target: { value: '2026-12-29' },
    });
    fireEvent.change(screen.getByLabelText(/Harvest Date/i), {
      target: { value: '2026-12-10' },
    });

    expect(screen.getByText(/exceeds the typical 14-day cut-and-spread reference cap/i)).toBeTruthy();
    expect(screen.getByText(/2027-01-01/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation across all 6 workflow tabs', () => {
    renderWorkflow();
    const firstTab = screen.getByRole('tab', { name: /Guide & Deadlines/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const schemesTab = screen.getByRole('tab', { name: /Insurance vs Relief vs Other/i });
    expect(schemesTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByTestId('scheme-card-crop_insurance')).toBeTruthy();
    expect(screen.getByTestId('scheme-card-government_relief')).toBeTruthy();
    expect(screen.getByTestId('scheme-card-other_schemes')).toBeTruthy();

    fireEvent.keyDown(schemesTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /Privacy & Export/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Privacy & Export/i }), { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows safe evidence checklist alternatives, appeals ladder, and source filters', () => {
    renderWorkflow({ initialTab: 'evidence' });
    expect(screen.getByText(/Do NOT Make Unsafe Site Visits/i)).toBeTruthy();

    const firstCheck = screen.getAllByRole('checkbox')[0];
    fireEvent.click(firstCheck);
    expect(screen.getByText(/Progress: 1 \//i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Authorities & Appeals/i }));
    expect(screen.getAllByText(/KRPH 14447/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/IRDAI Bima Bharosa/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /State Variations & Sources/i }));
    fireEvent.change(screen.getByLabelText(/Filter by freshness status/i), {
      target: { value: 'unavailable' },
    });
    expect(screen.getByTestId('source-card-mp-relief-unavailable')).toBeTruthy();
  });

  it('redacts sensitive data in correction drafts and gates exports behind review confirmation', () => {
    renderWorkflow({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/What changed\?/i), {
      target: { value: 'Old deadline; call 9876543210 or Aadhaar 1234 5678 9012' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate redacted draft/i }));
    const draftBox = screen.getByTestId('correction-draft-output');
    expect(draftBox.textContent).not.toContain('9876543210');
    expect(draftBox.textContent).not.toContain('1234 5678 9012');

    fireEvent.click(screen.getByRole('tab', { name: /Privacy & Export/i }));
    const jsonBtn = screen.getByRole('button', { name: /Download safe JSON packet/i });
    expect(jsonBtn.disabled).toBe(true);

    fireEvent.click(screen.getByLabelText(/I reviewed the summary above/i));
    expect(jsonBtn.disabled).toBe(false);

    // Opt-in storage save and clear
    const consentBox = screen.getByLabelText(/Opt in to save my non-sensitive selections/i);
    fireEvent.click(consentBox);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('handles Hindi toggle, offline banner, loading state, and error retry cleanly', () => {
    renderWorkflow({ simulateOffline: true });
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/आपातकालीन फसल क्षति आकलन/i)).toBeTruthy();

    cleanup();
    renderWorkflow({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading crop-loss relief workflow/i)).toBeTruthy();

    cleanup();
    renderWorkflow({ simulateLoadError: true });
    expect(screen.getByText(/Unable to initialize workflow/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Try Again|Retry/i }));
    expect(screen.getByText(/Configure Your Situation/i)).toBeTruthy();
  });
});
