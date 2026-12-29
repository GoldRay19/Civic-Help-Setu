// @vitest-environment jsdom
/**
 * @file PdsPortabilityRationDisputeAssistant.test.jsx
 * @description Integration, accessibility, state, jurisdiction, and privacy
 * tests for Issue #6874.
 */

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PdsPortabilityRationDisputeAssistant from './PdsPortabilityRationDisputeAssistant.jsx';
import { STORAGE_KEY } from './schema.js';
import { clearWorkflowState } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <PdsPortabilityRationDisputeAssistant {...props} />
    </MemoryRouter>,
  );
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearWorkflowState();
});

describe('PdsPortabilityRationDisputeAssistant UI & accessibility', () => {
  it('renders clear non-government disclaimers, point-of-use links, and dual-state ONORC tiers', () => {
    renderWorkspace({
      initialHomeStateCode: 'MH',
      initialDestinationStateCode: 'KA',
      initialScenarioType: 'interstate_onorc_failure',
    });

    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'PDS Portability & Ration Entitlement Dispute Assistant',
    );
    expect(screen.getByText(/Not a government service/i)).toBeTruthy();
    expect(screen.getByText(/not a government portal, legal determination/i)).toBeTruthy();

    expect(screen.getByText(/Home \(Issuing\) State\/UT — Maharashtra/i)).toBeTruthy();
    expect(screen.getByText(/Destination \(Shop\) State\/UT — Karnataka/i)).toBeTruthy();

    // Point-of-use official link + freshness badge
    const officialLinks = screen.getAllByRole('link', { name: /Open official source/i });
    expect(officialLinks.length).toBeGreaterThanOrEqual(4);
    officialLinks.forEach((link) => {
      expect(link.getAttribute('href').startsWith('https://')).toBe(true);
      expect(link.getAttribute('rel')).toContain('noopener');
    });
    expect(screen.getAllByText(/Last verified/i).length).toBeGreaterThanOrEqual(3);
  });

  it('supports keyboard navigation across tabs using ArrowRight, ArrowLeft, Home, and End', () => {
    renderWorkspace();
    const tabWorkflow = screen.getByRole('tab', { name: /1\. Guided Workflow/i });
    const tabSources = screen.getByRole('tab', { name: /2\. Sources & Freshness/i });
    const tabDraft = screen.getByRole('tab', { name: /3\. Private Draft & Data/i });

    tabWorkflow.focus();
    fireEvent.keyDown(tabWorkflow, { key: 'ArrowRight' });
    expect(tabSources.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabSources);

    fireEvent.keyDown(tabSources, { key: 'End' });
    expect(tabDraft.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabDraft);

    fireEvent.keyDown(tabDraft, { key: 'ArrowLeft' });
    expect(tabSources.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabSources, { key: 'Home' });
    expect(tabWorkflow.getAttribute('aria-selected')).toBe('true');
  });

  it('updates jurisdiction tiers dynamically when switching from dual-state to single-state and metro zone', () => {
    renderWorkspace({ initialHomeStateCode: 'MH', initialDestinationStateCode: 'KA' });
    expect(screen.getByText(/Inter-state ONORC \(dual-state\)/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Destination \(FPS shop\) State \/ UT/i), {
      target: { value: 'MH' },
    });
    expect(screen.getByText(/Mode: Single-state/i)).toBeTruthy();
    expect(screen.queryByText(/Destination \(Shop\) State\/UT — Karnataka/i)).toBeNull();

    fireEvent.change(screen.getByLabelText(/Local area type/i), {
      target: { value: 'metro_rationing_zone' },
    });
    expect(screen.getAllByText(/Controller of Rationing/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders loading, offline, and error + retry states accessibly', () => {
    const { unmount } = renderWorkspace({ initialLoadState: 'loading' });
    const statuses = screen.getAllByRole('status');
    const loading = statuses.find((el) => el.getAttribute('aria-busy') === 'true');
    expect(loading).toBeTruthy();
    expect(loading.textContent).toContain('Loading PDS guidance catalog');
    unmount();

    const { unmount: unmountOffline } = renderWorkspace({ simulateOffline: true });
    expect(screen.getByText(/You are offline/i)).toBeTruthy();
    unmountOffline();

    renderWorkspace({ simulateLoadError: true });
    expect(screen.getByRole('alert').textContent).toContain('Could not load PDS guidance workspace');
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Configure your jurisdiction/i)).toBeTruthy();
  });

  it('shows empty state and reset button in Sources tab, plus validates correction report drafts', () => {
    renderWorkspace({ initialTab: 'sources' });
    const searchInput = screen.getByLabelText(/Search sources/i);
    fireEvent.change(searchInput, { target: { value: 'zzz-nonexistent-query-999' } });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getAllByText(/National Food Security Portal/i).length).toBeGreaterThanOrEqual(1);

    // Validation check on short correction note
    fireEvent.change(screen.getByLabelText(/What looks incorrect or outdated/i), {
      target: { value: 'too short' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local correction draft/i }));
    expect(screen.getByRole('alert').textContent).toContain('at least 10 characters');

    // Valid correction draft saved locally and never shown in public cards
    fireEvent.change(screen.getByLabelText(/What looks incorrect or outdated/i), {
      target: { value: 'Portal redirected on phone 9876543210; needs review.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local correction draft/i }));
    expect(screen.getByText(/Saved locally with automatic redaction/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_PHONE\]/)).toBeTruthy();
  });

  it('validates private drafts, redacts sensitive IDs, isolates from public views, gates localStorage behind consent, and clears all', () => {
    renderWorkspace({ initialTab: 'draft' });

    // Submit empty -> validation errors
    fireEvent.click(screen.getByRole('button', { name: /Save private draft/i }));
    const alerts = screen.getAllByRole('alert');
    expect(alerts.some((a) => a.textContent.includes('at least 4 characters'))).toBe(true);
    expect(alerts.some((a) => a.textContent.includes('at least 10 characters'))).toBe(true);

    // Without consent, localStorage must remain empty
    fireEvent.change(screen.getByLabelText(/Short note title/i), {
      target: { value: 'Denied at shop' },
    });
    fireEvent.change(screen.getByLabelText(/Official acknowledgement reference/i), {
      target: { value: 'GRV20265544' },
    });
    fireEvent.change(screen.getByLabelText(/Factual summary/i), {
      target: { value: 'PRIVATE_NOTE_XYZ Aadhaar 1234 5678 9012 OTP 998877 refused.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save private draft/i }));

    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    const savedSection = screen.getByRole('region', { name: /Your private local drafts/i });
    expect(within(savedSection).getByText(/\[REDACTED_AADHAAR\]/)).toBeTruthy();
    expect(within(savedSection).getByText(/\[REDACTED_SECRET\]/)).toBeTruthy();
    expect(within(savedSection).getByText(/\*\*\*\*5544/)).toBeTruthy();

    // Enable consent -> persists redacted draft in localStorage
    fireEvent.click(screen.getByLabelText(/Opt in:/i));
    const stored = window.localStorage.getItem(STORAGE_KEY);
    expect(stored).toBeTruthy();
    expect(stored).not.toContain('1234 5678 9012');
    expect(stored).not.toContain('998877');

    // Switch to Sources tab -> private marker must NEVER appear in public view
    fireEvent.click(screen.getByRole('tab', { name: /2\. Sources & Freshness/i }));
    expect(document.body.textContent).not.toContain('PRIVATE_NOTE_XYZ');

    // Return to Draft tab and delete all local data
    fireEvent.click(screen.getByRole('tab', { name: /3\. Private Draft & Data/i }));
    fireEvent.click(screen.getByRole('button', { name: /Delete all local data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(screen.getByText(/No private drafts saved/i)).toBeTruthy();
  });

  it('supports switching UI copy to Hindi', () => {
    renderWorkspace();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('पीडीएस पोर्टेबिलिटी');
    expect(screen.getByRole('tab', { name: /1\. निर्देशित कार्यप्रवाह/i })).toBeTruthy();
  });
});
