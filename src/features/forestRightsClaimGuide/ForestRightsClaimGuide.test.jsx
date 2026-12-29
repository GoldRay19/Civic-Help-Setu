// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ForestRightsClaimGuide from './ForestRightsClaimGuide.jsx';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <ForestRightsClaimGuide {...props} />
    </MemoryRouter>
  );
}

describe('ForestRightsClaimGuide interactive UI (#7319)', () => {
  it('supports keyboard tab navigation across ARIA tabs', () => {
    renderGuide();
    const overviewTab = screen.getByRole('tab', { name: /Overview & Route/i });
    const recordsTab = screen.getByRole('tab', { name: /Gram Sabha & Evidence/i });
    const draftsTab = screen.getByRole('tab', { name: /Drafts & Corrections/i });

    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    expect(recordsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(recordsTab, { key: 'End' });
    expect(draftsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(draftsTab, { key: 'Home' });
    expect(overviewTab.getAttribute('aria-selected')).toBe('true');
  });

  it('switches jurisdiction route and surfaces conflicting/unavailable warnings', () => {
    renderGuide();
    const stateSelect = screen.getByLabelText(/State \/ Jurisdiction/i);

    fireEvent.change(stateSelect, { target: { value: 'maharashtra' } });
    expect(screen.getByText(/Jurisdiction data-quality alert \(Maharashtra\)/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'other_ut' } });
    expect(screen.getByText(/State-specific source data is unavailable/i)).toBeTruthy();
  });

  it('branches checklists, toggles items, persists locally, and clears local notes', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/Claim Type \/ Form/i), {
      target: { value: 'habitat' },
    });
    fireEvent.click(screen.getByRole('tab', { name: /Gram Sabha & Evidence/i }));

    expect(screen.getByText(/Traditional Institutional \/ Elder Consultation Minutes/i)).toBeTruthy();

    const firstCheckbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(firstCheckbox);
    expect(firstCheckbox.checked).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Clear local notes/i }));
    expect(screen.getAllByRole('checkbox')[0].checked).toBe(false);
    expect(screen.getByText(/All locally saved selections, checklist ticks, and notes were cleared/i)).toBeTruthy();
  });

  it('validates rejection appeal date and flags invalid correction drafts & PII', () => {
    renderGuide();

    // Appeals tab flow
    fireEvent.click(screen.getByRole('tab', { name: /Rejection & Appeals/i }));
    fireEvent.click(screen.getByRole('button', { name: /Switch stage to Rejected at SDLC/i }));
    const dateInput = screen.getByLabelText(/Date written rejection order was received/i);
    fireEvent.change(dateInput, { target: { value: '2026-12-01' } });
    expect(screen.getByText(/2027-01-30/)).toBeTruthy();

    // Drafts & Corrections validation + PII warning
    fireEvent.click(screen.getByRole('tab', { name: /Drafts & Corrections/i }));
    const notes = screen.getByLabelText(/Private checklist notes/i);
    fireEvent.change(notes, { target: { value: 'My Aadhaar 1234 5678 9012 phone 9876543210' } });
    expect(screen.getByText(/Sensitive detail detected and auto-redacted/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Optional replacement official URL/i), {
      target: { value: 'https://fake-example.com/fra' },
    });
    fireEvent.change(screen.getByLabelText(/Describe what needs updating/i), {
      target: { value: 'short' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Offline Correction Draft/i }));
    expect(screen.getByText(/Only HTTPS URLs on official allowlisted/i)).toBeTruthy();
    expect(screen.getByText(/Describe what looks outdated, broken, or conflicting/i)).toBeTruthy();

    // Fix correction form -> success state
    fireEvent.change(screen.getByLabelText(/Optional replacement official URL/i), {
      target: { value: 'https://forestrights.tribal.gov.in' },
    });
    fireEvent.change(screen.getByLabelText(/Describe what needs updating/i), {
      target: { value: 'The official MoTA circular link has been moved to the new portal index.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Offline Correction Draft/i }));
    expect(screen.getByText(/Ready-to-Review Correction Draft \(Not Uploaded\)/i)).toBeTruthy();
  });

  it('displays explicit loading, empty, and error states with retry recovery', () => {
    renderGuide();
    const statePreview = screen.getByLabelText(/Preview UI state/i);

    fireEvent.change(statePreview, { target: { value: 'loading' } });
    expect(screen.getByText(/Loading offline Forest Rights guide/i)).toBeTruthy();

    fireEvent.change(statePreview, { target: { value: 'empty' } });
    expect(screen.getByText(/No matching source or checklist items/i)).toBeTruthy();

    fireEvent.change(statePreview, { target: { value: 'error' } });
    expect(screen.getByText(/Could not display this view right now/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry loading guide/i }));
    expect(screen.getByRole('tab', { name: /Overview & Route/i })).toBeTruthy();
  });

  it('renders offline notice when browser goes offline and draft banner for Hindi', () => {
    renderGuide();
    fireEvent(window, new Event('offline'));
    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Guide language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/Translation review status:/i)).toBeTruthy();
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
  });
});
