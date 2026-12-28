// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import WetlandWaterbodyEncroachmentReporting from './WetlandWaterbodyEncroachmentReporting.jsx';
import { STORAGE_KEY } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <WetlandWaterbodyEncroachmentReporting {...props} />
    </MemoryRouter>,
  );
}

describe('WetlandWaterbodyEncroachmentReporting workspace', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders non-affiliation safeguards, uncertainty notes, and jurisdiction routing updates', () => {
    renderWorkspace();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Wetland and Waterbody Encroachment Reporting Workflow/i,
    );
    expect(screen.getByText(/independent informational platform/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'OTHER' },
    });
    expect(
      screen.getByText(/No state-specific portal URL is verified in this catalog/i),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Urgency/i), {
      target: { value: 'active_emergency' },
    });
    expect(screen.getByRole('alert').textContent).toMatch(/112/);
  });

  it('supports keyboard tab navigation and empty state in source filtering', () => {
    renderWorkspace();
    const firstTab = screen.getByRole('tab', { name: /Authority Router/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(
      screen.getByRole('tab', { name: /Authoritative Maps & Sources/i }).getAttribute(
        'aria-selected',
      ),
    ).toBe('true');

    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'zzz-nonexistent-portal-xyz' },
    });
    expect(screen.getByText(/No official sources match your filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Wetlands of India Portal/i)).toBeTruthy();
  });

  it('validates local log entries, auto-redacts PII, loads demos, previews drafts, and clears data', () => {
    renderWorkspace({ initialTab: 'log' });
    expect(screen.getByText(/No local follow-up notes yet/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save local note/i }));
    const alerts = screen.getAllByRole('alert');
    expect(alerts.some((el) => /validation issues/i.test(el.textContent))).toBe(true);

    fireEvent.change(screen.getByLabelText(/Masked reference/i), {
      target: { value: 'WB-DL-2026-07' },
    });
    fireEvent.change(screen.getByLabelText(/Public waterbody \/ landmark label/i), {
      target: { value: 'Sample North Drain Culvert' },
    });
    fireEvent.change(screen.getByLabelText(/Approx\. rounded coords/i), {
      target: { value: '28.61, 77.20' },
    });
    fireEvent.change(screen.getByLabelText(/Factual observation notes/i), {
      target: { value: 'Phone 9876543210 reported dumping near public culvert.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local note/i }));

    expect(screen.getByText(/Saved local note WB-DL-2026-07/i)).toBeTruthy();
    expect(screen.getByText(/Auto-redacted 1 sensitive pattern/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview redacted draft/i }));
    expect(screen.getByLabelText(/Redacted draft summary/i).textContent).toMatch(
      /NOT SUBMITTED/i,
    );

    fireEvent.click(screen.getByRole('button', { name: /Load illustrative demo entries/i }));
    expect(screen.getAllByText(/Illustrative sample/i).length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: /Clear local data/i }));
    expect(screen.getByText(/No local follow-up notes yet/i)).toBeTruthy();
  });

  it('handles loading, error/retry, offline banner, Hindi toggle, and corrupt localStorage', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not-valid-json');
    const { unmount } = renderWorkspace({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading workflow reference/i)).toBeTruthy();
    unmount();

    renderWorkspace({ simulateLoadError: true, simulateOffline: true });
    expect(screen.getByText(/Offline mode/i)).toBeTruthy();
    expect(screen.getByText(/Could not load workflow reference/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tab', { name: /Authority Router/i })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /हिन्दी/i }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /आर्द्रभूमि और जल निकाय/,
    );
  });
});
