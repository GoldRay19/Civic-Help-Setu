// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WildlifeConflictCompensationTracker from './WildlifeConflictCompensationTracker.jsx';
import { clearTrackerState } from './storage.js';

beforeEach(() => {
  window.localStorage.clear();
  clearTrackerState();
});

afterEach(() => {
  cleanup();
});

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <WildlifeConflictCompensationTracker {...props} />
    </MemoryRouter>
  );
}

describe('WildlifeConflictCompensationTracker UI', () => {
  it('renders scope disclaimer, life-safety notice, official links, and provenance at point of use', () => {
    renderTracker();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Wildlife Conflict Compensation Claim and Forest Department Response Tracker/i
    );
    expect(screen.getByText(/NOT a government service/i)).toBeTruthy();
    expect(screen.getByText(/Never approach, chase, feed, trap, or harm wildlife/i)).toBeTruthy();
    expect(screen.getByText(/Central, State, District & Local-Body Responsibilities/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /mahaforest\.gov\.in/i })).toBeTruthy();
    expect(screen.getByText(/MH-HWC-2026\.12/i)).toBeTruthy();
  });

  it('updates routing warnings and official links when jurisdiction changes', () => {
    renderTracker();
    fireEvent.change(screen.getByLabelText(/State \/ UT/i), {
      target: { value: 'odisha' },
    });
    expect(screen.getByText(/flagged unavailable/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: /forest\.odisha\.gov\.in/i })).toBeTruthy();
  });

  it('supports keyboard tab navigation (ArrowRight, End, Home)', () => {
    renderTracker();
    const tabs = screen.getAllByRole('tab');
    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[4].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[4], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('validates and saves redacted local claim drafts and persists checklist ticks', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /2\. Documents & Draft/i }));

    // Validation failure without note/consent
    fireEvent.click(screen.getByRole('button', { name: /Save redacted local draft/i }));
    expect(screen.getByText(/Add a short factual note/i)).toBeTruthy();
    expect(screen.getByText(/Confirm you have omitted Aadhaar/i)).toBeTruthy();

    // Check first checklist item
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/Progress: 1\//i)).toBeTruthy();

    // Fill note with sensitive PII to verify automatic redaction
    fireEvent.change(screen.getByLabelText(/Factual note/i), {
      target: { value: 'Visited office, phone 9876543210, Aadhaar 1234 5678 9012' },
    });
    const privacyCheckbox = screen.getByRole('checkbox', {
      name: /I confirm this note is saved locally only/i,
    });
    fireEvent.click(privacyCheckbox);
    fireEvent.click(screen.getByRole('button', { name: /Save redacted local draft/i }));

    expect(screen.getAllByText(/local_draft_unverified/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.queryByText(/1234 5678 9012/)).toBeNull();
  });

  it('filters tracker records and displays empty state with reset action', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /3\. Response Tracker/i }));
    expect(screen.getAllByText(/illustrative_demo/i).length).toBeGreaterThanOrEqual(5);

    fireEvent.change(screen.getByLabelText(/Search records/i), {
      target: { value: 'definitely-no-match-999' },
    });
    expect(screen.getByText(/No records match your filters/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Matching records \(7\)/i)).toBeTruthy();
  });

  it('validates source correction form and saves unsubmitted local draft', () => {
    renderTracker();
    fireEvent.click(screen.getByRole('tab', { name: /4\. Stages, Escalation & Sources/i }));

    fireEvent.change(screen.getByLabelText(/Source or rule title/i), {
      target: { value: 'Odisha Wildlife Portal' },
    });
    fireEvent.change(screen.getByLabelText(/Official https:\/\/ source URL/i), {
      target: { value: 'javascript:alert(1)' },
    });
    fireEvent.change(screen.getByLabelText(/Factual correction details/i), {
      target: { value: 'The portal failed to resolve during verification check.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local correction draft/i }));
    expect(screen.getByText(/no javascript:\/data: links/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Official https:\/\/ source URL/i), {
      target: { value: 'https://forest.odisha.gov.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local correction draft/i }));
    expect(screen.getAllByText(/local_correction_draft_unsubmitted/i).length).toBeGreaterThanOrEqual(1);
  });

  it('supports loading, empty, error with retry recovery, offline banner, and Hindi toggle', () => {
    const { unmount } = renderTracker({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading workflow guide/i)).toBeTruthy();
    unmount();

    const errorRender = renderTracker({ initialViewState: 'error' });
    expect(screen.getByText(/Could not load tracker state/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reload bundled guide/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    errorRender.unmount();

    const emptyRender = renderTracker({ initialViewState: 'empty' });
    expect(screen.getByText(/No local workflow selected/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Open workflow guide/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
    emptyRender.unmount();

    renderTracker();
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You appear to be offline/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी/i }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /वन्यजीव संघर्ष मुआवज़ा दावा एवं वन विभाग प्रतिक्रिया ट्रैकर/
    );
  });
});
