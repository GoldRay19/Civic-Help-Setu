// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import DistrictLandMapMismatchTracker from './DistrictLandMapMismatchTracker.jsx';
import { clearTrackerState, STORAGE_KEY } from './storage.js';

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <DistrictLandMapMismatchTracker {...props} />
    </MemoryRouter>
  );
}

describe('DistrictLandMapMismatchTracker UI, Edge Cases & Accessibility (#6453)', () => {
  beforeEach(() => {
    clearTrackerState();
  });

  afterEach(() => {
    cleanup();
    clearTrackerState();
  });

  it('mounts via LearnRoutes auto-discovery with single H1 and zero initial localStorage writes', async () => {
    render(
      <MemoryRouter initialEntries={['/learn/district-land-map-boundary-mismatch-survey-tracker']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>
    );

    const heading = await screen.findByRole('heading', {
      level: 1,
      name: /District Land Record Map Boundary Mismatch & Survey Request Case Tracker/i,
    });
    expect(heading).toBeTruthy();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(
      screen.getByText(/Does Not Assert Ownership or Submit Filings/i)
    ).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('renders 3-layer record explanations and adapts authority, conflicts, and generic fallback by state', () => {
    renderTracker();
    expect(
      screen.getByRole('heading', { name: /1\. Textual Land Record/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /2\. Cadastral \/ Digitised Map/i })
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: /3\. On-Ground Physical Boundary/i })
    ).toBeTruthy();

    const stateSelect = screen.getByLabelText(/State \/ Union Territory/i);
    fireEvent.change(stateSelect, { target: { value: 'delhi' } });
    expect(screen.getByText(/Jurisdiction\/portal transition notice/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'odisha' } });
    expect(screen.getByText(/\[UNAVAIL\] Portal link unavailable/i)).toBeTruthy();

    fireEvent.change(stateSelect, { target: { value: 'other_state_ut' } });
    expect(screen.getByText(/Generic State\/UT fallback active/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation (ArrowRight, ArrowLeft, End, Home) with accessible ARIA roles', () => {
    renderTracker();
    const tab1 = screen.getByRole('tab', { name: /1\. Discrepancy & Authority/i });
    expect(tab1.getAttribute('aria-selected')).toBe('true');
    tab1.focus();

    fireEvent.keyDown(tab1, { key: 'ArrowRight' });
    expect(
      screen.getByRole('heading', {
        name: /2\. Certified-Copy Guidance & Survey Request Case Tracker/i,
      })
    ).toBeTruthy();

    const tab2 = screen.getByRole('tab', { name: /2\. Certified Copies & Survey Tracker/i });
    fireEvent.keyDown(tab2, { key: 'End' });
    expect(
      screen.getByRole('heading', {
        name: /4\. Official Sources, Jurisdictions & Freshness Audit/i,
      })
    ).toBeTruthy();

    const tab4 = screen.getByRole('tab', { name: /4\. Official Sources Audit/i });
    fireEvent.keyDown(tab4, { key: 'Home' });
    expect(
      screen.getByRole('heading', {
        name: /1\. Three-Layer Discrepancy Diagnostic & Authority Router/i,
      })
    ).toBeTruthy();

    fireEvent.keyDown(tab1, { key: 'ArrowLeft' });
    expect(
      screen.getByRole('heading', {
        name: /4\. Official Sources, Jurisdictions & Freshness Audit/i,
      })
    ).toBeTruthy();
  });

  it('validates area comparison inputs and prevents impossible negative calculations', () => {
    renderTracker();
    const textualInput = screen.getByLabelText(/Textual RoR Area/i);
    fireEvent.change(textualInput, { target: { value: '-5' } });
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/must be a positive number/i)).toBeTruthy();

    fireEvent.change(textualInput, { target: { value: '2.00' } });
    expect(screen.getByText(/\[PREPARATION VARIANCE\]/i)).toBeTruthy();
  });

  it('validates local case tracking, masks PII/references on save, handles empty state, and recovers', () => {
    renderTracker({ initialTab: 'tracker' });

    // Trigger validation error on empty submit
    fireEvent.click(screen.getByRole('button', { name: /Save Local Case Draft/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    // Fill valid draft with accidental PII + raw reference to verify auto-redaction
    fireEvent.change(screen.getByLabelText(/Case short label/i), {
      target: { value: 'Sample Village Map Shift Check' },
    });
    fireEvent.change(screen.getByLabelText(/District \/ Tehsil \/ Taluk hint/i), {
      target: { value: 'Sample Tehsil South' },
    });
    fireEvent.change(screen.getByLabelText(/Optional Survey \/ Inward Reference/i), {
      target: { value: 'MOJNI-2026-9931' },
    });
    fireEvent.change(screen.getByLabelText(/Applied \/ Notice Date/i), {
      target: { value: '2026-12-01' },
    });
    fireEvent.change(screen.getByLabelText(/Next Follow-up \/ Hearing Date/i), {
      target: { value: '2026-12-28' },
    });
    fireEvent.change(screen.getByLabelText(/Factual discrepancy notes/i), {
      target: { value: 'Verify Aadhaar 1234-5678-9012 not stored; call 9876543210.' },
    });
    fireEvent.click(
      screen.getByLabelText(/I confirm this note excludes real Aadhaar numbers/i)
    );
    fireEvent.click(screen.getByRole('button', { name: /Save Local Case Draft/i }));

    expect(screen.getByText(/Privacy guard automatically masked sensitive text/i)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.queryByText(/1234-5678-9012/)).toBeNull();
    expect(screen.getByText(/\[MASKED_REF:\*\*\*31\]/)).toBeTruthy();

    // Test Clear -> EmptyState -> Load Synthetic Samples recovery
    fireEvent.click(screen.getByRole('button', { name: /Clear Cases/i }));
    expect(screen.getByText(/No active survey cases tracked/i)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: /Load Synthetic Samples/i })[0]);
    expect(
      screen.getByRole('heading', {
        name: /Sample A — Rural Agricultural Area vs BhuNaksha Mismatch/i,
      })
    ).toBeTruthy();

    // Test invalid milestone date rejected cleanly, then valid milestone added
    fireEvent.change(screen.getByLabelText(/Milestone Date/i), {
      target: { value: '2026-02-30' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Milestone Note/i), {
      target: { value: 'Impossible date should be blocked.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Milestone/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Milestone Date/i), {
      target: { value: '2026-12-22' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Milestone Note/i), {
      target: { value: 'Collected certified Tippan sketch from record desk.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Milestone/i }));
    expect(
      screen.getByText(/Collected certified Tippan sketch from record desk/i)
    ).toBeTruthy();
  });

  it('displays stale, unavailable, conflicting, and incomplete sources plus loading/error recovery', () => {
    const loadingView = renderTracker({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading land record workflow/i)).toBeTruthy();
    loadingView.unmount();

    const errorView = renderTracker({ initialViewState: 'error' });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(
      screen.getByRole('heading', {
        name: /1\. Three-Layer Discrepancy Diagnostic & Authority Router/i,
      })
    ).toBeTruthy();
    errorView.unmount();

    renderTracker({ initialTab: 'sources' });
    expect(screen.getByText(/\[STALE\] Stale \(>180d\)/i)).toBeTruthy();
    expect(screen.getByText(/\[UNAVAIL\] Unavailable Portal/i)).toBeTruthy();
    expect(screen.getByText(/\[CONFLICT\] Conflicting \/ Custody Notice/i)).toBeTruthy();
    expect(screen.getByText(/\[MISSING-DATE\] Missing Verification Date/i)).toBeTruthy();

    // Empty search filter + Reset filters recovery
    fireEvent.change(screen.getByLabelText(/Search authority, state, or portal/i), {
      target: { value: 'no-portal-matches-zzz' },
    });
    expect(screen.getByText(/No matching official source records/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(
      screen.getByRole('heading', { name: /Department of Land Resources \(DoLR\)/i })
    ).toBeTruthy();
  });

  it('renders objection evidence checklist, escalation ladder, export buttons, and offline notice in tab 3', () => {
    const originalOnLine = navigator.onLine;
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    try {
      renderTracker({ initialTab: 'escalation' });
      expect(screen.getByText(/Offline Mode Detected/i)).toBeTruthy();
      expect(
        screen.getByRole('heading', {
          name: /3\. Objection Evidence Packet & Revenue-Office Escalation/i,
        })
      ).toBeTruthy();
      expect(screen.getByRole('heading', { name: /Level 1:/i })).toBeTruthy();
      expect(screen.getByRole('heading', { name: /Level 4:/i })).toBeTruthy();
      expect(screen.getByRole('button', { name: /Download Office Note/i })).toBeTruthy();
      expect(screen.getByRole('button', { name: /Download JSON Bundle/i })).toBeTruthy();
      expect(screen.getByRole('button', { name: /Download CSV List/i })).toBeTruthy();
    } finally {
      Object.defineProperty(navigator, 'onLine', { value: originalOnLine, configurable: true });
    }
  });
});
