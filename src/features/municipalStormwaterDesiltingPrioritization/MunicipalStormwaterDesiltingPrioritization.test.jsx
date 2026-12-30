// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { setCurrentActor } from '../../services/accessControl.js';
import MunicipalStormwaterDesiltingPrioritization from './MunicipalStormwaterDesiltingPrioritization.jsx';
import { clearWorkspaceState, createEmptyDraft, saveWorkspaceState, STORAGE_KEY } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <MunicipalStormwaterDesiltingPrioritization {...props} />
    </MemoryRouter>,
  );
}

describe('MunicipalStormwaterDesiltingPrioritization integration & a11y (#5794)', () => {
  beforeEach(() => {
    clearWorkspaceState();
    setCurrentActor(null);
  });

  afterEach(() => {
    cleanup();
    clearWorkspaceState();
    setCurrentActor(null);
  });

  it('supports keyboard tab navigation, Hindi/plain-language toggles, and print preview exit', () => {
    renderWorkspace();
    const overviewTab = screen.getByRole('tab', { name: /1\. Overview/i });
    const dirTab = screen.getByRole('tab', { name: /2\. Assets & Priority/i });
    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    expect(dirTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(dirTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /5\. Updates & Admin Review/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /5\. Updates/i }), { key: 'Home' });
    expect(overviewTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.change(screen.getByLabelText('Language'), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('नगरपालिका स्टॉर्मवॉटर');

    fireEvent.click(screen.getByRole('checkbox', { name: /सरल भाषा/i }));
    fireEvent.click(screen.getByRole('button', { name: /प्रिंट-अनुकूल दृश्य/i }));
    expect(screen.getByText('Print-Friendly Citizen View Active')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /प्रिंट दृश्य बंद करें/i }));
    expect(screen.queryByText('Print-Friendly Citizen View Active')).toBeNull();
  });

  it('isolates jurisdictions, displays visual summary data table, and flags missing calc inputs', () => {
    renderWorkspace({ initialTab: 'directory' });
    expect(screen.getByText(/Cross-Authority Separation Warning/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText('State / UT'), { target: { value: 'MH' } });
    fireEvent.change(screen.getByLabelText('District'), { target: { value: 'Mumbai' } });
    fireEvent.change(screen.getByLabelText('Municipality / Authority'), {
      target: { value: 'BMC (Storm Water Drains)' },
    });
    expect(screen.queryByText(/Cross-Authority Separation Warning/i)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Show Data Table View' }));
    expect(screen.getByText('Tabular alternative for stormwater visual summary metrics')).toBeTruthy();

    fireEvent.change(screen.getByLabelText('Published Siltation Ratio % (0–100)'), {
      target: { value: '' },
    });
    expect(screen.getByText(/Insufficient Data — Cannot Rank/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search code, drain/i), {
      target: { value: 'no-matching-drain-xyz' },
    });
    expect(screen.getByText('No stormwater assets match your filters')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reset All Filters' }));
    expect(screen.queryByText('No stormwater assets match your filters')).toBeNull();
  });

  it('completes the multi-step workflow with draft recovery, PII redaction, transitions, and purge', () => {
    saveWorkspaceState({
      draft: {
        ...createEmptyDraft(),
        activeStep: 1,
        stateCode: 'MH',
        district: 'Mumbai',
        municipality: 'BMC (Storm Water Drains)',
      },
      savedPackets: [],
      publicSubmissions: [],
      adminAuditEvents: [],
    });

    renderWorkspace();
    expect(screen.getByText('Resume Saved Draft')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Resume Draft' }));

    fireEvent.click(screen.getByRole('button', { name: /Next: Catchment & Source/i }));
    fireEvent.change(screen.getByLabelText('Masked Municipal Asset / Drain Code'), {
      target: { value: 'BMC-SWD-KW-TRK-01' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Next: Conditions & Inputs/i }));

    const notes = screen.getByLabelText(/Neutral Observation Notes/i);
    fireEvent.change(notes, { target: { value: 'Silt piled near grate. Call 9876543210' } });
    fireEvent.blur(notes);
    expect(notes.value).not.toContain('9876543210');

    fireEvent.click(screen.getByRole('button', { name: /Next: Review & Escalation/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Validate & Save Local Packet' }));
    expect(screen.getByText(/Auditable Event History/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Mark: Ready For Official Channel/i }));
    expect(screen.getByText(/STATUS_READY_FOR_OFFICIAL_CHANNEL/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Delete Saved Local Data' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Yes, Delete Local Data' }));
    expect(
      screen.getByText('Deleted all saved local drafts, enquiry packets, and local review history.'),
    ).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /5\s*Save, History & Citizen View/i }));
    expect(screen.getByText('Select a State / UT.')).toBeTruthy();
  });

  it('compares notice versions and enforces role-aware admin review in Tab 5', () => {
    renderWorkspace({ initialTab: 'documents' });
    expect(screen.getByText('Side-by-Side Notice Version Comparison')).toBeTruthy();
    expect(screen.getByText(/Unverified mirror annexure withdrawn/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /5\. Updates & Admin Review/i }));
    fireEvent.change(screen.getByLabelText(/Proposal Title/i), {
      target: { value: 'Updated BMC Trunk Nalla Schedule Notice' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Update Summary/i), {
      target: { value: 'Municipal portal posted an updated pre-monsoon completion schedule.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Queue Public Info Proposal' }));

    expect(screen.getByText(/Read-only view: only authenticated admin sessions/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve for PR Draft' })).toBeNull();

    cleanup();
    setCurrentActor({ id: 'admin-1', role: 'admin', fullName: 'Maintainer Admin' });
    renderWorkspace({ initialTab: 'review' });
    fireEvent.click(screen.getByRole('button', { name: 'Approve for PR Draft' }));
    expect(screen.getByText(/PR Draft Note:/i)).toBeTruthy();
    expect(screen.getByText('Review Audit Trail')).toBeTruthy();
  });

  it('renders loading, offline, and recoverable error states safely', () => {
    const { unmount } = renderWorkspace({ initialLoadState: 'loading' });
    expect(screen.getByText('Loading stormwater inventory')).toBeTruthy();
    unmount();

    const { unmount: unmountOffline } = renderWorkspace({ simulateOffline: true });
    expect(screen.getByText('Offline / Poor Network Detected')).toBeTruthy();
    unmountOffline();

    renderWorkspace({ simulateLoadError: true });
    expect(screen.getByText('Could not load stormwater inventory')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByRole('tab', { name: /1\. Overview/i })).toBeTruthy();
  });
});
