// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EmergencyPublicLightingTracker from './EmergencyPublicLightingTracker.jsx';
import { clearPersistedState, STORAGE_KEY } from './storage.js';

const REF_DATE = '2026-12-30';

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <EmergencyPublicLightingTracker referenceDate={REF_DATE} {...props} />
    </MemoryRouter>
  );
}

beforeEach(() => {
  localStorage.clear();
  clearPersistedState();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('EmergencyPublicLightingTracker UI workflows', () => {
  it('renders loading, error, and error-boundary states cleanly with recovery', () => {
    const { unmount } = renderTracker({ initialViewState: 'loading' });
    expect(screen.getByRole('status').textContent).toContain('Loading lighting complaint tracker');
    fireEvent.click(screen.getByRole('button', { name: 'Show workspace now' }));
    expect(screen.getByRole('tab', { name: 'Report & Route' })).toBeTruthy();
    unmount();

    const { unmount: unmountErr } = renderTracker({ initialViewState: 'error' });
    expect(screen.getByRole('alert').textContent).toContain('Unable to load lighting source data');
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading tracker' }));
    expect(screen.getByRole('tab', { name: 'Report & Route' })).toBeTruthy();
    unmountErr();

    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    renderTracker({ forceError: true });
    expect(screen.getByRole('alert').textContent).toContain('TRACKER_RENDER_ERROR');
    consoleError.mockRestore();
  });

  it('displays stale-data, unavailable-source, life-safety, and no-invented-deadline notices', () => {
    renderTracker();
    expect(screen.getByText(/Stale-data review notice/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable live sources/i)).toBeTruthy();
    expect(screen.getByText(/None verified in this tool/i)).toBeTruthy();
    expect(screen.getAllByText(/112\.gov\.in/i).length).toBeGreaterThanOrEqual(1);
  });

  it('validates approximate-location form, blocks GPS/PII, and submits a duplicate-grouped local draft', () => {
    renderTracker();

    // Submit empty form to check inline validation
    fireEvent.click(screen.getByRole('button', { name: 'Add to local tracker' }));
    expect(screen.getByText(/Please fix the highlighted fields/i)).toBeTruthy();

    // Enter exact GPS and verify rejection
    fireEvent.change(screen.getByLabelText(/Approximate ward/i), {
      target: { value: 'DEMO-WARD-12' },
    });
    fireEvent.change(screen.getByLabelText(/Nearest public landmark/i), {
      target: { value: 'Near 13.0827, 80.2707 bridge' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add to local tracker' }));
    expect(screen.getAllByText(/exact GPS coordinates/i).length).toBeGreaterThanOrEqual(1);

    // Fix landmark and match existing Chennai demo pole DEMO-P12-04
    fireEvent.change(screen.getByLabelText(/City \/ jurisdiction/i), {
      target: { value: 'tn_chennai' },
    });
    fireEvent.change(screen.getByLabelText(/Public pole \/ feeder stencil ID/i), {
      target: { value: 'DEMO-P12-04' },
    });
    fireEvent.change(screen.getByLabelText(/Nearest public landmark/i), {
      target: { value: 'East Canal Footbridge bus stop approach' },
    });
    expect(screen.getByText(/Possible duplicate detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Add to local tracker' }));
    expect(screen.getByText(/grouped with 2 matching approximate-location records/i)).toBeTruthy();
    // Memory-only by default
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('surfaces unclear ownership checklist and life-safety warning for exposed wiring', () => {
    renderTracker();
    fireEvent.change(screen.getByLabelText(/Lighting fault or hazard type/i), {
      target: { value: 'exposed_wiring_hazard' },
    });
    fireEvent.change(screen.getByLabelText(/Who appears to maintain this pole or site/i), {
      target: { value: 'unknown_unclear' },
    });
    expect(screen.getByText(/Immediate electrical safety warning/i)).toBeTruthy();
    expect(screen.getByText(/Ownership is unclear or split/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation, empty states, stale filtering, status follow-up, and source corrections', () => {
    renderTracker();
    const reportTab = screen.getByRole('tab', { name: 'Report & Route' });
    reportTab.focus();
    fireEvent.keyDown(reportTab, { key: 'ArrowRight' });

    const dupTab = screen.getByRole('tab', { name: 'Duplicates & Clusters' });
    expect(dupTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getAllByText(/ILLUSTRATIVE DEMO/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/STALE STATUS/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/UNCLEAR OWNERSHIP/i).length).toBeGreaterThanOrEqual(1);

    // Filter to empty state by unchecking demo cases with no user drafts
    fireEvent.click(screen.getByLabelText(/Include clearly labeled illustrative demo cases/i));
    expect(screen.getByText('No matching outage groups')).toBeTruthy();

    // Re-enable demo cases and test Status Follow-Up update
    fireEvent.click(screen.getByLabelText(/Include clearly labeled illustrative demo cases/i));
    fireEvent.click(screen.getByRole('tab', { name: 'Status Follow-Up' }));
    const statusPanel = screen.getByRole('tabpanel');
    fireEvent.change(within(statusPanel).getByLabelText(/Status observed on official portal/i), {
      target: { value: 'work_in_progress' },
    });
    fireEvent.change(within(statusPanel).getByLabelText(/Date of official update/i), {
      target: { value: REF_DATE },
    });
    fireEvent.change(within(statusPanel).getByLabelText(/Receipt hint/i), {
      target: { value: 'TKT-998877' },
    });
    fireEvent.click(within(statusPanel).getByRole('button', { name: 'Save local status update' }));
    expect(screen.getByText(/Self-reported official status update recorded locally/i)).toBeTruthy();

    // Sources & Corrections tab
    fireEvent.click(screen.getByRole('tab', { name: 'Sources & Corrections' }));
    expect(screen.getByText(/SOURCE UNAVAILABLE/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/What changed/i), {
      target: { value: 'Official Chennai complaints page heading updated.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Generate redacted draft' }));
    expect(screen.getByRole('heading', { name: /Redacted correction draft/i })).toBeTruthy();

    // Privacy & Guide tab consent toggle
    fireEvent.click(screen.getByRole('tab', { name: 'Privacy & Guide' }));
    const consentBox = screen.getByLabelText(/Save my redacted, approximate-location draft reports/i);
    fireEvent.click(consentBox);
    expect(localStorage.getItem(STORAGE_KEY)).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
