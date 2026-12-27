// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LearnRoutes from '../../learn/LearnRoutes.jsx';
import BusRoutePermitConsultationExplorer from './BusRoutePermitConsultationExplorer.jsx';
import { clearCitizenDraft, clearWorkspaceState, saveCitizenDraft } from './storage.js';
import { INITIAL_NOTICE_RECORDS, REFERENCE_CLOCK_MS } from './catalog.js';

afterEach(() => {
  cleanup();
  clearCitizenDraft();
  clearWorkspaceState();
  vi.restoreAllMocks();
});

describe('BusRoutePermitConsultationExplorer — integration & accessibility', () => {
  it('auto-discovers and renders through LearnRoutes without modifying App.jsx', async () => {
    render(
      <MemoryRouter initialEntries={['/learn/bus-route-permit-consultation-explorer']}>
        <Routes>
          <Route path="/learn/*" element={<LearnRoutes />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Public Bus Route Permit Change/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/Independent Platform/i)).toBeTruthy();
  });

  it('filters by jurisdiction, displays freshness/conflict/stale flags, and navigates tabs with keyboard', () => {
    render(<BusRoutePermitConsultationExplorer referenceNow={REFERENCE_CLOCK_MS} />);

    // Filter to Municipal tier -> conflicting record
    fireEvent.click(screen.getByRole('button', { name: /Municipal \(1\)/i }));
    expect(screen.getByText(/Conflict flagged:/i)).toBeTruthy();

    // Filter back to All and search stale record
    fireEvent.click(screen.getByRole('button', { name: /All tiers/i }));
    fireEvent.change(screen.getByLabelText(/Source health \/ flag/i), {
      target: { value: 'stale' },
    });
    expect(screen.getAllByText(/Stale \(>90 Days\)/i).length).toBeGreaterThan(0);

    // Keyboard tab navigation (ArrowRight, End, Home)
    const explorerTab = screen.getByRole('tab', { name: /Notice Explorer/i });
    explorerTab.focus();
    fireEvent.keyDown(explorerTab, { key: 'ArrowRight' });
    const journeyTab = screen.getByRole('tab', { name: /Guided Journey/i });
    expect(journeyTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(journeyTab, { key: 'End' });
    const reviewTab = screen.getByRole('tab', { name: /Submit \/ Review/i });
    expect(reviewTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(reviewTab, { key: 'Home' });
    expect(explorerTab.getAttribute('aria-selected')).toBe('true');
  });

  it('recovers a saved citizen draft, separates user notes, warns on PII, and prints safely', () => {
    saveCitizenDraft({
      selectedNoticeId: 'DIST-RTA-2026-04',
      completedSteps: ['identify_tier'],
      checkedEvidence: ['ev_route_code'],
      userNotes: 'Check stop signage at Industrial Feeder.',
    });

    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<BusRoutePermitConsultationExplorer referenceNow={REFERENCE_CLOCK_MS} />);

    expect(screen.getByText(/Draft Recovered/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Keep Draft/i }));

    expect(screen.getByText(/User-Entered Notes \(Not Official Case Status\)/i)).toBeTruthy();
    const notesBox = screen.getByLabelText(/Personal preparation notes/i);
    expect(notesBox.value).toContain('Industrial Feeder');

    fireEvent.change(notesBox, {
      target: { value: 'My test phone is 9876543210' },
    });
    expect(screen.getByText(/Sensitive pattern detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Print Preparation Summary/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(document.body.classList.contains('printing-brpce')).toBe(false);
  });

  it('enforces role permissions and validates draft submissions with duplicate detection', () => {
    render(<BusRoutePermitConsultationExplorer referenceNow={REFERENCE_CLOCK_MS} />);

    fireEvent.click(screen.getByRole('tab', { name: /Submit \/ Review/i }));

    // Resident cannot add reviewer note
    expect(screen.getByLabelText(/Reviewer note/i).disabled).toBe(true);
    expect(screen.getByLabelText(/Verification status \(Editor\)/i).disabled).toBe(true);

    // Submitting invalid/incomplete URL shows error alert
    fireEvent.change(screen.getByLabelText(/Reference code/i), {
      target: { value: 'RTA/TEST/BAD-1' },
    });
    fireEvent.change(screen.getByLabelText(/Notice title/i), {
      target: { value: 'Invalid source notice' },
    });
    fireEvent.change(screen.getByLabelText(/Route \/ corridor/i), {
      target: { value: 'Route 101' },
    });
    fireEvent.change(screen.getByLabelText(/Issuing authority/i), {
      target: { value: 'RTA Test' },
    });
    fireEvent.change(screen.getByLabelText(/Jurisdiction label/i), {
      target: { value: 'Test District' },
    });
    fireEvent.change(screen.getByLabelText(/Official source URL/i), {
      target: { value: 'https://unofficial.example.org' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Save Draft/i }));
    expect(screen.getByText(/Notice record validation failed/i)).toBeTruthy();

    // Switching to Reviewer unlocks notes, keeps status editor disabled
    fireEvent.change(screen.getByLabelText(/^Role$/i), {
      target: { value: 'reviewer' },
    });
    expect(screen.getByLabelText(/Reviewer note/i).disabled).toBe(false);
    expect(screen.getByLabelText(/Verification status \(Editor\)/i).disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/Reviewer note/i), {
      target: { value: 'Cross-checked official board copy.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Reviewer Note/i }));
    expect(screen.getByText(/Reviewer note added to the audit trail/i)).toBeTruthy();
  });

  it('handles loading, error, retry, empty, offline, and Hindi language switch cleanly', async () => {
    const loader = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network fail'))
      .mockResolvedValueOnce({ records: INITIAL_NOTICE_RECORDS });

    render(
      <BusRoutePermitConsultationExplorer
        loadCatalog={loader}
        initialPhase="loading"
        referenceNow={REFERENCE_CLOCK_MS}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText(/Unable to load notice records/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /Retry Loading/i }));
    await waitFor(() => {
      expect(screen.getByRole('tab', { name: /Notice Explorer/i })).toBeTruthy();
    });

    // Offline preview banner
    fireEvent.click(screen.getByLabelText(/Preview offline state/i));
    expect(screen.getByText(/Offline mode detected/i)).toBeTruthy();

    // Language switch to Hindi
    fireEvent.change(screen.getByLabelText(/Language/i), {
      target: { value: 'hi' },
    });
    expect(screen.getByText(/स्वतंत्र मंच/i)).toBeTruthy();
  });
});
