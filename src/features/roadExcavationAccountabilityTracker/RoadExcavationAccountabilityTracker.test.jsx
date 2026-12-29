// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import RoadExcavationAccountabilityTracker from './RoadExcavationAccountabilityTracker.jsx';
import { clearTrackerState } from './storage.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearTrackerState();
});

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <RoadExcavationAccountabilityTracker {...props} />
    </MemoryRouter>,
  );
}

describe('RoadExcavationAccountabilityTracker', () => {
  it('renders disclaimer, routing plan, and switches language to Hindi', () => {
    renderTracker();
    expect(
      screen.getByText(/Not an official permit portal or determination/i),
    ).toBeTruthy();
    expect(screen.getByText(/Explainable Routing Result/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(
      screen.getByText(/यह आधिकारिक परमिट पोर्टल या निर्णय नहीं है/),
    ).toBeTruthy();
  });

  it('supports keyboard navigation across ARIA tabs', () => {
    renderTracker();
    const firstTab = screen.getByRole('tab', { name: /1\. Routing & Stages/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });

    const secondTab = screen.getByRole('tab', { name: /2\. Permits vs Reports/i });
    expect(secondTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Official \/ Demo Permit Records/i)).toBeTruthy();
    expect(screen.getByText(/User-Submitted \/ Unverified Reports/i)).toBeTruthy();
  });

  it('shows empty state when record filter matches nothing and resets cleanly', () => {
    renderTracker({ initialTab: 'records' });
    const search = screen.getByLabelText(/Search permit ref/i);
    fireEvent.change(search, { target: { value: 'NO-MATCH-XYZ-999' } });
    expect(screen.getByText(/No records match your current filter/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getAllByText(/DEMO-BMC-TR-2026-104/).length).toBe(2);
  });

  it('adds a local unverified field report with automatic PII redaction', () => {
    renderTracker({ initialTab: 'log' });
    fireEvent.change(screen.getByLabelText(/Masked permit \/ ward label/i), {
      target: { value: 'RD-W99-XX12' },
    });
    fireEvent.change(screen.getByLabelText(/Observation summary/i), {
      target: { value: 'Open patch; contact 9876543210 or test@example.com' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Save Unverified Report Locally/i }),
    );

    expect(
      screen.getByText(/Sensitive personal data was automatically redacted/i),
    ).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-EMAIL\]/)).toBeTruthy();
  });

  it('records a conflict review transition into the hash-chained audit history', () => {
    renderTracker({ initialTab: 'conflicts' });
    fireEvent.change(screen.getByLabelText(/Review note/i), {
      target: { value: 'Needs official municipal portal verification.' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Append Hash-Chained Audit Entry/i }),
    );

    expect(
      screen.getByText(/Audit entry appended and hash chain verified/i),
    ).toBeTruthy();
    expect(screen.getByText(/Audit chain intact \(1\)/i)).toBeTruthy();
  });

  it('renders loading, offline, and recoverable error states', () => {
    const { unmount } = renderTracker({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading accountability workspace/i)).toBeTruthy();
    unmount();

    renderTracker({ simulateOffline: true, simulateLoadError: true });
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();
    expect(screen.getByText(/Unable to initialize tracker workspace/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Explainable Routing Result/i)).toBeTruthy();
  });

  it('displays official sources with dates, freshness badges, and external disclosure', () => {
    renderTracker({ initialTab: 'sources' });
    expect(screen.getByText(/2023-05-18/)).toBeTruthy();
    expect(screen.getAllByText(/\(leaves Civic Help Setu\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/unsupported/i).length).toBeGreaterThanOrEqual(1);
  });
});
