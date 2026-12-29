// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import StateScholarshipLifecycleNavigator from './StateScholarshipLifecycleNavigator.jsx';
import { STORAGE_KEY } from './storage.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

function renderPage() {
  return render(
    <MemoryRouter>
      <StateScholarshipLifecycleNavigator />
    </MemoryRouter>,
  );
}

describe('StateScholarshipLifecycleNavigator UI', () => {
  it('renders header, disclaimer, state filter, and supports switching language', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /State Scholarship Lifecycle & Disbursement Reconciliation/i,
    );
    expect(screen.getByText(/not affiliated with NSP/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /राज्य छात्रवृत्ति जीवनचक्र/i,
    );
  });

  it('supports keyboard navigation across tabs and runs empty/result states cleanly', () => {
    renderPage();
    const discoverTab = screen.getByRole('tab', { name: /Schemes & Eligibility/i });
    discoverTab.focus();
    fireEvent.keyDown(discoverTab, { key: 'ArrowRight' });
    const docsTab = screen.getByRole('tab', { name: /Document Checklist/i });
    expect(docsTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.click(discoverTab);
    fireEvent.change(screen.getByLabelText(/Search scheme or portal/i), {
      target: { value: 'zzzz-no-match' },
    });
    expect(screen.getByText(/No schemes match your selected filters/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getByText(/Maharashtra Post-Matric/i)).toBeTruthy();
  });

  it('runs eligibility evaluation, document checklist ticking, and payment reconciliation', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /Evaluate eligibility rules/i }));
    expect(screen.getByText(/Outcome:/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Document Checklist/i }));
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[0]);
    expect(screen.getByText(/1 \//)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Payment Reconciliation/i }));
    fireEvent.click(screen.getByRole('button', { name: /Reconcile payment status/i }));
    expect(
      screen.getByRole('heading', { level: 3, name: /Official Status API Unavailable/i }),
    ).toBeTruthy();
  });

  it('validates and redacts milestone log entries and displays source freshness badges', () => {
    renderPage();
    fireEvent.click(screen.getByRole('tab', { name: /Lifecycle & Corrections/i }));

    fireEvent.click(screen.getByRole('button', { name: /Add milestone note/i }));
    expect(screen.getByText(/Validation error/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Plain-language note/i), {
      target: { value: 'Visited college desk, Aadhaar 1234 5678 9012 pending.' },
    });
    expect(screen.getByText(/Possible Aadhaar number detected/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Add milestone note/i }));
    expect(screen.getByText(/REDACTED_AADHAAR/i)).toBeTruthy();
    expect(screen.queryByText(/1234 5678 9012/)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /Sources & Updates/i }));
    expect(screen.getAllByText(/STALE \(>180d\)/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/CONFLICTING/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/EXPIRED/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/API UNAVAILABLE/i).length).toBeGreaterThanOrEqual(1);
  });

  it('shows corrupted storage banner cleanly instead of crashing', () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken-json');
    renderPage();
    expect(screen.getByText(/Saved local data could not be parsed/i)).toBeTruthy();
  });
});
