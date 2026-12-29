// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import GovtExamAccommodationWorkflow from './GovtExamAccommodationWorkflow.jsx';
import { resetMemoryFallbackForTests } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <GovtExamAccommodationWorkflow {...props} />
    </MemoryRouter>,
  );
}

describe('GovtExamAccommodationWorkflow UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    resetMemoryFallbackForTests();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders informational-only and privacy banners alongside the case queue', () => {
    renderWorkspace();
    expect(
      screen.getByText('Informational Guidance — Not an Official Submission or Decision'),
    ).toBeTruthy();
    expect(screen.getByText('Privacy-by-Design Active (Local Only)')).toBeTruthy();
    expect(screen.getByText('EXA-UPSC-2026-01')).toBeTruthy();
    expect(screen.getByText('EXA-SSC-2026-02')).toBeTruthy();
  });

  it('supports keyboard navigation across the workflow tablist', () => {
    renderWorkspace();
    const queueTab = screen.getByRole('tab', { name: 'Case Queue' });
    queueTab.focus();
    fireEvent.keyDown(queueTab, { key: 'ArrowRight' });
    const reviewTab = screen.getByRole('tab', { name: 'Review & Ambiguity' });
    expect(reviewTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(reviewTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: 'New Draft' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'New Draft' }), { key: 'Home' });
    expect(queueTab.getAttribute('aria-selected')).toBe('true');
  });

  it('enforces separation of duties in Review & Ambiguity and resolves after role switch', () => {
    renderWorkspace({ initialTab: 'review', initialRole: 'policy_source_verifier' });
    const rationaleInput = screen.getByLabelText('Resolution / escalation rationale');
    fireEvent.change(rationaleInput, {
      target: { value: 'Confirmed from official UPSC notification annexure.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Mark resolved' }));
    const sodAlerts = screen.getAllByRole('alert');
    expect(sodAlerts.some((el) => el.textContent.includes('Separation of duties'))).toBe(true);

    fireEvent.change(screen.getByLabelText(/Active perspective/i), {
      target: { value: 'accessibility_reviewer' },
    });
    fireEvent.change(screen.getByLabelText('Resolution / escalation rationale'), {
      target: { value: 'Independent check completed using active official UPSC notice.' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Mark resolved' }));
    expect(screen.getByText(/Ambiguity marked resolved/i)).toBeTruthy();
  });

  it('shows official sources with HTTPS links, dates, and saves local override', () => {
    renderWorkspace({ initialTab: 'provenance', initialRole: 'policy_source_verifier' });
    expect(screen.getByText(/Rights of Persons with Disabilities Act, 2016/i)).toBeTruthy();
    expect(screen.getByText(/Superseded Circular/i)).toBeTruthy();
    expect(screen.getByText(/Conflicting Guidance/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Freshness window/i), { target: { value: '90' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save local override' }));
    expect(screen.getByText(/Saved local override/i)).toBeTruthy();
  });

  it('blocks credential prompts and redacts sensitive details on New Draft intake', () => {
    renderWorkspace({ initialTab: 'intake', initialRole: 'candidate_preparer' });
    fireEvent.change(screen.getByLabelText(/Masked case reference/i), {
      target: { value: 'EXA-NEW-2026-99' },
    });
    fireEvent.change(screen.getByLabelText(/Exam label/i), {
      target: { value: 'State Clerk Mock Prep' },
    });
    fireEvent.change(screen.getByLabelText(/Functional preparation notes/i), {
      target: { value: 'Please enter your password for checking.' },
    });
    expect(screen.getByRole('alert').textContent).toContain('Credential or certificate upload');
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    const intakeAlerts = screen.getAllByRole('alert');
    expect(intakeAlerts.some((el) => el.textContent.includes('blocked'))).toBe(true);

    fireEvent.change(screen.getByLabelText(/Functional preparation notes/i), {
      target: { value: 'Needs scribe clarity; phone 9876543210.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(
      screen.getByText(/Created local draft EXA-NEW-2026-99.*automatically redacted/i),
    ).toBeTruthy();
  });

  it('renders Hindi copy, offline banner, loading state, and error/retry recovery', () => {
    const { unmount } = renderWorkspace({ initialLanguage: 'hi', simulateOffline: true });
    expect(screen.getByText(/सरकारी भर्ती परीक्षा सुगम्यता/i)).toBeTruthy();
    expect(screen.getByText(/आप ऑफ़लाइन हैं/i)).toBeTruthy();
    unmount();

    const loading = renderWorkspace({ initialLoadState: 'loading' });
    expect(screen.getByText('Loading workflow workspace')).toBeTruthy();
    loading.unmount();

    renderWorkspace({ simulateLoadError: true });
    expect(screen.getByRole('alert').textContent).toContain('Unable to initialize workflow data');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(screen.getByText('EXA-UPSC-2026-01')).toBeTruthy();
  });
});
