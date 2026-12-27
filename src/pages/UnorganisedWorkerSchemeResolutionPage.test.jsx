// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { LanguageProvider } from '../context/LanguageContext';
import { LANGUAGE_KEY } from '../utils/languagePreference';
import { clearDraft, AUDIT_LOG_KEY, RULE_OVERRIDES_KEY } from '../features/unorganisedWorkerResolution/storage';
import UnorganisedWorkerSchemeResolutionPage from './UnorganisedWorkerSchemeResolutionPage';

const renderPage = (props = {}) => render(
  <LanguageProvider>
    <MemoryRouter>
      <UnorganisedWorkerSchemeResolutionPage {...props} />
    </MemoryRouter>
  </LanguageProvider>
);

beforeEach(() => {
  window.localStorage.clear();
  clearDraft();
});

afterEach(() => {
  cleanup();
  window.localStorage.removeItem(LANGUAGE_KEY);
  window.localStorage.removeItem(AUDIT_LOG_KEY);
  window.localStorage.removeItem(RULE_OVERRIDES_KEY);
  vi.restoreAllMocks();
});

describe('UnorganisedWorkerSchemeResolutionPage', () => {
  it('renders independent disclaimer, privacy warning, readiness check, and keyboard-accessible tabs', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: /Unorganised Worker Scheme Enrollment & Duplicate Profile Resolution/i })).toBeTruthy();
    expect(screen.getByText(/not a government authority/i)).toBeTruthy();
    expect(screen.getByText(/Never enter passwords, OTPs, full Aadhaar/i)).toBeTruthy();

    const firstTab = screen.getByRole('tab', { name: 'Overview & Readiness' });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Duplicate Resolver' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(document.activeElement, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Review & Audit Log' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.keyDown(document.activeElement, { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Overview & Readiness' }).getAttribute('aria-selected')).toBe('true');
  });

  it('supports loading, offline, error, and retry states', () => {
    const { rerender } = renderPage({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading published reference records/i)).toBeTruthy();

    cleanup();
    renderPage({ simulatedOffline: true });
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();

    cleanup();
    renderPage({ initialLoadState: 'error' });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    void rerender;
  });

  it('blocks sensitive data in duplicate profile snapshots and flags likely duplicates', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: 'Duplicate Resolver' }));

    fireEvent.change(screen.getByLabelText(/State \/ UT/i), { target: { value: 'Maharashtra' } });
    fireEvent.change(screen.getByLabelText(/Broad occupation/i), { target: { value: 'construction' } });
    fireEvent.change(screen.getByLabelText(/Last 4 chars of ref only/i), { target: { value: '123456789012' } });
    fireEvent.click(screen.getByRole('button', { name: /Add profile snapshot/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/last 4 characters/i);

    fireEvent.change(screen.getByLabelText(/Last 4 chars of ref only/i), { target: { value: '4821' } });
    fireEvent.change(screen.getByLabelText(/Snapshot label/i), { target: { value: 'Self registration' } });
    fireEvent.click(screen.getByRole('button', { name: /Add profile snapshot/i }));

    fireEvent.change(screen.getByLabelText(/Last 4 chars of ref only/i), { target: { value: '4821' } });
    fireEvent.change(screen.getByLabelText(/Snapshot label/i), { target: { value: 'CSC visit' } });
    fireEvent.click(screen.getByRole('button', { name: /Add profile snapshot/i }));

    expect(screen.getByText(/Self registration ↔ CSC visit/i)).toBeTruthy();
    expect(screen.getByText(/Do not create a third entry/i)).toBeTruthy();
  });

  it('separates user-entered chronology notes from official status and saves/recovers drafts', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: 'Checklist & Chronology' }));

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByRole('progressbar', { name: /Evidence checklist progress/i }).getAttribute('aria-valuenow')).not.toBe('0');

    fireEvent.change(screen.getByLabelText(/Short milestone title/i), { target: { value: 'Called helpdesk' } });
    fireEvent.change(screen.getByLabelText(/Details \(non-sensitive only\)/i), { target: { value: 'Ignore 9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /Add user-entered note/i }));
    expect(screen.getAllByText(/User-entered note — NOT official case status/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/9876543210/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Save draft locally/i }));
    fireEvent.click(screen.getByRole('button', { name: /Recover draft/i }));
    expect(screen.getByText(/Saved draft recovered locally/i)).toBeTruthy();
  });

  it('filters sources strictly by jurisdiction and labels stale/conflicting/unavailable records', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: 'Service Centres & Sources' }));

    const filterGroup = screen.getByRole('group', { name: /Filter sources by jurisdiction tier/i });
    fireEvent.click(within(filterGroup).getByRole('button', { name: 'District' }));
    expect(screen.getByText(/District Labour Office/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable locally/i)).toBeTruthy();

    fireEvent.click(within(filterGroup).getByRole('button', { name: 'All tiers (13)' }));
    expect(screen.getByText(/Stale — review overdue/i)).toBeTruthy();
    expect(screen.getByText(/Conflicting sources — flagged/i)).toBeTruthy();
    expect(screen.getByText(/Superseded — historical version/i)).toBeTruthy();
    expect(screen.getByText(/Incomplete record — review needed/i)).toBeTruthy();
  });

  it('enforces citizen vs reviewer permissions and records redacted audit log entries', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: 'Review & Audit Log' }));

    fireEvent.change(screen.getByLabelText(/Reviewer note/i), { target: { value: 'Flagging source conflict 9876543210' } });
    fireEvent.click(screen.getByRole('button', { name: /Test permission/i }));
    expect(screen.getByText(/Permission denied/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Active view role/i), { target: { value: 'reviewer' } });
    fireEvent.click(screen.getByRole('button', { name: /Save review entry/i }));
    expect(screen.getByText(/sensitive value\(s\) were automatically redacted/i)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();
  });

  it('renders Hindi copy when language preference is hi', () => {
    window.localStorage.setItem(LANGUAGE_KEY, 'hi');
    renderPage();
    expect(screen.getByRole('heading', { name: /असंगठित श्रमिक योजना पंजीकरण और डुप्लिकेट प्रोफ़ाइल समाधान/i })).toBeTruthy();
  });
});
