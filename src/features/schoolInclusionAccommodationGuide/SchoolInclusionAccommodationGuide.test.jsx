// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SchoolInclusionAccommodationGuide from './SchoolInclusionAccommodationGuide.jsx';
import { clearAllLocalWorkspaceData } from './storage.js';

afterEach(() => {
  cleanup();
  clearAllLocalWorkspaceData();
});

function renderGuide(props = {}) {
  return render(
    <MemoryRouter>
      <SchoolInclusionAccommodationGuide {...props} />
    </MemoryRouter>,
  );
}

describe('SchoolInclusionAccommodationGuide UI', () => {
  it('supports keyboard navigation across workflow tabs and language toggle', () => {
    renderGuide();
    const routingTab = screen.getByRole('tab', { name: /1\. Route & Rules/i });
    routingTab.focus();
    fireEvent.keyDown(routingTab, { key: 'ArrowRight' });
    const materialsTab = screen.getByRole('tab', { name: /2\. Checklist & Materials/i });
    expect(materialsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /हिंदी में देखें/i }));
    expect(screen.getByText(/स्कूल समावेशन और उचित समायोजन अनुरोध मार्गदर्शिका/i)).toBeTruthy();
  });

  it('branches routing warnings for stale state, missing CISCE circular, and safety risk', () => {
    renderGuide();
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), { target: { value: 'UP' } });
    fireEvent.change(screen.getByLabelText(/School System \/ Board/i), { target: { value: 'cisce' } });
    fireEvent.change(screen.getByLabelText(/Urgency \/ Situation/i), {
      target: { value: 'safety_or_harassment_risk' },
    });

    expect(screen.getAllByText(/Uttar Pradesh/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/CISCE latest CWSN circular link is marked MISSING/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/SAFETY NOTICE/i)).toBeTruthy();
  });

  it('updates checklist progress, validates and saves redacted follow-ups', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /2\. Checklist & Materials/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1\//)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /3\. Draft & Follow-Up Log/i }));
    // Submit empty summary to verify validation
    fireEvent.click(screen.getByRole('button', { name: /Save follow-up locally/i }));
    expect(screen.getByText(/at least 5 characters/i)).toBeTruthy();

    // Fill with sensitive phone to verify automatic redaction warning and save
    fireEvent.change(screen.getByLabelText(/Non-sensitive summary/i), {
      target: { value: 'Submitted written request; contact 9876543210.' },
    });
    expect(screen.getByText(/Sensitive Pattern Detected/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Save follow-up locally/i }));
    expect(screen.getAllByText(/automatic privacy redaction/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/9876543210/)).toBeNull();
  });

  it('filters official sources and shows empty state with reset action', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /5\. Official Sources & Freshness/i }));
    fireEvent.change(screen.getByLabelText(/Filter by verification status/i), {
      target: { value: 'expired' },
    });
    fireEvent.change(screen.getByLabelText(/Filter by guidance layer/i), {
      target: { value: 'local_implementation' },
    });
    expect(screen.getByText(/No sources match your filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getAllByText(/RPwD Act, 2016/i).length).toBeGreaterThan(0);
  });

  it('connects citizen gap report to Local Admin Maintenance console and supports overrides', () => {
    renderGuide();
    fireEvent.click(screen.getByRole('tab', { name: /6\. Report Data Gap/i }));
    fireEvent.change(screen.getByLabelText(/What changed or is missing/i), {
      target: { value: 'New annual board notification link published on official portal.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save sanitized report/i }));
    expect(screen.getByText(/GitHub Issue Draft/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Local Admin Maintenance/i }));
    expect(screen.getByText(/Browser Simulation Only/i)).toBeTruthy();
    expect(screen.getByText(/New annual board notification link published/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Approve \(local\)/i }));
    expect(screen.getByText('approved_local')).toBeTruthy();

    // Verify admin validation rejects missing rationale note for non-verified status
    fireEvent.change(screen.getByLabelText(/Verification status/i), { target: { value: 'conflicting' } });
    fireEvent.change(screen.getByLabelText(/Verification \/ rationale note/i), { target: { value: 'no' } });
    fireEvent.click(screen.getByRole('button', { name: /Apply local update/i }));
    expect(screen.getByText(/at least 8 characters/i)).toBeTruthy();
  });

  it('renders loading and error recovery states properly', () => {
    const { unmount } = renderGuide({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading inclusion workflow/i)).toBeTruthy();
    unmount();

    renderGuide({ initialLoadState: 'error' });
    expect(screen.getByText(/Unable to load local catalog snapshot/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reload baseline catalog/i }));
    expect(screen.getByRole('heading', { name: /Jurisdiction-Aware Routing/i })).toBeTruthy();
  });
});
