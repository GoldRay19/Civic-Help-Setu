// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import EcPublicHearingNoticeCommentPrep from './EcPublicHearingNoticeCommentPrep.jsx';
import { clearLocalState } from './storage.js';

function renderWorkspace() {
  return render(
    <MemoryRouter>
      <EcPublicHearingNoticeCommentPrep />
    </MemoryRouter>
  );
}

describe('EcPublicHearingNoticeCommentPrep workspace', () => {
  beforeEach(() => {
    clearLocalState();
  });

  afterEach(() => {
    cleanup();
    clearLocalState();
  });

  it('renders single h1, non-government disclaimer, and point-of-use provenance', () => {
    renderWorkspace();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Not a Government Service or Legal Determination/i)).toBeTruthy();
    expect(screen.getAllByText(/Rule version:/i).length).toBeGreaterThanOrEqual(4);
    expect(screen.getAllByText(/Last verified:/i).length).toBeGreaterThanOrEqual(3);
    expect(screen.getByRole('link', { name: 'https://mpcb.gov.in/' })).toBeTruthy();
  });

  it('supports keyboard navigation across all 6 workflow tabs', () => {
    renderWorkspace();
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(6);
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[5].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[5], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowLeft' });
    expect(tabs[5].getAttribute('aria-selected')).toBe('true');
  });

  it('updates 4-tier authority routing for unlisted state and Category B2', () => {
    renderWorkspace();
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'unlisted' },
    });
    fireEvent.change(screen.getByLabelText(/Project Category/i), {
      target: { value: 'cat_b2' },
    });

    expect(screen.getAllByText(/Unlisted State\/UT/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Category B2/i).length).toBeGreaterThan(0);
  });

  it('validates comment prep form, detects sensitive data, and saves redacted draft locally', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Comment Prep/i }));

    // Empty submit triggers validation errors
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Draft Locally/i }));
    expect(screen.getByText(/Name the official document/i)).toBeTruthy();
    expect(screen.getByText(/Confirm that drafts stay on this device/i)).toBeTruthy();

    // Fill with sensitive data to verify warning + redaction
    fireEvent.change(screen.getByLabelText(/Referenced Official Document/i), {
      target: { value: 'Draft EIA Report' },
    });
    fireEvent.change(screen.getByLabelText(/Page \/ Section \/ Annexure/i), {
      target: { value: 'Ch. 4, p. 112' },
    });
    fireEvent.change(screen.getByLabelText(/Proposal \/ Notice Ref Code/i), {
      target: { value: 'IA/MH/IND/12345/2026' },
    });
    fireEvent.change(screen.getByLabelText(/Factual Concern/i), {
      target: {
        value: 'Groundwater report misses monsoon wells; contact me at 9876543210 or test@example.com.',
      },
    });
    expect(screen.getByText(/Sensitive Details Detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Draft Locally/i }));

    expect(screen.getByText(/automatic PII\/identifier redaction applied/i)).toBeTruthy();
    expect(screen.getByText(/Locally Saved Drafts \(1\)/i)).toBeTruthy();
    expect(screen.getAllByText(/••••2026/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.queryByText(/test@example.com/)).toBeNull();
  });

  it('validates correction reports and displays empty/no-match filter state in sources tab', () => {
    renderWorkspace();
    fireEvent.click(screen.getByRole('tab', { name: /Sources & Quality/i }));
    expect(screen.getByText(/Illustrative Edge-Case Examples/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Search Official Sources/i), {
      target: { value: 'xyznomatchsource' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getAllByText(/PARIVESH/i).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('tab', { name: /Correction Reports/i }));
    fireEvent.change(screen.getByLabelText(/What Needs Review/i), {
      target: { value: 'Short note' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Correction Draft Locally/i }));
    expect(screen.getByText(/at least 15 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What Needs Review/i), {
      target: { value: 'Official circular PDF returned HTTP 404 when checked today.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Correction Draft Locally/i }));
    expect(screen.getByText(/Saved Correction Drafts \(1\)/i)).toBeTruthy();
  });

  it('handles loading, empty, error+retry, offline banner, and Hindi language switch', () => {
    renderWorkspace();
    fireEvent.change(screen.getByLabelText(/View states/i), { target: { value: 'loading' } });
    expect(screen.getByText(/Loading hearing preparation records/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/View states/i), { target: { value: 'empty' } });
    expect(screen.getByText(/No hearing notices loaded/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/View states/i), { target: { value: 'error' } });
    expect(screen.getByText(/Unable to reach live portal directory/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry and return to workflow/i }));
    expect(screen.getByText(/Authority Routing & Decision Points/i)).toBeTruthy();

    // Offline event banner
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/Offline Mode/i)).toBeTruthy();
    fireEvent(window, new Event('online'));

    // Language toggle to Hindi
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('पर्यावरण स्वीकृति');
  });
});
