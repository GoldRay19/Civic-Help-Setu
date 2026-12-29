// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FisheriesHarbourFacilityWelfarePlanner from './FisheriesHarbourFacilityWelfarePlanner.jsx';
import { resetMemoryStoreForTests } from './storage.js';

function renderPlanner(props = {}) {
  return render(
    <MemoryRouter>
      <FisheriesHarbourFacilityWelfarePlanner {...props} />
    </MemoryRouter>
  );
}

describe('FisheriesHarbourFacilityWelfarePlanner UI journey', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryStoreForTests();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders single h1, disclaimer, workflow stages, and switches to unverified fallback', () => {
    renderPlanner();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/Informational Planning Aid Only/i)).toBeTruthy();

    const stateSelect = screen.getByLabelText(/Coastal State \/ UT/i);
    fireEvent.change(stateSelect, { target: { value: 'other_ut' } });
    expect(screen.getByRole('alert').textContent).toContain(
      'Unverified Fallback Jurisdiction Active'
    );
    expect(
      screen.getAllByText(/Unverified fallback jurisdiction active/i).length
    ).toBeGreaterThanOrEqual(2);
  });

  it('supports Arrow/Home/End keyboard navigation across accessible tabs', () => {
    renderPlanner();
    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(6);

    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[5].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[5], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('shows empty state and reset action when catalogue search matches nothing', () => {
    renderPlanner({ initialTab: 'catalog' });
    const search = screen.getByLabelText(/Search services/i);
    fireEvent.change(search, { target: { value: 'zzzz-no-match' } });
    expect(screen.getByText(/No matching services/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Quay Berthing & Harbour Entry Pass/i)).toBeTruthy();
  });

  it('validates source correction URLs and accepts allowlisted .gov.in URLs', () => {
    renderPlanner({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/Official Evidence URL/i), {
      target: { value: 'https://example.com/not-official' },
    });
    fireEvent.change(screen.getByLabelText(/What needs review/i), {
      target: { value: 'Tariff board differs from portal circular posted earlier.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save correction draft locally/i }));
    expect(screen.getByText(/allowlisted \.gov\.in or \.nic\.in/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Official Evidence URL/i), {
      target: { value: 'https://dof.gov.in/circular-update' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save correction draft locally/i }));
    expect(screen.getByText(/Saved correction draft locally/i)).toBeTruthy();
  });

  it('auto-redacts community report PII and keeps official counts unchanged', () => {
    renderPlanner({ initialTab: 'community' });
    fireEvent.change(screen.getByLabelText(/Observation Summary/i), {
      target: {
        value: 'Officer: Ravi phone 9876543210 ice plant closed during morning landing.',
      },
    });
    expect(screen.getByText(/Auto-redaction detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save unverified local note/i }));
    expect(screen.getByText(/\[REDACTED-NAME\]/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Service Planner/i }));
    expect(
      screen.getByText(/Official refs: 7 harbours · 11 services · Separate unverified notes: 1/i)
    ).toBeTruthy();
  });

  it('persists checklist ticks, generates exports, switches Hindi, and handles error/offline states', () => {
    renderPlanner({ initialTab: 'checklist' });
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[1]);
    fireEvent.click(screen.getByRole('button', { name: /Preview CSV Export/i }));
    expect(screen.getByLabelText(/CSV export preview/i).textContent).toContain('Ready (Self-checked)');

    fireEvent.click(screen.getByRole('button', { name: /Preview JSON Export/i }));
    expect(screen.getByLabelText(/JSON export preview/i).textContent).toContain('unverifiedCommunityReports');

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('मत्स्य बंदरगाह');

    fireEvent.click(screen.getByRole('button', { name: /स्थानीय डेटा हटाएँ/i }));
    cleanup();

    renderPlanner({ initialLoading: true });
    expect(screen.getByText(/Loading harbour planner/i)).toBeTruthy();
    cleanup();

    renderPlanner({ initialError: 'Simulated failure', initialOffline: true });
    expect(screen.getByText(/Unable to load Fisheries Harbour Planner/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/You appear offline/i)).toBeTruthy();
  });
});
