// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FireSafetyVerificationComplaintGuide from './FireSafetyVerificationComplaintGuide.jsx';
import { STORAGE_KEY, purgeLocalDraft } from './storage.js';

function renderGuide() {
  return render(
    <MemoryRouter>
      <FireSafetyVerificationComplaintGuide />
    </MemoryRouter>,
  );
}

describe('FireSafetyVerificationComplaintGuide UI & Accessibility', () => {
  beforeEach(() => {
    window.localStorage.clear();
    purgeLocalDraft();
  });

  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it('renders scope boundary, emergency numbers, and point-of-use provenance', () => {
    renderGuide();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Fire Safety Certificate Verification and Building Inspection Complaint Guide/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/NOT a government service/i)).toBeTruthy();
    expect(screen.getAllByText(/101/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/112/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Source Provenance & Freshness/i)).toBeTruthy();
    expect(screen.getByText(/Rule version/i)).toBeTruthy();
    expect(screen.getAllByText(/Last verified/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard tab navigation across ARIA tabs', () => {
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: 'Authority & Route' });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Document Prep' }).getAttribute('aria-selected')).toBe('true');

    const docTab = screen.getByRole('tab', { name: 'Document Prep' });
    fireEvent.keyDown(docTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Glossary' }).getAttribute('aria-selected')).toBe('true');

    const glossaryTab = screen.getByRole('tab', { name: 'Glossary' });
    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('updates routing and uncertainty advisories on decision-point changes', () => {
    renderGuide();
    const jurisdictionSelect = screen.getByLabelText(/State, UT, or special jurisdiction/i);
    fireEvent.change(jurisdictionSelect, { target: { value: 'cantonment_area' } });
    expect(screen.getByText(/Primary tier:/i).parentElement.textContent).toContain('Cantonment Board');

    const stateSelect = screen.getByLabelText(/What does the official portal currently show/i);
    fireEvent.change(stateSelect, { target: { value: 'not_found_online' } });
    expect(screen.getByText(/\[NOT FOUND\]/)).toBeTruthy();
  });

  it('supports loading, empty, error, and offline states', () => {
    renderGuide();
    const statePreview = screen.getByLabelText(/Preview state/i);

    fireEvent.change(statePreview, { target: { value: 'loading' } });
    expect(screen.getByText(/Loading fire safety guide/i)).toBeTruthy();

    fireEvent.change(statePreview, { target: { value: 'empty' } });
    expect(screen.getByText(/No jurisdiction data loaded/i)).toBeTruthy();

    fireEvent.change(statePreview, { target: { value: 'error' } });
    expect(screen.getByText(/Unable to load reference dataset/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Return to guide/i }));
    expect(screen.getByRole('tab', { name: 'Authority & Route' })).toBeTruthy();

    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(screen.getByText(/\[OFFLINE\]/)).toBeTruthy();

    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    expect(screen.queryByText(/\[OFFLINE\]/)).toBeNull();
  });

  it('gates localStorage writes behind explicit opt-in consent and purges on withdrawal', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: 'Document Prep' }));
    const notesBox = screen.getByRole('textbox', { name: /Draft factual questions/i });
    fireEvent.change(notesBox, { target: { value: 'Exit blocked. Contact 9876543210.' } });

    expect(screen.getByText(/\[PRIVACY CHECK\]/)).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    const consentCheckbox = screen.getByRole('checkbox', {
      name: /Allow local browser storage/i,
    });
    fireEvent.click(consentCheckbox);
    const rawSaved = window.localStorage.getItem(STORAGE_KEY);
    expect(rawSaved).toBeTruthy();
    expect(rawSaved).not.toContain('9876543210');

    fireEvent.click(screen.getByRole('button', { name: /Withdraw Consent & Purge Local Data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('validates correction reports and outputs local unsent JSON draft', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: 'Report Correction' }));
    fireEvent.click(screen.getByRole('button', { name: /Generate Local Redacted Draft/i }));
    expect(screen.getByText(/at least 3 characters/i)).toBeTruthy();
    expect(screen.getByText(/at least 15 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Affected state \/ district \/ local body/i), {
      target: { value: 'Pune, Maharashtra' },
    });
    fireEvent.change(screen.getByLabelText(/Factual summary of correction/i), {
      target: { value: 'Updated municipal fire portal link for Form B verification.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Local Redacted Draft/i }));
    expect(screen.getByText(/Local Unsent Correction Draft/i)).toBeTruthy();
    expect(screen.getByText(/LOCAL_UNSENT_DRAFT/)).toBeTruthy();
  });

  it('switches language between English and Hindi', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'फायर सेफ्टी सर्टिफिकेट सत्यापन',
    );
  });
});
