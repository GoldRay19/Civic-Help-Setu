// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import RailwayStationFacilityTracker from './RailwayStationFacilityTracker.jsx';
import { clearTrackerStorage } from './storage.js';

beforeEach(() => {
  clearTrackerStorage();
});

afterEach(() => {
  cleanup();
  clearTrackerStorage();
});

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <RailwayStationFacilityTracker {...props} />
    </MemoryRouter>,
  );
}

describe('RailwayStationFacilityTracker integration & accessibility', () => {
  it('renders single heading, independent disclaimer, related tool links, and verified/flagged badges', () => {
    renderWorkspace();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/not a government authority/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Divyangjan Assistance/i }).getAttribute('href')).toBe(
      '/railway-divyangjan-assistance',
    );
    expect(screen.getByRole('link', { name: /Parcel Complaint Channel/i }).getAttribute('href')).toBe(
      '/learn/railway-parcel-complaint-channel',
    );
    expect(screen.getByText(/RailMadad Station Lift & Escalator Complaint Channel/i)).toBeTruthy();
    expect(screen.getByText(/General guidance \(not a rule\)/i)).toBeTruthy();
  });

  it('supports keyboard arrow navigation between tabs', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    const firstTab = screen.getByRole('tab', { name: /Facility Directory/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    const secondTab = screen.getByRole('tab', { name: /Guided Journey/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(secondTab);
    await user.keyboard('{End}');
    expect(screen.getByRole('tab', { name: /Glossary & Boundaries/i }).getAttribute('aria-selected')).toBe('true');
    await user.keyboard('{Home}');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });

  it('handles empty filter state and clearing filters', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    const search = screen.getByLabelText(/Search references/i);
    await user.type(search, 'zzznonexistentrecord');
    expect(screen.getByText(/No matching facility records/i)).toBeTruthy();
    await user.click(screen.getAllByRole('button', { name: /Clear filters/i })[0]);
    expect(screen.getByText(/RailMadad Station Lift & Escalator Complaint Channel/i)).toBeTruthy();
  });

  it('validates draft, detects sensitive values, updates checklist progress, and persists across reload', async () => {
    const user = userEvent.setup();
    const { unmount } = renderWorkspace();
    await user.click(screen.getByRole('tab', { name: /Guided Journey/i }));

    await user.click(screen.getByRole('button', { name: /Save draft snapshot/i }));
    expect(screen.getByText(/Enter the station name/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/Station name or public code/i), 'Sample Junction');
    await user.type(
      screen.getByLabelText(/Factual issue summary/i),
      'Platform 2 lift closed OTP 482910',
    );
    expect(screen.getByText(/Sensitive data warning/i)).toBeTruthy();

    await user.click(screen.getByLabelText(/Station name and operator confirmed/i));
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('17');

    await user.click(screen.getByRole('button', { name: /Save draft snapshot/i }));
    expect(screen.getByText(/Draft snapshot saved locally/i)).toBeTruthy();

    unmount();
    renderWorkspace();
    await user.click(screen.getByRole('tab', { name: /Guided Journey/i }));
    expect(screen.getByLabelText(/Station name or public code/i).value).toBe('Sample Junction');
  });

  it('labels user-entered chronology notes clearly as NOT official status', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    await user.click(screen.getByRole('tab', { name: /Evidence Chronology/i }));
    await user.type(screen.getByLabelText(/Station name \*/i), 'Demo Station');
    await user.type(
      screen.getByLabelText(/Observation note \*/i),
      'Drinking water tap dry on platform 3 email user@example.com',
    );
    await user.click(screen.getByRole('button', { name: /Add user-entered note/i }));
    expect(screen.getByText(/User-Entered Note \(Not Official Status\)/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED_EMAIL\]/)).toBeTruthy();
  });

  it('gates reviewer controls by role and logs audit history', async () => {
    const user = userEvent.setup();
    renderWorkspace();
    await user.click(screen.getByRole('tab', { name: /Review & Audit/i }));
    expect(screen.getByText(/Read-only in/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/Workspace view/i), 'reviewer');
    await user.type(
      screen.getByLabelText(/Reviewer note/i),
      'Confirmed official HTTPS link still reachable',
    );
    await user.click(screen.getByRole('button', { name: /Save reviewer note/i }));
    expect(screen.getByText(/Reviewer note recorded in audit history/i)).toBeTruthy();
    expect(screen.getByText(/Confirmed official HTTPS link still reachable/i)).toBeTruthy();
  });

  it('renders loading, error, and retry states properly', async () => {
    const user = userEvent.setup();
    const { rerender } = renderWorkspace({ initialLoading: true });
    expect(screen.getByText(/Loading facility references/i)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <RailwayStationFacilityTracker initialError="Simulated fetch failure" />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Unable to display records/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Retry loading/i }));
    expect(screen.getByText(/Loading facility references/i)).toBeTruthy();
  });
});
