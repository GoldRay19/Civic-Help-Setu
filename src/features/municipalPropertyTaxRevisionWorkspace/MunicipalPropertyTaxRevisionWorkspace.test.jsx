// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MunicipalPropertyTaxRevisionWorkspace from './MunicipalPropertyTaxRevisionWorkspace.jsx';
import { STORAGE_KEY, clearWorkspaceStorage } from './storage.js';
import { SCHEMA_VERSION } from './schema.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <MunicipalPropertyTaxRevisionWorkspace {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  clearWorkspaceStorage();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('MunicipalPropertyTaxRevisionWorkspace UI integration (#5800)', () => {
  it('renders plain-language overview, boundary notice, visual summaries, and Hindi switch', () => {
    renderWorkspace();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Municipal Property Tax Assessment Revision and Citizen Objection Evidence Workspace',
    );
    expect(screen.getByRole('note').textContent).toMatch(/NOT approve or reject objections/i);
    expect(screen.getByRole('img', { name: /Bar chart of record counts/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('नगरपालिका संपत्ति कर');
  });

  it('supports keyboard navigation across all 6 tabs with ArrowRight, ArrowLeft, Home, and End', () => {
    renderWorkspace();
    const firstTab = screen.getByRole('tab', { name: /1\. Overview & Boundaries/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. Record Index/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /2\. Record Index/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /6\. Sources & Glossary/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /6\. Sources & Glossary/i }), { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('filters strictly by municipality, displays empty/unavailable/conflict states, and paginates', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /2\. Record Index/i }));
    expect(screen.getByRole('navigation', { name: /Record index pagination/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Municipality \/ ULB/i), { target: { value: 'ulb-ka-bbmp' } });
    expect(screen.getByText(/Jurisdiction lock active/i)).toBeTruthy();
    expect(screen.getAllByText(/Conflicting disclosures detected/i).length).toBeGreaterThanOrEqual(1);

    fireEvent.change(screen.getByLabelText(/Search records/i), { target: { value: 'zzzz-no-such-notice' } });
    expect(screen.getByText(/No matching records found/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear Filters/i }));
    expect(screen.getByText(/Showing 4 of 10 matching record/i)).toBeTruthy();
  });

  it('walks through the 5-step objection workspace with validation and live PII redaction', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /3\. Objection Workspace/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save & Continue/i }));
    expect(screen.getByText(/Please review before continuing/i)).toBeTruthy();

    fireEvent.change(screen.getByRole('combobox', { name: /Municipal Authority/i }), { target: { value: 'ulb-dl-mcd' } });
    fireEvent.click(screen.getByLabelText(/does NOT submit objections/i));
    fireEvent.click(screen.getByRole('button', { name: /Save & Continue/i }));

    fireEvent.click(screen.getByLabelText(/Notice or official circular unavailable/i));
    fireEvent.click(screen.getByRole('button', { name: /Save & Continue/i }));

    fireEvent.click(screen.getByLabelText(/Notice Copy \(Required\)/i));
    fireEvent.click(screen.getByLabelText(/Objection Summary \(Required\)/i));
    fireEvent.click(screen.getByRole('button', { name: /Save & Continue/i }));

    fireEvent.change(screen.getByLabelText(/Plain-language objection grounds/i), {
      target: { value: 'My floor is residential self-occupied; contact 9876543210 UPIC12345678.' },
    });
    expect(screen.getByText(/Privacy guard active/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Save & Continue/i }));

    const preview = screen.getByLabelText(/Redacted objection evidence packet preview/i).textContent;
    expect(preview).not.toContain('9876543210');
    expect(preview).not.toContain('UPIC12345678');
    expect(preview).toContain('[REDACTED_PHONE]');
  });

  it('shows version comparison diff, non-live timeline, and role-aware admin review controls', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /4\. Notices & Timeline/i }));
    expect(screen.getByText(/Version comparison between MCD-REV-2025-01 and MCD-REV-2026-02/i)).toBeTruthy();
    expect(screen.getAllByText(/Public Log \(Not Live Gov Status\)/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /5\. Admin Review/i }));
    expect(screen.getByText(/Probable Duplicate/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Active view role/i), { target: { value: 'reviewer' } });
    const approveButtons = screen.getAllByRole('button', { name: /Approve Guidance/i });
    expect(approveButtons[0].disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/Active view role/i), { target: { value: 'admin' } });
    expect(screen.getAllByRole('button', { name: /Approve Guidance/i })[0].disabled).toBe(false);
    fireEvent.click(screen.getAllByRole('button', { name: /Approve Guidance/i })[0]);
    expect(screen.getAllByText(/approved_guidance/i).length).toBeGreaterThan(0);
  });

  it('supports interrupted-session recovery, Quick Clear, offline alert, and retry error recovery', async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        schemaVersion: SCHEMA_VERSION,
        language: 'en',
        saveLocallyOptIn: true,
        savedAt: '2026-12-29T10:00:00Z',
        draft: { authorityId: 'ulb-dl-mcd', activeStep: 2, checkedEvidenceIds: ['ev-notice-copy'] },
      }),
    );

    const failingThenOk = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce({});

    renderWorkspace({ initialOffline: true, dataLoader: failingThenOk });
    expect(screen.getByText(/Offline or limited connectivity detected/i)).toBeTruthy();
    expect(screen.getByText(/Interrupted session draft found/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry Connection/i }));
    await waitFor(() => {
      expect(screen.getByText(/Unable to refresh public records/i)).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /^Retry$/i }));
    await waitFor(() => {
      expect(screen.queryByText(/Unable to refresh public records/i)).toBeNull();
    });

    fireEvent.click(screen.getByRole('button', { name: /Quick Clear \/ Safe Exit/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
