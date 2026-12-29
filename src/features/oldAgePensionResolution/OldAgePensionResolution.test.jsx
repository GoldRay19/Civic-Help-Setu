// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OldAgePensionResolution from './OldAgePensionResolution.jsx';
import { clearWorkspaceState } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <OldAgePensionResolution {...props} />
    </MemoryRouter>
  );
}

describe('OldAgePensionResolution workspace', () => {
  beforeEach(() => {
    window.localStorage.clear();
    clearWorkspaceState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders safeguards, non-affiliation notice, and no-live-status disclaimer', () => {
    renderWorkspace();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Old Age Pension Life Certificate/i
    );
    expect(screen.getByText(/not affiliated with any government department/i)).toBeTruthy();
    expect(screen.getByText(/No live integration/i)).toBeTruthy();
    expect(screen.getByText(/Never enter Aadhaar numbers/i)).toBeTruthy();
  });

  it('updates jurisdiction routing and surfaces UP stale warning', () => {
    renderWorkspace();
    fireEvent.change(screen.getByLabelText(/State \/ UT/i), { target: { value: 'up' } });
    expect(screen.getByText(/Source verification warning/i)).toBeTruthy();
    expect(screen.getAllByText(/Vridhavastha Pension Yojana/i).length).toBeGreaterThan(0);

    fireEvent.change(screen.getByLabelText(/Pension Scheme/i), {
      target: { value: 'epfo_eps95' },
    });
    expect(screen.getAllByText(/Rolling 12-month validity/i).length).toBeGreaterThan(0);
  });

  it('supports keyboard tab navigation and bilingual toggle', () => {
    renderWorkspace();
    const firstTab = screen.getByRole('tab', { name: /1\. Route & Channels/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('tab', { name: /2\. Auth & Bank Fix/i }).getAttribute('aria-selected')
    ).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /2\. Auth & Bank Fix/i }), {
      key: 'End',
    });
    expect(
      screen.getByRole('tab', { name: /8\. Glossary/i }).getAttribute('aria-selected')
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी/i }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /वृद्धावस्था पेंशन जीवन प्रमाण पत्र/
    );
  });

  it('handles checklist toggling and draft redaction warning', () => {
    renderWorkspace({ initialTab: 'checklist' });
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1 of \d+ ready/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Brief non-sensitive summary/i), {
      target: { value: 'Aadhaar 1234 5678 9012 OTP 123456' },
    });
    expect(screen.getByText(/Sensitive data detected/i)).toBeTruthy();
    const preview = screen.getByLabelText(/Generated plain-text draft/i);
    expect(preview.value).not.toContain('1234 5678 9012');
    expect(preview.value).not.toContain('123456');
  });

  it('validates, saves, and removes local follow-up entries', () => {
    renderWorkspace({ initialTab: 'followup' });
    expect(screen.getByText(/No follow-up entries yet/i)).toBeTruthy();

    // Submit empty office to trigger validation error
    fireEvent.click(screen.getByRole('button', { name: /Add Follow-Up Entry/i }));
    expect(screen.getByText(/Please fix these fields/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Channel or office visited/i), {
      target: { value: 'Block Welfare Desk' },
    });
    fireEvent.change(screen.getByLabelText(/Outcome \/ note/i), {
      target: { value: 'Submitted form, phone 9876543210' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Follow-Up Entry/i }));
    expect(screen.getByText(/saved locally in this browser/i)).toBeTruthy();
    expect(screen.getByText(/Block Welfare Desk/i)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Delete follow-up entry/i }));
    expect(screen.getByText(/No follow-up entries yet/i)).toBeTruthy();
  });

  it('supports Admin Content Maintenance validation, local override, audit log, and restore', () => {
    renderWorkspace({ initialTab: 'admin' });
    expect(screen.getByText(/Local-only maintenance mode/i)).toBeTruthy();

    // Empty review note triggers validation error
    fireEvent.click(screen.getByRole('button', { name: /Save Local Override/i }));
    expect(screen.getByText(/Validation errors/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Verification status/i), {
      target: { value: 'verified' },
    });
    fireEvent.change(screen.getByLabelText(/Last verified date/i), {
      target: { value: '2026-12-29' },
    });
    fireEvent.change(screen.getByLabelText(/Review note/i), {
      target: { value: 'Verified live portal notice on Dec 29.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Local Override/i }));
    expect(screen.getByText(/Local source maintenance override applied/i)).toBeTruthy();
    expect(screen.getByText(/Local Maintenance Audit Log \(1\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Restore Base Catalog/i }));
    expect(screen.getByText(/No local maintenance edits yet/i)).toBeTruthy();
  });

  it('renders loading and error states with retry recovery', () => {
    const { unmount } = renderWorkspace({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading pension resolution guide/i)).toBeTruthy();
    unmount();

    renderWorkspace({ initialViewState: 'error' });
    expect(screen.getByText(/Unable to display workflow/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('heading', { name: /Jurisdiction & Issue Selector/i })).toBeTruthy();
  });
});
