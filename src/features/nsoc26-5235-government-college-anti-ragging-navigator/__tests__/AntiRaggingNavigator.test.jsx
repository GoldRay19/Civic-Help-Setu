// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AntiRaggingNavigator from '../AntiRaggingNavigator.jsx';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <AntiRaggingNavigator {...props} />
    </MemoryRouter>
  );
}

describe('AntiRaggingNavigator UI integration, workflow & accessibility (#5235)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('renders single h1, prominent emergency safety banner, non-government notice, and keyboard-accessible tabs', () => {
    renderNavigator({ isOnline: false, referenceDate: '2026-12-28' });

    const headings = screen.getAllByRole('heading', { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toMatch(/Government College Anti-Ragging/i);

    const emergencyRegion = screen.getByRole('region', {
      name: /Immediate Safety and Emergency Channels/i,
    });
    expect(emergencyRegion.textContent).toContain('112');
    expect(emergencyRegion.textContent).toContain('1800-180-5522');
    expect(emergencyRegion.textContent).toContain('14416');
    expect(emergencyRegion.textContent).toContain('15100');

    expect(screen.getByText(/NOT submit anti-ragging complaints/i)).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: /1\. Safety & Process Workflow/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. College & Authority Directory/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(document.activeElement, { key: 'End' });
    expect(screen.getByRole('tab', { name: /5\. Updates, Corrections & Moderation/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(document.activeElement, { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('completes end-to-end safety triage, workflow progression, directory search/reset, and external handoff notice', () => {
    renderNavigator({ isOnline: false, referenceDate: '2026-12-28' });

    const dangerBox = screen.getByLabelText(/Active physical assault or imminent violence/i);
    fireEvent.click(dangerBox);
    expect(screen.getByText(/Immediate Physical Safety First — Call 112 \/ 108 Now/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Move to: Safety Checked/i }));
    expect(screen.getByText(/Current Completion State: Safety Checked/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /2\. College & Authority Directory/i }));
    const searchInput = screen.getByLabelText(/Plain-language or official-term search/i);
    fireEvent.change(searchInput, { target: { value: 'hostel bullying' } });
    expect(screen.getByText(/Showing/i).textContent).toMatch(/Showing [1-9]\d* of/i);
    expect(screen.getAllByText(/Why this result matched:/i).length).toBeGreaterThan(0);

    // Show linked records & version history
    const historyBtns = screen.getAllByRole('button', { name: /Show Linked Records & Version History/i });
    fireEvent.click(historyBtns[0]);
    expect(screen.getByText(/Chronological Version History/i)).toBeTruthy();

    // Open external handoff confirmation notice
    const handoffBtns = screen.getAllByRole('button', { name: /Prepare External Handoff/i });
    fireEvent.click(handoffBtns[0]);
    expect(screen.getByText(/Leaves Civic Help Setu → Official External Channel/i)).toBeTruthy();

    // Test empty search recovery + reset
    fireEvent.change(searchInput, { target: { value: 'nonexistent-xyz-term' } });
    expect(screen.getByText(/No matching anti-ragging records found/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset All Filters/i }));
    expect(searchInput.value).toBe('');
  });

  it('explains confidentiality policy boundaries, user reminders vs official dates, PII guard, and offline/error recovery', async () => {
    const failingClient = {
      fetchCatalog: vi
        .fn()
        .mockResolvedValueOnce({ ok: false, errorType: 'network_error', error: 'Simulated network timeout.' })
        .mockResolvedValueOnce({ ok: true, data: { liveReviewStatus: 'connected', items: [] } }),
      submitCorrection: vi.fn().mockResolvedValue({
        ok: true,
        data: { receiptCode: 'ARN-COR-1234-ABCD' },
      }),
    };

    renderNavigator({ apiClient: failingClient, isOnline: true, referenceDate: '2026-12-28' });
    expect(await screen.findByText(/Simulated network timeout/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry Live Sync/i }));

    // Tab 3 confidentiality check
    fireEvent.click(screen.getByRole('tab', { name: /3\. Confidentiality & Support/i }));
    expect(screen.getAllByText(/Policy Supported/i).length).toBeGreaterThanOrEqual(3);
    expect(screen.getAllByText(/Not Anonymous/i).length).toBeGreaterThanOrEqual(2);

    // Tab 4 checklist, personal reminder & PII warning
    fireEvent.click(screen.getByRole('tab', { name: /4\. Private Checklist & Evidence/i }));
    fireEvent.change(screen.getByLabelText(/Reminder Label/i), { target: { value: 'Check FIR receipt' } });
    fireEvent.change(screen.getByLabelText(/Reminder Date/i), { target: { value: '2026-12-30' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Personal Reminder/i }));
    expect(screen.getByText(/User-Entered Reminder/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Private Notes/i), {
      target: { value: 'Student phone 9876543210' },
    });
    expect(screen.getByText(/Sensitive identifiers detected in notes/i)).toBeTruthy();

    // Tab 5 corrections submission & non-admin gating
    fireEvent.click(screen.getByRole('tab', { name: /5\. Updates, Corrections & Moderation/i }));
    fireEvent.change(screen.getByLabelText(/Neutral Description/i), {
      target: { value: 'College anti-ragging committee page updated for 2026-27 session.' },
    });
    fireEvent.click(
      screen.getByLabelText(/I confirm this correction report contains zero personal identifiers/i)
    );
    fireEvent.click(screen.getByRole('button', { name: /Submit Zero-PII Correction Flag/i }));
    expect(await screen.findByText(/ARN-COR-1234-ABCD/i)).toBeTruthy();
    expect(screen.getByText(/Access restricted: signed-in Clerk maintainers/i)).toBeTruthy();
  });

  it('allows Clerk admin maintainers to load and decide review items in SourceReviewQueue', async () => {
    const adminClient = {
      fetchCatalog: vi.fn().mockResolvedValue({ ok: true, data: { liveReviewStatus: 'connected', items: [] } }),
      fetchReviews: vi.fn().mockResolvedValue({
        ok: true,
        data: {
          records: [
            {
              id: 'dl-dhe-du-college-arc',
              title: 'Delhi NCT College ARC',
              status: 'incomplete',
              revision: 0,
              lastVerifiedDate: '2026-12-15',
            },
          ],
          pendingCorrections: [
            {
              receiptCode: 'ARN-COR-9999-0001',
              recordId: 'dl-dhe-du-college-arc',
              reason: 'missing_contact',
              note: 'Updated committee PDF published on DU portal.',
              suggestedUrl: 'https://www.du.ac.in/',
            },
          ],
        },
      }),
      fetchAuditTrail: vi.fn().mockResolvedValue({
        ok: true,
        data: {
          entries: [
            {
              id: 'aud-1',
              action: 'approve',
              recordId: 'dl-dhe-du-college-arc',
              previousStatus: 'incomplete',
              nextStatus: 'verified',
              reason: 'Verified updated official PDF.',
              at: '2026-12-28T10:00:00.000Z',
            },
          ],
        },
      }),
      decideCorrection: vi.fn().mockResolvedValue({
        ok: true,
        data: { receiptCode: 'ARN-COR-9999-0001', status: 'resolved' },
      }),
      submitReviewDecision: vi.fn().mockResolvedValue({
        ok: true,
        data: { review: { revision: 1, status: 'verified' } },
      }),
    };

    renderNavigator({
      apiClient: adminClient,
      initialTab: 'corrections',
      authOverride: { user: { id: 'adm_1', isClerk: true, role: 'admin' } },
    });

    fireEvent.click(screen.getByRole('button', { name: /Load Review Queue & Audit Log/i }));
    expect(await screen.findByText(/ARN-COR-9999-0001/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Resolution Rationale/i), {
      target: { value: 'Confirmed on official DU circular.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Resolve Correction/i }));
    expect(await screen.findByText(/Marked correction ARN-COR-9999-0001 as resolved/i)).toBeTruthy();
  });
});
