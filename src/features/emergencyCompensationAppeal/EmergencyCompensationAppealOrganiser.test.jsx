// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyCompensationAppealOrganiser from './EmergencyCompensationAppealOrganiser.jsx';
import { STORAGE_KEY, clearDraft } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyCompensationAppealOrganiser {...props} />
    </MemoryRouter>,
  );
}

describe('EmergencyCompensationAppealOrganiser UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearDraft();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
    clearDraft();
    vi.restoreAllMocks();
  });

  it('renders scope header, non-adjudication banner, All-India fallback, and keeps storage empty by default', () => {
    renderWorkspace();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Emergency compensation appeal/i,
    );
    expect(screen.getByText(/NOT a government portal, legal determination/i)).toBeTruthy();
    expect(screen.getByText(/All-India baseline fallback active/i)).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('shows conflicting, stale, unavailable, and incomplete states for respective states', () => {
    renderWorkspace();
    const stateSelect = screen.getByLabelText(/State \/ UT/i);

    fireEvent.change(stateSelect, { target: { value: 'uttar_pradesh' } });
    expect(screen.getByText(/Conflicting official guidance flagged/i)).toBeTruthy();
    expect(screen.getAllByText(/rahat\.up\.gov\.in/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/rahat\.up\.nic\.in/i).length).toBeGreaterThanOrEqual(2);

    fireEvent.change(stateSelect, { target: { value: 'delhi' } });
    expect(screen.getByText(/Stale source metadata/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'assam' } });
    expect(screen.getByText(/Unavailable official source reference/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'maharashtra' } });
    expect(screen.getByText(/Incomplete local deadline schedule/i)).toBeTruthy();
  });

  it('supports keyboard ARIA tablist navigation (ArrowRight, ArrowLeft, Home, End)', () => {
    renderWorkspace();
    const tabs = screen.getAllByRole('tab');
    tabs[0].focus();

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[tabs.length - 1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[tabs.length - 1], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
    expect(tabs[tabs.length - 1].getAttribute('aria-selected')).toBe('true');
  });

  it('blocks unmasked sensitive reference IDs, allows masked entries, and shows missing-reference guidance', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /References & Deadlines/i }));
    expect(screen.getByText(/No reference number yet\?/i)).toBeTruthy();

    const refInput = screen.getByLabelText(/Masked reference label/i);
    fireEvent.change(refInput, { target: { value: 'CLAIM-99887766' } });
    fireEvent.click(screen.getByRole('button', { name: /Add tracking entry/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/Unmasked sensitive identifier detected/i);

    fireEvent.change(screen.getByLabelText(/^Date \(YYYY-MM-DD\)/i), {
      target: { value: '2026-12-18' },
    });
    fireEvent.change(screen.getByLabelText(/Office desk/i), {
      target: { value: 'Tehsil Relief Desk' },
    });
    fireEvent.change(refInput, { target: { value: 'FL-****-42' } });
    fireEvent.click(screen.getByRole('button', { name: /Add tracking entry/i }));
    expect(screen.getByText('FL-****-42')).toBeTruthy();
  });

  it('switches to PMFBY and computes published 15-day SLGRC appeal window', () => {
    renderWorkspace({ referenceDate: '2026-12-30' });
    fireEvent.change(screen.getByLabelText(/Relief or insurance scheme/i), {
      target: { value: 'pmfby_insurance' },
    });
    fireEvent.click(screen.getByRole('tab', { name: /References & Deadlines/i }));
    fireEvent.change(screen.getByLabelText(/Decision \/ reply \/ closure date/i), {
      target: { value: '2026-12-20' },
    });
    expect(screen.getByText('2027-01-04')).toBeTruthy();
  });

  it('persists only after explicit opt-in consent and clears cleanly on opt-out', () => {
    renderWorkspace();
    const consentBox = screen.getByLabelText(/Opt in to save my redacted draft/i);
    fireEvent.click(consentBox);
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(consentBox);
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('handles loading, empty, and error states with retry recovery', () => {
    const { unmount } = renderWorkspace({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading appeal reference catalog/i)).toBeTruthy();
    unmount();

    const { unmount: unmountEmpty } = renderWorkspace({ initialLoadState: 'empty' });
    expect(screen.getByText(/No scheme pathways available/i)).toBeTruthy();
    unmountEmpty();

    const onRetryLoad = vi.fn();
    renderWorkspace({
      initialLoadState: 'error',
      initialErrorMessage: 'Network timeout',
      onRetryLoad,
    });
    expect(screen.getByRole('alert').textContent).toMatch(/Unable to load appeal catalog/i);
    fireEvent.click(screen.getByRole('button', { name: /Retry loading catalog/i }));
    expect(onRetryLoad).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('supports source search empty state, reset, low-bandwidth toggle, Hindi toggle, and export preview', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('button', { name: /Low-bandwidth mode/i }));
    expect(document.querySelector('[data-low-bandwidth="true"]')).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी में देखें/i }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(/आपातकालीन मुआवज़ा अपील/);

    fireEvent.click(screen.getByRole('tab', { name: /आधिकारिक स्रोत/ }));
    const searchInput = screen.getByLabelText(/Search authority, state, or portal/i);
    fireEvent.change(searchInput, { target: { value: 'zzzz-no-such-portal' } });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /फ़िल्टर रीसेट करें/ }));
    expect(screen.getByText(/Disaster Management Division, MHA/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /सारांश और डाउनलोड/ }));
    fireEvent.click(screen.getByRole('button', { name: '.csv' }));
    expect(screen.getByLabelText(/Downloadable summary preview/i).textContent).toContain('"Section"');

    fireEvent.click(screen.getByRole('button', { name: '.json' }));
    expect(screen.getByLabelText(/Downloadable summary preview/i).textContent).toContain(
      '"isLegalDetermination": false',
    );
  });

  it('prepares user-controlled client-side downloads without network uploads', () => {
    const createObjectURL = vi.fn(() => 'blob:mock-summary');
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true });
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Summary & Download/i }));
    fireEvent.click(screen.getByRole('button', { name: /Download \.txt/i }));

    expect(createObjectURL).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Prepared emergency-relief-appeal-summary\.txt/i)).toBeTruthy();
  });
});
