// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import SlumRehabTransitRentTracker from './SlumRehabTransitRentTracker.jsx';
import { SAMPLE_NOTICE_RECORDS } from './catalog.js';
import { clearTrackerState } from './storage.js';

describe('SlumRehabTransitRentTracker integration (#6132)', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearTrackerState();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  function renderTracker(props = {}) {
    return render(
      <MemoryRouter>
        <SlumRehabTransitRentTracker {...props} />
      </MemoryRouter>,
    );
  }

  it('renders single h1, non-authority disclaimer, static guide link, and keyboard-navigable tabs', () => {
    renderTracker();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/NOT a government authority/i)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /Static Reference Guide/i }).getAttribute('href'),
    ).toBe('/nsoc26-guides/urban-slum-rehabilitation-allotment-transit-rent-reference');

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(6);

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[5].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[5], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('updates required vs optional evidence checklist progress', () => {
    renderTracker();

    const bar = screen.getByRole('progressbar', { name: /Evidence checklist progress/i });
    expect(bar.getAttribute('aria-valuenow')).toBe('0');

    const reqCheckbox = screen.getByLabelText(/Published project notice or circular copy/i);
    fireEvent.click(reqCheckbox);

    expect(Number(bar.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
    expect(screen.getByText(/Required:\s*1\/4/i)).toBeTruthy();
  });

  it('blocks PII and duplicate notice submissions while accepting valid user-entered notices', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /Notices, Sources & Amendments/i }));

    // Test PII block
    fireEvent.change(screen.getByLabelText(/Notice title/i), { target: { value: 'New test notice' } });
    fireEvent.change(screen.getByLabelText(/Issuing authority/i), { target: { value: 'Test Authority' } });
    fireEvent.change(screen.getByLabelText(/Plain-language summary/i), {
      target: { value: 'Call +91 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Add Notice Locally/i }));
    expect(screen.getAllByText(/Sensitive personal data or credentials detected/i).length).toBeGreaterThan(0);

    // Test exact duplicate block
    fireEvent.change(screen.getByLabelText(/Plain-language summary/i), { target: { value: 'Clean text' } });
    fireEvent.change(screen.getByLabelText(/Notice reference/i), {
      target: { value: 'DEMO-SRA/PROJ-EAST/TR/2026/104' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Add Notice Locally/i }));
    expect(screen.getAllByText(/Duplicate blocked/i).length).toBeGreaterThan(0);

    // Valid new notice
    fireEvent.change(screen.getByLabelText(/Notice reference/i), {
      target: { value: 'DEMO-SRA/NEW/2026/888' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate & Add Notice Locally/i }));
    expect(screen.getAllByText(/New test notice/i).length).toBeGreaterThan(0);
  });

  it('keeps user-entered transit-rent logs visibly distinct from official records', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /Transit-Rent Ledger & Milestones/i }));

    fireEvent.change(screen.getByLabelText(/Payment month/i), { target: { value: '2027-02' } });
    fireEvent.change(screen.getByLabelText(/Personal note/i), { target: { value: 'Awaiting circular update' } });
    fireEvent.click(screen.getByRole('button', { name: /Save User-Entered Log/i }));

    expect(screen.getByText(/NOT official confirmation/i)).toBeTruthy();
    const row = screen.getByText('2027-02').closest('tr');
    expect(within(row).getByText(/User-entered \(not official\)/i)).toBeTruthy();
  });

  it('gates reviewer notes behind reviewer role and appends to audit history', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /Reviewer Notes & Audit History/i }));

    // Resident cannot append reviewer note
    fireEvent.change(screen.getByLabelText(/Reviewer note/i), { target: { value: 'Resident attempt' } });
    fireEvent.click(screen.getByRole('button', { name: /Append Reviewer Note/i }));
    expect(screen.getAllByText(/Only reviewers can add reviewer sign-off notes/i).length).toBeGreaterThan(0);

    // Switch local simulation role to reviewer
    fireEvent.change(screen.getByLabelText(/Role view/i), { target: { value: 'reviewer' } });
    fireEvent.change(screen.getByLabelText(/Reviewer note/i), { target: { value: 'Freshness checked' } });
    fireEvent.click(screen.getByRole('button', { name: /Append Reviewer Note/i }));
    expect(screen.getByText(/Reviewer note recorded in the auditable change history/i)).toBeTruthy();
    expect(screen.getAllByText(/Freshness checked/i).length).toBeGreaterThan(0);
  });

  it('handles jurisdiction empty filter, offline mode, error/retry, corrupted draft recovery, and language switching', () => {
    // Corrupted draft recovery
    window.localStorage.setItem('civic_slum_rehab_tracker_v1_default', '{bad-json');
    renderTracker({ forceOffline: true, initialError: 'Simulated fetch timeout' });

    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
    expect(screen.getByText(/Stored draft could not be read/i)).toBeTruthy();
    expect(screen.getByText(/Simulated fetch timeout/i)).toBeTruthy();

    // Switch language to Hindi
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('ट्रांजिट किराया');

    // Empty state on State layer (no sample record uses state)
    fireEvent.click(screen.getByRole('tab', { name: /2\./ }));
    fireEvent.click(screen.getByRole('button', { name: /State \(0\)/i }));
    expect(screen.getByRole('button', { name: /Show all jurisdictions/i })).toBeTruthy();
  });

  it('supports loading state and print action on the redacted summary tab', () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const { unmount } = renderTracker({ initialLoading: true });
    expect(screen.getByText(/Loading tracker records/i)).toBeTruthy();
    unmount();

    renderTracker({ initialRecords: SAMPLE_NOTICE_RECORDS });
    fireEvent.click(screen.getByRole('tab', { name: /Printable Summary & Export/i }));
    fireEvent.click(screen.getByRole('button', { name: /Print Redacted Summary/i }));
    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/Redacted printable summary preview/i).textContent).toContain(
      'DEMO-SRA/…/***04',
    );
  });
});
