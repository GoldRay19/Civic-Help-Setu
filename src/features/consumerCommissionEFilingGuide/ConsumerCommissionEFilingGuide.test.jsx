// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ConsumerCommissionEFilingGuide from './ConsumerCommissionEFilingGuide.jsx';
import { STORAGE_KEY, withdrawConsentAndClearStorage } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <ConsumerCommissionEFilingGuide {...props} />
    </MemoryRouter>,
  );
}

describe('ConsumerCommissionEFilingGuide UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    withdrawConsentAndClearStorage();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, independence disclaimer, and routes by jurisdiction & consideration paid', () => {
    renderGuide();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/NOT a government portal/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'UP' },
    });
    const routePanel = screen.getByRole('tabpanel', { name: /1\. Jurisdiction & Fees/i });
    expect(within(routePanel).getAllByText(/\[CONFLICT\]/).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(within(routePanel).getByLabelText(/Amount paid as consideration/i), {
      target: { value: '450000' },
    });
    fireEvent.change(within(routePanel).getByLabelText(/Compensation \/ damages claimed/i), {
      target: { value: '6000000' },
    });
    fireEvent.click(within(routePanel).getByRole('button', { name: /Check jurisdiction & fee/i }));

    expect(within(routePanel).getByText(/District Consumer Disputes Redressal Commission/i)).toBeTruthy();
    expect(within(routePanel).getAllByText(/Nil \(₹0\)/).length).toBeGreaterThanOrEqual(1);
    expect(within(routePanel).getByText(/does NOT determine pecuniary jurisdiction/i)).toBeTruthy();
  });

  it('shows validation errors for invalid amount and supports switching to unfair contract tier', () => {
    renderGuide();
    const routePanel = screen.getByRole('tabpanel', { name: /1\. Jurisdiction & Fees/i });
    fireEvent.change(within(routePanel).getByLabelText(/Amount paid as consideration/i), {
      target: { value: 'not-a-number' },
    });
    fireEvent.click(within(routePanel).getByRole('button', { name: /Check jurisdiction & fee/i }));
    expect(within(routePanel).getAllByRole('alert')[0].textContent).toContain('valid non-negative rupee amount');

    fireEvent.change(within(routePanel).getByLabelText(/Dispute category/i), {
      target: { value: 'unfair_contract' },
    });
    fireEvent.change(within(routePanel).getByLabelText(/Amount paid as consideration/i), {
      target: { value: '500000' },
    });
    fireEvent.click(within(routePanel).getByRole('button', { name: /Check jurisdiction & fee/i }));
    expect(within(routePanel).getByText(/State Consumer Disputes Redressal Commission/i)).toBeTruthy();
  });

  it('supports keyboard ArrowRight/ArrowLeft navigation across accessible tabs', () => {
    renderGuide();
    const firstTab = screen.getByRole('tab', { name: /1\. Jurisdiction & Fees/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const secondTab = screen.getByRole('tab', { name: /2\. Evidence Checklist/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(secondTab, { key: 'ArrowLeft' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('validates and evaluates statutory notice & appeal timelines', () => {
    renderGuide({ initialTab: 'timelines', referenceDate: '2026-12-29' });
    const panel = screen.getByRole('tabpanel', { name: /4\. Notices & Deadlines/i });
    fireEvent.click(within(panel).getByRole('button', { name: /Estimate milestones/i }));
    expect(within(panel).getAllByRole('alert')[0].textContent).toContain('Enter at least one date');

    fireEvent.change(within(panel).getByLabelText(/Cause-of-action date/i), {
      target: { value: '2025-06-01' },
    });
    fireEvent.change(within(panel).getByLabelText(/Complaint admission date/i), {
      target: { value: '2026-10-01' },
    });
    fireEvent.change(within(panel).getByLabelText(/Notice receipt date/i), {
      target: { value: '2026-10-15' },
    });
    fireEvent.click(within(panel).getByRole('button', { name: /Estimate milestones/i }));
    expect(within(panel).getByText(/2027-06-01/)).toBeTruthy();
    expect(within(panel).getByText(/2026-10-22/)).toBeTruthy();
    expect(within(panel).getByText(/2026-11-29/)).toBeTruthy();
  });

  it('handles loading, error retry, empty source filter, and offline banner states', () => {
    const { unmount } = renderGuide({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading consumer-commission guide/i)).toBeTruthy();
    unmount();

    const errView = renderGuide({ simulateLoadError: true });
    expect(screen.getByText(/Could not load guide view/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tab', { name: /1\. Jurisdiction & Fees/i })).toBeTruthy();
    errView.unmount();

    const emptyView = renderGuide({ initialTab: 'sources', simulateOffline: true });
    expect(screen.getByText(/\[OFFLINE\]/)).toBeTruthy();
    const sourcesPanel = screen.getByRole('tabpanel', { name: /6\. Official Sources/i });
    fireEvent.change(within(sourcesPanel).getByLabelText(/Search sources/i), {
      target: { value: 'zzz-no-match' },
    });
    expect(within(sourcesPanel).getByText(/No matching sources found/i)).toBeTruthy();
    fireEvent.click(within(sourcesPanel).getByRole('button', { name: /Clear filters/i }));
    expect(within(sourcesPanel).getAllByText(/e-Jagriti Unified/i).length).toBeGreaterThanOrEqual(1);
    emptyView.unmount();
  });

  it('supports Hindi toggle, consent-gated save/withdraw, and correction draft generation', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/^Language$/i), { target: { value: 'hi' } });
    expect(screen.getByText(/उपभोक्ता आयोग ई-फाइलिंग एवं केस प्रगति मार्गदर्शिका/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/^भाषा$/i), { target: { value: 'en' } });
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByLabelText(/Allow saving my redacted draft choices/i));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Withdraw consent & clear saved data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /7\. Report Correction/i }));
    fireEvent.change(screen.getByLabelText(/Affected State \/ UT \/ Commission/i), {
      target: { value: 'Maharashtra SCDRC' },
    });
    fireEvent.change(screen.getByLabelText(/Summary of correction/i), {
      target: { value: 'Updated official e-Jagriti filing circular reference for Pune bench.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate local correction draft/i }));
    expect(screen.getByText(/Local draft ready \(not sent\)/i)).toBeTruthy();
  });
});
