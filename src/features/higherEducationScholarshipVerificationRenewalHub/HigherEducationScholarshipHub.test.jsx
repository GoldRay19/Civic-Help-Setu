// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import HigherEducationScholarshipHub from './HigherEducationScholarshipHub.jsx';
import { clearHubState } from './storage.js';

function renderHub() {
  return render(
    <MemoryRouter>
      <HigherEducationScholarshipHub />
    </MemoryRouter>,
  );
}

describe('HigherEducationScholarshipHub UI', () => {
  beforeEach(() => {
    clearHubState();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders safeguards, heading, form, and workflow checklist', () => {
    renderHub();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Scholarship Institute Verification & Renewal Hub/i,
    );
    expect(screen.getAllByText(/independent informational platform/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Document & Evidence Checklist/i)).toBeTruthy();
  });

  it('branches workflow content when switching track, scheme, and jurisdiction', () => {
    renderHub();
    fireEvent.change(screen.getByLabelText(/Issue \/ workflow topic/i), {
      target: { value: 'bank_validation' },
    });
    fireEvent.change(screen.getByLabelText(/Jurisdiction \/ portal/i), {
      target: { value: 'UP' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Update Guidance Plan/i }));

    expect(screen.getByText(/Bank & DBT Validation: What this means/i)).toBeTruthy();
    expect(screen.getByText(/Uttar Pradesh Scholarship Portal/i)).toBeTruthy();
    expect(screen.getByText(/Stale \(>180d\)/i)).toBeTruthy();
  });

  it('shows validation errors on invalid statusDate and pendingDays', () => {
    renderHub();
    fireEvent.change(screen.getByLabelText(/Days pending/i), { target: { value: '-3' } });
    fireEvent.change(screen.getByLabelText(/Portal status date/i), { target: { value: '2026-13-45' } });
    fireEvent.click(screen.getByRole('button', { name: /Update Guidance Plan/i }));

    expect(screen.getAllByText(/Pending days must be a whole number/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Enter status date in YYYY-MM-DD/i).length).toBeGreaterThan(0);
  });

  it('supports keyboard navigation across tabs and shows empty source state', () => {
    renderHub();
    const firstTab = screen.getByRole('tab', { name: /Workflow & Checklist/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Draft & Follow-Up Log/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Draft & Follow-Up Log/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /Plain Glossary/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('tab', { name: /Source Directory/i }));
    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'nonexistent-query-xyz' },
    });
    expect(screen.getByText(/No matching sources found/i)).toBeTruthy();
  });

  it('supports loading and error state previews with recovery retry', () => {
    renderHub();
    fireEvent.click(screen.getByRole('button', { name: /Loading State/i }));
    expect(screen.getByText(/Preparing pathway guidance/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Error State/i }));
    expect(screen.getByText(/Simulated portal guidance outage/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Return to Offline Plan/i }));
    expect(screen.getByText(/Document & Evidence Checklist/i)).toBeTruthy();
  });

  it('queues a citizen gap report and exposes it in Local Admin Maintenance Console', () => {
    renderHub();
    fireEvent.click(screen.getByRole('tab', { name: /Report a Data Gap/i }));
    fireEvent.change(screen.getByLabelText(/Describe the missing, stale, or conflicting detail/i), {
      target: { value: 'Attendance condonation notice needs current cycle verification.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Local Gap Report/i }));
    expect(screen.getByText(/queued in the Local Admin Maintenance Console/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Local Admin Maintenance/i }));
    expect(screen.getByText(/Source Freshness Health KPIs/i)).toBeTruthy();
    expect(screen.getByText(/Attendance condonation notice needs current cycle verification./i)).toBeTruthy();
  });

  it('allows local admin override updates to refresh source KPIs', () => {
    renderHub();
    fireEvent.click(screen.getByRole('button', { name: /Local Admin Maintenance/i }));
    fireEvent.change(screen.getByLabelText(/Select source record/i), {
      target: { value: 'src-up-stale' },
    });
    fireEvent.change(screen.getByLabelText(/Verification status/i), {
      target: { value: 'verified' },
    });
    fireEvent.change(screen.getByLabelText(/Last-verified date/i), {
      target: { value: '2026-12-28' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Local Override/i }));
    expect(screen.getByText(/Saved local override for "src-up-stale"/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Reset All Overrides \(1\)/i })).toBeTruthy();
  });

  it('toggles bilingual English / Hindi labels', () => {
    renderHub();
    fireEvent.click(screen.getByRole('button', { name: /Language: toggle English or Hindi/i }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /छात्रवृत्ति संस्थान सत्यापन और नवीनीकरण हब/i,
    );
  });
});
