// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ConstructionWorkerBenefitApplicationTracker from './ConstructionWorkerBenefitApplicationTracker.jsx';
import { clearTrackerState } from './storage.js';

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <ConstructionWorkerBenefitApplicationTracker {...props} />
    </MemoryRouter>
  );
}

describe('ConstructionWorkerBenefitApplicationTracker UI', () => {
  beforeEach(() => {
    clearTrackerState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders safeguard banner, title, and all 7 accessible workflow tabs', () => {
    renderTracker();
    expect(
      screen.getByRole('heading', { name: /Construction Worker Welfare Board Benefit Application Tracker/i })
    ).toBeTruthy();
    expect(screen.getByText(/not affiliated with any central or state Construction Worker Welfare Board/i)).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(7);
  });

  it('renders loading and error/retry states cleanly', () => {
    const { unmount } = renderTracker({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading BOCW Benefit Tracker/i)).toBeTruthy();
    unmount();

    renderTracker({ initialViewState: 'error' });
    expect(screen.getByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry Workspace/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('shows validation errors on invalid eligibility inputs and switches benefit/jurisdiction rules', () => {
    renderTracker();
    fireEvent.change(screen.getByLabelText(/State \/ UT Welfare Board/i), {
      target: { value: 'uttar_pradesh' },
    });
    expect(screen.getByText(/Source freshness notice \(UPBOCW\)/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Benefit or Workflow Type/i), {
      target: { value: 'accident' },
    });
    expect(screen.getByText(/Emergency medical care comes first/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Age \(years, optional\)/i), {
      target: { value: '12' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Check Guidance/i }));
    expect(screen.getByText(/whole-number age between 14 and 100/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation and switches language to Hindi', () => {
    renderTracker();
    const firstTab = screen.getByRole('tab', { name: /1\. Eligibility/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('heading', { name: /Document Matrix/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/निर्माण श्रमिक कल्याण बोर्ड लाभ आवेदन ट्रैकर/i)).toBeTruthy();
  });

  it('validates, saves with redaction notice, updates stage, and deletes a local tracker entry', () => {
    renderTracker({ initialTab: 'tracker' });
    expect(screen.getByText(/No local tracker entries yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Add Tracker Entry/i }));
    expect(screen.getByText(/at least 3 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Short Non-Personal Label/i), {
      target: { value: 'Renewal 2026' },
    });
    fireEvent.change(screen.getByLabelText(/Notes/i), {
      target: { value: 'Call 9876543210 if office asks' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add Tracker Entry/i }));

    expect(screen.getByText(/Entry saved locally\. Sensitive identifiers/i)).toBeTruthy();
    expect(screen.getByText('Renewal 2026')).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Delete Entry/i }));
    expect(screen.getByText(/No local tracker entries yet/i)).toBeTruthy();
  });

  it('filters official sources and displays transparent edge-case states', () => {
    renderTracker({ initialTab: 'sources' });
    fireEvent.click(screen.getByRole('button', { name: /Needs Review \/ Edge Cases/i }));
    expect(screen.getByText(/Conflicting district notice/i)).toBeTruthy();
    expect(screen.getByText(/Expired special COVID-era relief/i)).toBeTruthy();
    expect(screen.getByText(/Offline\/unavailable state circular PDF link/i)).toBeTruthy();
  });
});
