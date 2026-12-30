// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PdsPortabilityDisputeAssistant6914 from './PdsPortabilityDisputeAssistant6914.jsx';
import { clearAssistantState } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <PdsPortabilityDisputeAssistant6914 {...props} />
    </MemoryRouter>
  );
}

describe('PdsPortabilityDisputeAssistant6914 UI (#6914)', () => {
  beforeEach(() => {
    clearAssistantState();
  });

  afterEach(() => {
    cleanup();
    clearAssistantState();
  });

  it('shows scope/privacy disclaimers and point-of-use authority/URL/date/geography/version metadata', () => {
    renderWorkspace();
    expect(screen.getByText(/Independent information and navigation aid only/i)).toBeTruthy();
    expect(screen.getByText(/does not deliver or approve ration services/i)).toBeTruthy();
    expect(screen.getByText(/Do not enter Aadhaar/i)).toBeTruthy();

    expect(screen.getAllByText(/Authority:/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(/Official source URL:/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(/Geography:/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(/Rule version:/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(/\[OUTDATED\]/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports keyboard tab navigation (ArrowRight, ArrowLeft, End, Home)', () => {
    renderWorkspace();
    const firstTab = screen.getByRole('tab', { name: /1\. Routing/i });
    firstTab.focus();

    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const docsTab = screen.getByRole('tab', { name: /2\. Documents/i });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(docsTab, { key: 'End' });
    const glossaryTab = screen.getByRole('tab', { name: /7\. Glossary/i });
    expect(glossaryTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('validates bad ISO dates and updates jurisdiction warnings dynamically', () => {
    renderWorkspace();
    const incidentInput = screen.getByLabelText(/Incident date/i);
    fireEvent.change(incidentInput, { target: { value: '2026-02-30' } });
    expect(screen.getByText(/real calendar date/i)).toBeTruthy();

    const homeSelect = screen.getByLabelText(/Home State \/ UT/i);
    fireEvent.change(homeSelect, { target: { value: 'other_state_ut' } });
    expect(screen.getByText(/generic fallback profile/i)).toBeTruthy();
  });

  it('renders loading, error with retry recovery, offline banner, and empty states', () => {
    const { unmount } = renderWorkspace({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading PDS reference catalog/i)).toBeTruthy();
    unmount();

    const { unmount: unmountErr } = renderWorkspace({ initialViewState: 'error' });
    expect(screen.getByText(/Unable to display reference workspace/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Four-Tier Jurisdiction Routing/i)).toBeTruthy();
    unmountErr();

    renderWorkspace({ initialTab: 'sources' });
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();

    const search = screen.getByLabelText(/Search authority, state, or note/i);
    fireEvent.change(search, { target: { value: 'no-such-source-zzz' } });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getAllByText(/National Food Security Portal/i).length).toBeGreaterThanOrEqual(1);
  });

  it('guards entitlement checks, redacts drafts behind review checkbox, and validates correction URLs', () => {
    renderWorkspace({ initialTab: 'docs' });
    fireEvent.change(screen.getByLabelText(/Ration card category/i), {
      target: { value: 'state_non_nfsa' },
    });
    expect(screen.getByText(/Baseline not calculated for this card category/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /3\. Process & Log/i }));
    expect(screen.getByText(/No follow-up notes yet/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Short non-sensitive note/i), {
      target: { value: 'Called helpline with OTP: 554433 and phone 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add local note/i }));
    expect(screen.getByText(/\[REDACTED_OTP\]/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Escalation & Draft/i }));
    const copyBtn = screen.getByRole('button', { name: /Copy redacted draft/i });
    expect(copyBtn.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText(/Describe the issue/i), {
      target: { value: 'Refused ONORC grain; email person@example.com' },
    });
    const draftPreview = screen.getByLabelText(/Redacted complaint draft preview/i).textContent;
    expect(draftPreview).not.toContain('person@example.com');
    fireEvent.click(screen.getByLabelText(/I reviewed this redacted preview/i));
    expect(copyBtn.disabled).toBe(false);

    fireEvent.click(screen.getByRole('tab', { name: /6\. Report Gap/i }));
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'http://insecure.example.gov.in' },
    });
    fireEvent.change(screen.getByLabelText(/Description/i), {
      target: { value: 'Updated portal link observed with Aadhaar 1234 5678 9012 listed.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate sanitized correction preview/i }));
    expect(screen.getByText(/Non-HTTPS or invalid URL was rejected/i)).toBeTruthy();
    const corrPreview = screen.getByLabelText(/Sanitized correction report preview/i).textContent;
    expect(corrPreview).not.toContain('1234 5678 9012');
    expect(corrPreview).toContain('[REDACTED_AADHAAR]');
  });

  it('keeps local storage opt-in and clears data when reset is clicked', () => {
    renderWorkspace();
    const consent = screen.getByLabelText(/Opt in to save redacted progress/i);
    expect(consent.checked).toBe(false);
    fireEvent.click(consent);
    expect(consent.checked).toBe(true);
    expect(screen.getByText(/Opt-in local save active/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear saved data & reset/i }));
    expect(consent.checked).toBe(false);
    expect(screen.getByText(/All local browser data cleared/i)).toBeTruthy();
  });
});
