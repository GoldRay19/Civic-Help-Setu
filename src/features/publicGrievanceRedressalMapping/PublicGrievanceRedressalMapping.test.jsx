// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import PublicGrievanceRedressalMapping from './PublicGrievanceRedressalMapping.jsx';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <PublicGrievanceRedressalMapping {...props} />
    </MemoryRouter>,
  );
}

describe('PublicGrievanceRedressalMapping UI (#7307)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows independent disclaimer, emergency links, and routes a complaint end-to-end', () => {
    renderWorkspace();
    expect(screen.getByRole('note', { name: /Independent platform disclaimer/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /112 Emergency/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Find Department & Escalation Route/i }));
    const resultPanel = screen.getByRole('tabpanel');
    expect(within(resultPanel).getByRole('heading', { name: /Matched Department & Escalation Plan/i })).toBeTruthy();
    expect(within(resultPanel).getAllByText(/Municipal Water Supply Department/i).length).toBeGreaterThanOrEqual(1);
    expect(within(resultPanel).getByText(/Multi-Tier Escalation Ladder/i)).toBeTruthy();
  });

  it('blocks empty category submission with inline validation error', () => {
    renderWorkspace();
    const activePanel = screen.getByRole('tabpanel');
    fireEvent.change(within(activePanel).getByLabelText(/Complaint category/i), { target: { value: '' } });
    fireEvent.click(within(activePanel).getByRole('button', { name: /Find Department & Escalation Route/i }));
    expect(within(activePanel).getByText(/Select a complaint category/i)).toBeTruthy();
  });

  it('shows unsupported routing prevention for private disputes', () => {
    renderWorkspace();
    const activePanel = screen.getByRole('tabpanel');
    fireEvent.change(within(activePanel).getByLabelText(/Complaint category/i), {
      target: { value: 'private_neighbor_dispute' },
    });
    fireEvent.click(within(activePanel).getByRole('button', { name: /Find Department & Escalation Route/i }));
    expect(screen.getByRole('heading', { name: /Unsupported Routing Prevented/i })).toBeTruthy();
    expect(screen.getByRole('link', { name: /Open Official Referral Portal/i })).toBeTruthy();
  });

  it('supports keyboard arrow navigation across tabs', () => {
    renderWorkspace();
    const firstTab = screen.getByRole('tab', { name: /1\. Classify & Route/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /2\. Escalation Plan/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /2\. Escalation Plan/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /Admin Maintenance/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('adds and removes follow-up entries and filters official sources', () => {
    renderWorkspace({ initialTab: 'checklist' });
    fireEvent.change(screen.getByLabelText(/Follow-up milestone title/i), {
      target: { value: 'Filed water complaint online' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Follow-Up Entry/i }));
    expect(screen.getByText('Filed water complaint online')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Remove follow-up Filed water complaint online/i }));
    expect(screen.queryByText('Filed water complaint online')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /4\. Official Sources/i }));
    fireEvent.change(screen.getByLabelText(/Filter by verification status/i), {
      target: { value: 'unavailable' },
    });
    expect(screen.getByText(/No sources match this filter/i)).toBeTruthy();
  });

  it('updates versioned mapping rules in admin sandbox and rolls back', () => {
    renderWorkspace({ initialTab: 'admin' });
    fireEvent.change(screen.getByLabelText(/Change Reason/i), {
      target: { value: 'Verified Karnataka portal update against Janaspandana.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Versioned Rule/i }));
    expect(screen.getByText(/Published local version v2\.2\.0/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Rollback to v2\.1\.0/i }));
    expect(screen.getByText(/Rolled back active mapping to v2\.1\.0/i)).toBeTruthy();
  });

  it('renders loading and error retry states cleanly', () => {
    const { unmount } = renderWorkspace({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading Grievance Routing Engine/i)).toBeTruthy();
    unmount();

    renderWorkspace({ initialViewState: 'error' });
    expect(screen.getByText(/Unable to load jurisdiction mapping/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Public Grievance Redressal Escalation/i)).toBeTruthy();
  });
});
