// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { setCurrentActor } from '../../services/accessControl.js';
import { MODULE_SCHEMA_VERSION } from './schema.js';
import { STORAGE_KEY, clearWorkspaceState, createEmptyDraft } from './storage.js';
import StatePdsAllocationExceptionMonitor from './StatePdsAllocationExceptionMonitor.jsx';

function renderMonitor(props = {}) {
  return render(
    <MemoryRouter>
      <StatePdsAllocationExceptionMonitor {...props} />
    </MemoryRouter>,
  );
}

describe('StatePdsAllocationExceptionMonitor user journeys (#5801)', () => {
  beforeEach(() => {
    clearWorkspaceState();
    setCurrentActor(null);
  });

  afterEach(() => {
    cleanup();
    clearWorkspaceState();
    setCurrentActor(null);
  });

  it('completes the main directory -> workflow -> save -> status transition journey with PII redaction', () => {
    renderMonitor({ initialTab: 'directory' });

    fireEvent.change(screen.getByLabelText(/State \/ UT Authority/i), { target: { value: 'UP' } });
    expect(screen.getByText(/Department of Food & Civil Supplies, Government of Uttar Pradesh/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Keyword Search/i), { target: { value: 'zzzz-no-match' } });
    expect(screen.getByText(/No matching PDS records found/i)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: /Reset All Filters/i })[0]);

    fireEvent.click(screen.getAllByRole('button', { name: /Prepare Exception Draft/i })[0]);
    expect(screen.getByRole('heading', { name: /Step 2: Shop & Source Context/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Masked FPS Code/i), { target: { value: 'UP-FPS-401-LKO' } });
    fireEvent.change(screen.getByLabelText(/Allocation Month/i), { target: { value: '2026-12' } });
    fireEvent.click(screen.getByRole('button', { name: /Next Step/i }));

    fireEvent.change(screen.getByLabelText(/Observation Notes/i), {
      target: { value: 'Board mismatch observed; contact 9876543210' },
    });
    expect(screen.getByText(/Privacy guardrail will redact:/i)).toBeTruthy();
    expect(screen.getByText(/Board Reconciliation \(Indeterminate\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save Local Draft/i }));
    expect(screen.getByRole('heading', { name: /Step 5: Local Register/i })).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Mark Ready For Official Channel/i }));
    expect(screen.getByText(/Auditable Event History \(2\)/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation, language toggle, and print preview toggle', () => {
    renderMonitor();
    const overviewTab = screen.getByRole('tab', { name: /1\. Overview & Authority/i });
    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. Search & Summaries/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /2\. Search & Summaries/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /5\. Public Info Review/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/राज्य पीडीएस राशन स्टॉक आवंटन/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /प्रिंट दृश्य/i }));
    expect(screen.getByRole('button', { name: /प्रिंट \/ PDF सहेजें/i })).toBeTruthy();
  });

  it('recovers unfinished local draft on reload and allows purging saved data', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: MODULE_SCHEMA_VERSION,
        draft: {
          ...createEmptyDraft(),
          activeStep: 3,
          stateCode: 'UP',
          district: 'Lucknow',
          municipalityOrBlock: 'Sarojini Nagar',
          maskedFpsCode: 'UP-FPS-401-LKO',
          allocationMonth: '2026-12',
          updatedAt: '2026-12-30T09:00:00.000Z',
        },
        savedExceptions: [],
        publicSubmissions: [],
        adminAuditEvents: [],
      }),
    );

    renderMonitor();
    expect(screen.getByText(/Unfinished draft found on this device/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Resume Saved Draft/i }));
    expect(screen.getByRole('heading', { name: /Step 3: Allocation & Exception Details/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Delete Saved Local Data/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('displays withdrawn notice warnings and cross-authority comparison alerts', () => {
    renderMonitor({ initialTab: 'documents' });
    expect(screen.getAllByText(/Withdrawn — do not rely on this notice/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Version B/i), { target: { value: 'doc-up-fcs-active' } });
    expect(screen.getByText(/different authorities \(DL vs UP\)/i)).toBeTruthy();
  });

  it('enforces role-aware admin review in the UI and records audit history', async () => {
    setCurrentActor({ id: 'cit-1', role: 'citizen' });
    renderMonitor({ initialTab: 'review' });

    fireEvent.change(screen.getByLabelText(/Short Title/i), {
      target: { value: 'Lucknow cycle notice updated on official portal' },
    });
    fireEvent.change(screen.getByLabelText(/Plain-Language Summary/i), {
      target: { value: 'Updated monthly window dates published on fcs.up.gov.in.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Queue Public Info Proposal Locally/i }));

    expect(screen.getByText(/Read-only \(admin required\)/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Approve for PR Draft/i })).toBeNull();

    setCurrentActor({ id: 'admin-42', role: 'admin' });
    expect(await screen.findByText(/Admin review enabled/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Approve for PR Draft/i }));
    expect(screen.getByText(/Administrative Review Audit Trail \(1\)/i)).toBeTruthy();
  });

  it('handles offline, loading, and error retry recovery safely', () => {
    renderMonitor({ simulateOffline: true, simulateLoadError: true });
    expect(screen.getByText(/Offline \/ Poor Network/i)).toBeTruthy();
    expect(screen.getByText(/Could not load PDS monitor data/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('heading', { name: /Primary Citizen Journeys/i })).toBeTruthy();
  });
});
