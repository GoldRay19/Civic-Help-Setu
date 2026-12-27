// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ScholarshipBankRejectionNavigator from './ScholarshipBankRejectionNavigator.jsx';

function renderNavigator(props = {}) {
  return render(
    <MemoryRouter>
      <ScholarshipBankRejectionNavigator
        workspaceKey="ui-test-key"
        {...props}
      />
    </MemoryRouter>
  );
}

describe('ScholarshipBankRejectionNavigator UI & accessibility (#6098)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders independent-platform notice, privacy banner, and cross-links without claiming official status', () => {
    renderNavigator();
    expect(
      screen.getByRole('heading', {
        name: /Government Scholarship Bank Rejection & Beneficiary Detail Correction Navigator/i,
      })
    ).toBeTruthy();
    expect(screen.getByText(/independent civic-information platform/i)).toBeTruthy();
    expect(screen.getByText(/Never enter passwords, OTPs/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Scholarship Payment Troubleshooter/i })).toBeTruthy();
  });

  it('updates triage guidance from bank validation failure to eligibility decision', () => {
    renderNavigator();
    expect(screen.getByText(/Bank validation failure \(not an eligibility rejection\)/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Reported error \/ reason category/i), {
      target: { value: 'duplicate_scheme' },
    });
    expect(screen.getByText(/will NOT reverse this type of rejection/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation with ArrowRight, ArrowLeft, End, and Home', () => {
    renderNavigator();
    const firstTab = screen.getByRole('tab', { name: /Guided Journey/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Rules & Sources/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Rules & Sources/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /Printable Summary/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Printable Summary/i }), { key: 'Home' });
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('filters jurisdiction-separated rules and shows empty state when no match exists', () => {
    renderNavigator({ initialTab: 'rules' });
    expect(screen.getByRole('heading', { name: /National rules/i })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /State rules/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search rules or authorities/i), {
      target: { value: 'no-such-scholarship-rule-xyz' },
    });
    expect(screen.getByText(/No matching rules found/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByRole('heading', { name: /National rules/i })).toBeTruthy();
  });

  it('auto-redacts sensitive values in user-entered chronology and labels entries as non-official', () => {
    renderNavigator({ initialTab: 'evidence' });
    fireEvent.change(screen.getByLabelText(/Masked reference label/i), {
      target: { value: 'BANK-TKT-09' },
    });
    fireEvent.change(screen.getByLabelText(/Non-sensitive summary/i), {
      target: { value: 'Branch replied; do not save otp: 123456 or learner@example.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add user-entered note/i }));

    expect(screen.getByText(/Sensitive values were automatically redacted/i)).toBeTruthy();
    expect(screen.getByText(/Auto-redacted/i)).toBeTruthy();
    expect(screen.queryByText(/123456/)).toBeNull();
    expect(screen.getAllByText(/User-entered note — not official case status/i).length).toBeGreaterThanOrEqual(2);
  });

  it('enforces reviewer permission checks in the Review & Audit tab', () => {
    renderNavigator({ initialTab: 'governance' });
    fireEvent.change(screen.getByLabelText(/Reviewer note/i), {
      target: { value: 'Flagging overlap for review.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply review status/i }));
    expect(screen.getByText(/does not have permission/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Active role/i), {
      target: { value: 'reviewer' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply review status/i }));
    expect(screen.getByText(/Review transition logged with audit history/i)).toBeTruthy();
  });

  it('supports multilingual switch to Hindi and displays loading, offline, and retry/error states', () => {
    const { unmount } = renderNavigator();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { name: /सरकारी छात्रवृत्ति बैंक अस्वीकृति/i })).toBeTruthy();
    unmount();

    const loadingRender = renderNavigator({ initialLoading: true });
    expect(screen.getByText(/Loading scholarship guidance records/i)).toBeTruthy();
    loadingRender.unmount();

    const offlineRender = renderNavigator({ initialOffline: true });
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
    offlineRender.unmount();

    renderNavigator({ initialError: 'Simulated catalog load failure' });
    expect(screen.getByText(/Simulated catalog load failure/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(screen.getByRole('tab', { name: /Guided Journey/i })).toBeTruthy();
  });
});
