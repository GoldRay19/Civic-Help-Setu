// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicLegalAidTracker from './PublicLegalAidTracker.jsx';
import { clearTrackerState, STORAGE_KEY } from './storage.js';

function renderTracker(props = {}) {
  return render(
    <MemoryRouter>
      <PublicLegalAidTracker {...props} />
    </MemoryRouter>
  );
}

beforeEach(() => {
  clearTrackerState();
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.clear();
  }
});

afterEach(() => {
  cleanup();
  clearTrackerState();
});

describe('PublicLegalAidTracker interactive workflow', () => {
  it('updates authority warnings and provenance when switching jurisdictions', () => {
    renderTracker();

    const geoSelect = screen.getByLabelText(/State \/ UT \/ Jurisdiction/i);
    fireEvent.change(geoSelect, { target: { value: 'delhi' } });

    expect(screen.getAllByText(/\[OUTDATED\]/).length).toBeGreaterThan(0);
    expect(screen.getByText(/auto-flagged >180 days/i)).toBeTruthy();

    fireEvent.change(geoSelect, { target: { value: 'uttar_pradesh_other' } });
    expect(screen.getAllByText(/\[UNAVAILABLE\]/).length).toBeGreaterThan(0);
  });

  it('supports keyboard navigation across ARIA tabs', () => {
    renderTracker();

    const routeTab = screen.getByRole('tab', { name: /1\. Eligibility & Route/i });
    routeTab.focus();
    fireEvent.keyDown(routeTab, { key: 'ArrowRight' });

    const docsTab = screen.getByRole('tab', { name: /2\. Document Prep/i });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(docsTab, { key: 'End' });
    const glossaryTab = screen.getByRole('tab', { name: /8\. Glossary/i });
    expect(glossaryTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(glossaryTab, { key: 'Home' });
    expect(routeTab.getAttribute('aria-selected')).toBe('true');
  });

  it('shows offline banner when browser emits offline event', () => {
    renderTracker();
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/\[OFFLINE\] You appear to be offline/i)).toBeTruthy();

    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/\[OFFLINE\] You appear to be offline/i)).toBeNull();
  });

  it('renders empty state in Sources tab when filters match nothing and allows reset', () => {
    renderTracker({ initialTab: 'sources' });

    fireEvent.change(screen.getByLabelText(/Filter by Tier/i), {
      target: { value: 'central' },
    });
    fireEvent.change(screen.getByLabelText(/Filter by Freshness/i), {
      target: { value: 'unavailable' },
    });

    expect(screen.getByText(/No matching source records/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(
      screen.getByText(/National Legal Services Authority \(NALSA\) Portal/i)
    ).toBeTruthy();
  });

  it('enforces consent-gated save, automatic redaction, and clear', () => {
    renderTracker({ initialTab: 'docs' });

    const notesInput = screen.getByLabelText(/Personal preparation notes/i);
    fireEvent.change(notesInput, { target: { value: 'Call 9876543210 Monday' } });
    expect(screen.getByText(/Possible sensitive information detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save Local Draft/i }));
    expect(screen.getByText(/Please tick the consent checkbox/i)).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();

    fireEvent.click(screen.getByLabelText(/I consent to save/i));
    fireEvent.click(screen.getByRole('button', { name: /Save Local Draft/i }));

    const savedRaw = window.localStorage.getItem(STORAGE_KEY);
    expect(savedRaw).toBeTruthy();
    expect(savedRaw).not.toContain('9876543210');
    expect(savedRaw).toContain('[REDACTED_PHONE]');

    fireEvent.click(screen.getByRole('button', { name: /Clear Saved Data/i }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('blocks sensitive data in Correction Report without echoing values and generates valid draft', () => {
    renderTracker({ initialTab: 'correction' });

    fireEvent.change(screen.getByLabelText(/Affected State/i), {
      target: { value: 'Karnataka DLSA' },
    });
    fireEvent.change(screen.getByLabelText(/Summary of correction/i), {
      target: { value: 'Aadhaar 1234 5678 9012 outdated portal text' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Local Draft/i }));

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain('aadhaar');
    expect(alert.textContent).not.toContain('1234 5678 9012');

    fireEvent.change(screen.getByLabelText(/Summary of correction/i), {
      target: { value: 'Please re-verify the official Karnataka DLSA directory link.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Generate Local Draft/i }));
    expect(screen.getByText(/Local correction draft ready/i)).toBeTruthy();
  });

  it('switches UI labels to Hindi when language changes', () => {
    renderTracker();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(
      screen.getByText(/सार्वजनिक विधिक सहायता पात्रता/i)
    ).toBeTruthy();
  });
});
