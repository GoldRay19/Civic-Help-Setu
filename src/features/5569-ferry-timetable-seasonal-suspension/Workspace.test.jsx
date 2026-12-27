// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Workspace from './Workspace.jsx';
import PublicFerryDisruptionBoardPage from '../../pages/PublicFerryDisruptionBoardPage.jsx';
import { clearWorkspaceState } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <Workspace {...props} />
    </MemoryRouter>,
  );
}

describe('Ferry Safety Notice & Seasonal Timetable Verification Workspace (#6106)', () => {
  beforeEach(() => {
    clearWorkspaceState();
  });

  afterEach(() => {
    clearWorkspaceState();
    vi.restoreAllMocks();
  });

  it('supports keyboard tab navigation and renders routes, notices, jurisdictions, and glossary', () => {
    renderWorkspace();

    const routesTab = screen.getByRole('tab', { name: /Routes & Timetables/i });
    routesTab.focus();
    fireEvent.keyDown(routesTab, { key: 'ArrowRight' });

    const noticesTab = screen.getByRole('tab', { name: /Safety Notices & Versions/i });
    expect(noticesTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Duplicate & conflict detection/i)).toBeTruthy();
    expect(screen.getByText(/Coastal route revision chain/i)).toBeTruthy();

    fireEvent.keyDown(noticesTab, { key: 'ArrowRight' });
    const jurisdictionTab = screen.getByRole('tab', { name: /Jurisdiction Rules/i });
    expect(jurisdictionTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/National tier/i)).toBeTruthy();
    expect(screen.getByText(/Municipal \/ Local Body tier/i)).toBeTruthy();

    fireEvent.keyDown(jurisdictionTab, { key: 'End' });
    const glossaryTab = screen.getByRole('tab', { name: /Glossary & Sources/i });
    expect(glossaryTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Fair-weather crossing/i)).toBeTruthy();
    expect(screen.getByText(/Inland Waterways Authority of India/i)).toBeTruthy();
  });

  it('shows empty state when filters match nothing and clears filters cleanly', () => {
    renderWorkspace();

    const search = screen.getByPlaceholderText(/Terminal, operator, or notice/i);
    fireEvent.change(search, { target: { value: 'zzzz-no-such-route' } });

    expect(screen.getByText(/No records match your current filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getAllByText(/Harbour Point ↔ East Cove Passenger Ferry/i).length).toBeGreaterThanOrEqual(1);
  });

  it('renders loading, offline, and error retry states properly', () => {
    const onRetryFeed = vi.fn();
    renderWorkspace({ initialLoading: true, initialOffline: true, initialError: 'down', onRetryFeed });

    expect(screen.getByText(/Loading ferry verification catalog/i)).toBeTruthy();
    expect(screen.getByText(/Offline mode:/i)).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Unable to load the verification feed');

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(onRetryFeed).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Ferry routes, seasonal schedules & accessibility/i)).toBeTruthy();
  });

  it('saves user notes strictly as unverified and redacts sensitive data', () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole('tab', { name: /Guided Journey & Checklist/i }));
    fireEvent.click(screen.getByLabelText(/Confirm ferry route and both terminal names/i));

    fireEvent.change(screen.getByPlaceholderText(/e\.g\. Jetty A/i), {
      target: { value: 'Harbour Point' },
    });
    fireEvent.change(screen.getByPlaceholderText(/Do not include phone numbers/i), {
      target: { value: 'Checked board, ignore OTP 654321 and email a@b.com' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save personal note/i }));

    expect(screen.getByText(/User-entered note \(unverified\)/i)).toBeTruthy();
    expect(screen.getAllByText(/\[REDACTED_EMAIL\]/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/654321/)).toBeNull();
  });

  it('switches language to Hindi cleanly for multilingual readiness', () => {
    renderWorkspace();

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('सार्वजनिक फेरी सेवा');
  });

  it('enforces permission boundary in reviewer desk until preview mode is switched', () => {
    renderWorkspace();

    fireEvent.click(screen.getByRole('tab', { name: /Review & Audit Desk/i }));
    expect(screen.getByText(/Permission boundary:/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Save reviewer note/i }).hasAttribute('disabled')).toBe(true);

    fireEvent.change(screen.getByLabelText(/Preview mode/i), { target: { value: 'reviewer' } });
    expect(screen.getByRole('button', { name: /Save reviewer note/i }).hasAttribute('disabled')).toBe(false);

    fireEvent.change(screen.getByPlaceholderText(/Document source check outcome/i), {
      target: { value: 'Verified date against official state notice.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save reviewer note/i }));
    expect(screen.getByText(/Reviewer note recorded in local audit preview/i)).toBeTruthy();
  });

  it('links from the existing navbar-listed Public Ferry Disruption Board page', () => {
    render(
      <MemoryRouter>
        <PublicFerryDisruptionBoardPage />
      </MemoryRouter>,
    );
    const link = screen.getByRole('link', {
      name: /Open Safety Notice & Seasonal Timetable Verification/i,
    });
    expect(link.getAttribute('href')).toBe('/learn/ferry-timetable-seasonal-suspension');
  });
});
