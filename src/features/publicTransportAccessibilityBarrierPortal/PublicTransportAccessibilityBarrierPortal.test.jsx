// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicTransportAccessibilityBarrierPortal from './PublicTransportAccessibilityBarrierPortal.jsx';
import { STORAGE_KEY } from './schema.js';
import { resetMemoryFallbackForTests } from './storage.js';

function renderPortal(props = {}) {
  return render(
    <MemoryRouter>
      <PublicTransportAccessibilityBarrierPortal {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  resetMemoryFallbackForTests();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('PublicTransportAccessibilityBarrierPortal UI', () => {
  it('renders scope disclaimer, single h1, landmarks, and guided workflow controls', () => {
    renderPortal();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('main')).toBeTruthy();
    expect(screen.getByText(/Information and navigation aid only/i)).toBeTruthy();
    expect(within(screen.getByRole('note')).getByText(/call 112/i)).toBeTruthy();
    expect(screen.getByRole('tablist', { name: /Portal sections/i })).toBeTruthy();
  });

  it('supports keyboard ArrowRight, ArrowLeft, Home, and End navigation on tabs', () => {
    renderPortal();
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(4);
    tabs[0].focus();

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[3].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[3], { key: 'ArrowLeft' });
    expect(tabs[2].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[2], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('updates authority matrix and point-of-use links when jurisdiction changes', () => {
    renderPortal();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'delhi' },
    });
    expect(screen.getByText(/Conflicting notice or split-jurisdiction risk/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Public transport mode/i), {
      target: { value: 'rail_station_coach' },
    });

    fireEvent.click(screen.getByRole('tab', { name: /Authorities & Escalation/i }));
    const railLink = screen.getByRole('link', { name: /Open official source \(RailMadad/i });
    expect(railLink.getAttribute('href')).toBe(
      'https://railmadad.indianrailways.gov.in/madad/final/home.jsp',
    );
    expect(screen.getAllByText(/Divisional Railway Manager/i).length).toBeGreaterThanOrEqual(1);
  });

  it('shows stage explanations accordion and checklist progress updates', () => {
    renderPortal();

    const stage2Btn = screen.getByRole('button', {
      name: /Confirm road \/ asset owner/i,
    });
    expect(stage2Btn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(stage2Btn);
    expect(stage2Btn.getAttribute('aria-expanded')).toBe('true');
    const stage2Panel = document.getElementById('ptabp-stage-panel-stage_verify_authority');
    expect(within(stage2Panel).getByText(/HG-2021 \/ G\.S\.R\. 413\(E\)/i)).toBeTruthy();

    const firstDoc = screen.getByLabelText(/General landmark & transit mode note/i);
    fireEvent.click(firstDoc);
    expect(screen.getByText(/1 of \d+ ready/i)).toBeTruthy();
  });

  it('shows validation errors, empty state, live PII warning, and redacted preview on local drafts', () => {
    renderPortal();
    fireEvent.click(screen.getByRole('tab', { name: /Local Audit Drafts/i }));

    expect(screen.getByText(/No local barrier audit drafts yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getByText(/Validation needs attention/i)).toBeTruthy();
    expect(screen.getByLabelText(/Barrier title/i).getAttribute('aria-invalid')).toBe('true');
    const pubLocCheck = screen.getByLabelText(/general public transit landmark only/i);
    const excludeCheck = screen.getByLabelText(/I excluded Aadhaar/i);
    expect(pubLocCheck.getAttribute('aria-describedby')).toBe('ptabp-err-public-loc');
    expect(excludeCheck.getAttribute('aria-describedby')).toBe('ptabp-err-exclude-sensitive');
    expect(document.getElementById('ptabp-err-public-loc')?.textContent).toMatch(/general only/i);
    expect(document.getElementById('ptabp-err-exclude-sensitive')?.textContent).toMatch(
      /Aadhaar, UDID/i,
    );

    fireEvent.change(screen.getByLabelText(/Barrier title/i), {
      target: { value: 'Broken bus ramp at gate' },
    });
    fireEvent.change(screen.getByLabelText(/General stop \/ station landmark/i), {
      target: { value: 'Market Bus Stop Platform 2' },
    });
    fireEvent.change(screen.getByLabelText(/Date observed/i), {
      target: { value: '2026-12-20' },
    });
    fireEvent.change(screen.getByLabelText(/Factual barrier observation/i), {
      target: { value: 'Ramp stuck; contact 9876543210 or Aadhaar 2345 6789 0123.' },
    });

    expect(screen.getByText(/Sensitive pattern detected/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/general public transit landmark only/i));
    fireEvent.click(screen.getByLabelText(/I excluded Aadhaar/i));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));

    expect(screen.getByText(/Saved local drafts \(1\)/i)).toBeTruthy();
    const pre = document.querySelector('.ptabp-preview-pre');
    expect(pre.textContent).toContain('NOT PUBLISHED AUTOMATICALLY');
    expect(pre.textContent).not.toContain('9876543210');
    expect(pre.textContent).not.toContain('2345 6789 0123');
    expect(pre.textContent).not.toContain('2026-12-20');

    fireEvent.click(screen.getByRole('button', { name: /Private packet/i }));
    expect(pre.textContent).toContain('2026-12-20');
    expect(pre.textContent).not.toContain('9876543210');

    fireEvent.click(screen.getByRole('button', { name: /^Delete$/i }));
    expect(screen.getByText(/No local barrier audit drafts yet/i)).toBeTruthy();
  });

  it('displays loading state initially and when re-checking sources, plus empty filter state', () => {
    vi.useFakeTimers();
    renderPortal({ initialLoading: true });
    expect(screen.getByText(/Loading jurisdiction workflow/i)).toBeTruthy();
    cleanup();

    renderPortal({ initialLoading: false });
    fireEvent.click(screen.getByRole('tab', { name: /Sources & Corrections/i }));

    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'zzz-no-such-source-999' },
    });
    expect(screen.getByText(/No official sources match your filters/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset source filters/i }));
    expect(screen.getAllByText(/Issuing authority/i).length).toBeGreaterThan(5);

    fireEvent.click(screen.getByRole('button', { name: /Re-check source freshness/i }));
    expect(screen.getByText(/Checking local source metadata/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Correction details/i), {
      target: { value: 'Updated notice; mail user@example.org' },
    });
    expect(screen.getByText(/Redacting potential/i)).toBeTruthy();
  });

  it('displays offline banner on offline event and recovers from corrupt storage error', () => {
    window.localStorage.setItem(STORAGE_KEY, '{corrupt');
    renderPortal();

    const errorAlert = screen.getByText(/could not be parsed/i);
    expect(errorAlert).toBeTruthy();

    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/You are currently offline/i)).toBeTruthy();

    fireEvent(window, new Event('online'));
    expect(screen.queryByText(/You are currently offline/i)).toBeNull();

    const alertBox = errorAlert.closest('[role="alert"]');
    fireEvent.click(within(alertBox).getByRole('button', { name: /Dismiss/i }));
    expect(screen.queryByText(/could not be parsed/i)).toBeNull();
  });

  it('recovers from tampered persisted tab and announces #6917 alongside #6897', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activeTab: 'broken_tab',
        activeStageId: 'broken_stage',
        answers: { stateId: 'kerala', transportMode: 'city_bus_fleet' },
        checkedDocumentIds: ['doc_general_location', 'unknown_doc'],
        drafts: [],
      }),
    );

    renderPortal();
    expect(screen.getByText(/Issues #6897, #6917/i)).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Guided Workflow/i }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByText(/Outdated State operator source detected/i)).toBeTruthy();
    expect(screen.getByText(/1 of \d+ ready/i)).toBeTruthy();
  });
});
