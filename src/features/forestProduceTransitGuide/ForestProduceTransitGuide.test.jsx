// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import ForestProduceTransitGuide from './ForestProduceTransitGuide.jsx';
import { clearGuideState, STORAGE_KEY } from './storage.js';

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <ForestProduceTransitGuide {...props} />
    </MemoryRouter>
  );
}

describe('ForestProduceTransitGuide UI, Accessibility, Privacy & Source Edge Cases (#6452)', () => {
  beforeEach(() => {
    clearGuideState();
  });

  afterEach(() => {
    cleanup();
    clearGuideState();
  });

  it('mounts via LearnRoutes auto-discovery with single H1, safeguards, and zero initial storage write', async () => {
    render(
      <MemoryRouter initialEntries={['/learn/forest-produce-transit-pass-community-rights-guide']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: /Public Forest Produce Transit Pass and Community Collection Rights Guide/i,
    });
    expect(heading).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Does Not Submit Applications or Verify Eligibility/i)).toBeTruthy();
    expect(screen.getByText(/Do Not Assume Uniform Rules/i)).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('supports keyboard tablist navigation (ArrowRight, ArrowLeft, End, Home)', () => {
    renderGuide();
    const tab1 = screen.getByRole('tab', { name: /1\. Process & Authority/i });
    expect(tab1.getAttribute('aria-selected')).toBe('true');
    tab1.focus();

    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    expect(
      screen.getByRole('heading', { name: /2\. Document Checklist & Transit Permit Preparation/i })
    ).toBeTruthy();

    const tab2 = screen.getByRole('tab', { name: /2\. Document Checklist/i });
    fireEvent.keyDown(tab2, { key: 'End' });
    expect(
      screen.getByRole('heading', { name: /5\. Official Government Sources, Jurisdictions & Freshness Audit/i })
    ).toBeTruthy();

    const tab5 = screen.getByRole('tab', { name: /5\. Official Sources & Dates/i });
    fireEvent.keyDown(tab5, { key: 'Home' });
    expect(
      screen.getByRole('heading', { name: /1\. Process, State Variations & Authorized Office Router/i })
    ).toBeTruthy();

    fireEvent.keyDown(tab1, { key: 'ArrowLeft' });
    expect(
      screen.getByRole('heading', { name: /5\. Official Government Sources, Jurisdictions & Freshness Audit/i })
    ).toBeTruthy();
  });

  it('adapts authority, stale/unavailable/conflicting alerts, and generic fallback across states & produce', () => {
    renderGuide();
    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);

    fireEvent.change(stateSelect, { target: { value: 'odisha' } });
    expect(screen.getByText(/1 portal link unavailable\/suppressed/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'kerala' } });
    expect(screen.getByText(/1 source stale \(>180 days\)/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'chhattisgarh' } });
    expect(screen.getByText(/1 conflicting practice notice/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'other_state_ut' } });
    expect(screen.getByText(/Generic State\/UT fallback active/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Forest Produce Category/i), {
      target: { value: 'timber_forest_salvage' },
    });
    expect(
      screen.getAllByText(/Official Forest Transit Permit Required \(Strict\)/i).length
    ).toBeGreaterThan(0);

    // Update comparator state and verify non-uniformity comparison output
    fireEvent.change(screen.getByLabelText(/Compare State \/ UT/i), {
      target: { value: 'maharashtra' },
    });
    expect(screen.getByText(/State rules differ:/i)).toBeTruthy();
  });

  it('toggles document checklists, handles filter empty state, and clears local storage', () => {
    renderGuide({ initialTab: 'checklist' });

    const checkboxes = screen.getAllByRole('checkbox');
    expect(checkboxes.length).toBeGreaterThan(0);
    fireEvent.click(checkboxes[0]);
    expect(checkboxes[0].checked).toBe(true);

    const searchInput = screen.getByLabelText(/Filter checklist documents/i);
    fireEvent.change(searchInput, { target: { value: 'nonexistent-xyz-token' } });
    expect(screen.getByText(/No matching documents/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset document filters/i }));
    expect(screen.getAllByRole('checkbox')[0].checked).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: /Reset & Clear Local Data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('validates prep inputs, masks/redacts sensitive entries, loads samples, and checks correction URLs', () => {
    renderGuide({ initialTab: 'prep' });

    // Empty submit triggers validation alert
    fireEvent.click(screen.getByRole('button', { name: /Save Local Preparation Note/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    // Negative quantity triggers live validation error
    fireEvent.change(screen.getByLabelText(/Estimated Quantity/i), {
      target: { value: '-10' },
    });
    expect(screen.getByText(/Quantity must be a positive number/i)).toBeTruthy();

    // Valid draft with accidental PII/vehicle plate triggers privacy warning and auto-redaction
    fireEvent.change(screen.getByLabelText(/Preparation short label/i), {
      target: { value: 'Sample CFR Bamboo Pre-Check' },
    });
    fireEvent.change(screen.getByLabelText(/Optional Permit \/ Receipt Reference/i), {
      target: { value: 'TP-2026-4419' },
    });
    fireEvent.change(screen.getByLabelText(/Planned Collection \/ Transit Date/i), {
      target: { value: '2026-12-30' },
    });
    fireEvent.change(screen.getByLabelText(/Estimated Quantity/i), {
      target: { value: '20' },
    });
    fireEvent.change(screen.getByLabelText(/Private Preparation Notes/i), {
      target: { value: 'Phone 9876543210 Vehicle MH12AB1234 Compartment C-14' },
    });
    expect(screen.getByText(/Privacy protection active:/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save Local Preparation Note/i }));
    expect(screen.getByText(/Saved locally with automatic privacy redaction/i)).toBeTruthy();
    expect(screen.getByText('[MASKED_REF:***19]')).toBeTruthy();

    // Reject unallowlisted URL in correction draft
    fireEvent.change(screen.getByLabelText(/Optional Replacement Official Government HTTPS URL/i), {
      target: { value: 'https://evil-example.com/fake' },
    });
    fireEvent.change(screen.getByLabelText(/Describe what needs updating/i), {
      target: { value: 'State exemption circular updated for agroforestry.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Offline Correction Draft/i }));
    expect(screen.getByText(/allowlisted official government domain/i)).toBeTruthy();

    // Fix URL -> generates clean draft
    fireEvent.change(screen.getByLabelText(/Optional Replacement Official Government HTTPS URL/i), {
      target: { value: 'https://ntps.nic.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Offline Correction Draft/i }));
    expect(screen.getByLabelText(/Generated offline correction draft/i).textContent).toContain(
      'https://ntps.nic.in/'
    );
  });

  it('surfaces stale, unavailable (link suppressed), conflicting, and missing-date sources in Official Sources tab', () => {
    const { container } = renderGuide({ initialTab: 'sources' });
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(0);

    fireEvent.change(screen.getByLabelText(/Source Scope/i), {
      target: { value: 'all' },
    });

    expect(screen.getAllByText(/\[STALE\]/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/\[UNAVAIL\]/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/\[CONFLICT\]/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/\[MISSING-DATE\]/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/\[SUPERSEDED\]/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Link suppressed \(unavailable\/unverified\):/i)).toBeTruthy();

    // Unavailable card must suppress clickable anchor links and keep all rendered links HTTPS
    const unavailableHeading = screen.getByRole('heading', {
      name: /Odisha Timber & Other Forest Produce Transit Rules/i,
    });
    const unavailableCard = unavailableHeading.closest('.fpt-source-card');
    expect(unavailableCard).toBeTruthy();
    expect(unavailableCard.querySelectorAll('a')).toHaveLength(0);
    container.querySelectorAll('.fpt-source-card a').forEach((anchor) => {
      expect(anchor.getAttribute('href').startsWith('https://')).toBe(true);
    });

    // Filter empty state + reset
    fireEvent.change(screen.getByLabelText(/Search Sources/i), {
      target: { value: 'zzzz-no-match' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset source filters/i }));
    expect(screen.getByText(/National Transit Pass System/i)).toBeTruthy();
  });

  it('renders loading, empty, error recovery, invalid reference date warning, and offline notice', () => {
    renderGuide();

    fireEvent.change(screen.getByLabelText(/Audit Reference Date/i), {
      target: { value: '2026-02-30' },
    });
    expect(screen.getByText(/Reference date must be a valid YYYY-MM-DD calendar date/i)).toBeTruthy();

    const statePreview = screen.getByLabelText(/Preview View State/i);
    fireEvent.change(statePreview, { target: { value: 'loading' } });
    expect(screen.getByText(/Loading forest produce transit guide/i)).toBeTruthy();

    fireEvent.change(statePreview, { target: { value: 'empty' } });
    expect(screen.getByText(/No produce or jurisdiction rules selected/i)).toBeTruthy();

    fireEvent.change(statePreview, { target: { value: 'error' } });
    expect(screen.getByText(/Unable to render official transit guide view/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry Loading Guide/i }));
    expect(screen.getByRole('tab', { name: /1\. Process & Authority/i })).toBeTruthy();

    Object.defineProperty(window.navigator, 'onLine', { value: false, configurable: true });
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
    Object.defineProperty(window.navigator, 'onLine', { value: true, configurable: true });
  });
});
