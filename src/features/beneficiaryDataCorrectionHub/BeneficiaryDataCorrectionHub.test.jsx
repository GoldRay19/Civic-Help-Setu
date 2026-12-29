// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import BeneficiaryDataCorrectionHub from './BeneficiaryDataCorrectionHub.jsx';
import { clearHubState } from './storage.js';

afterEach(() => {
  cleanup();
  clearHubState();
  window.localStorage.clear();
});

function renderHub(props = {}) {
  return render(
    <MemoryRouter>
      <BeneficiaryDataCorrectionHub {...props} />
    </MemoryRouter>
  );
}

describe('BeneficiaryDataCorrectionHub interactive workflow', () => {
  it('renders disclaimers, provenance, and single heading in ready state', () => {
    renderHub();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/NOT affiliated with any government ministry/i)).toBeTruthy();
    expect(screen.getByText(/Never share OTPs/i)).toBeTruthy();
    expect(screen.getByText(/Point-of-Use Provenance/i)).toBeTruthy();
  });

  it('supports keyboard ArrowRight, End, and Home navigation across ARIA tabs', () => {
    renderHub();
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(tabs[0], { key: 'ArrowRight' });
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Evidence & Document Preparation Checklist/i)).toBeTruthy();

    fireEvent.keyDown(tabs[1], { key: 'End' });
    expect(tabs[tabs.length - 1].getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/Plain-Language Glossary/i)).toBeTruthy();

    fireEvent.keyDown(tabs[tabs.length - 1], { key: 'Home' });
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
  });

  it('branches dynamically on scheme, jurisdiction, mismatch type, and lifetime limit', () => {
    renderHub();

    fireEvent.change(screen.getByLabelText(/Jurisdiction/i), {
      target: { value: 'other_state_ut' },
    });
    expect(
      screen.getByText(/State\/UT-specific portals and fees not individually catalogued/i)
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Mismatch Type/i), {
      target: { value: 'dob' },
    });
    fireEvent.change(screen.getByLabelText(/Prior Aadhaar updates/i), {
      target: { value: '1' },
    });
    expect(
      screen.getByText(/Standard Aadhaar Date of Birth update limit may be reached/i)
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Government Scheme/i), {
      target: { value: 'pmjay' },
    });
    fireEvent.change(screen.getByLabelText(/Mismatch Type/i), {
      target: { value: 'bank_detail' },
    });
    expect(
      screen.getByText(/PM-JAY is cashless care/i)
    ).toBeTruthy();
  });

  it('shows accessible validation errors for invalid date and prior update count', () => {
    renderHub();
    fireEvent.change(screen.getByLabelText(/Complaint \/ request date/i), {
      target: { value: '2026-02-31' },
    });
    expect(screen.getByText(/Enter a valid date in YYYY-MM-DD format/i)).toBeTruthy();
    expect(screen.getByText(/Validation Error:/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Prior Aadhaar updates/i), {
      target: { value: '99' },
    });
    expect(screen.getByText(/Enter a whole number between 0 and 10/i)).toBeTruthy();
  });

  it('enforces consent before local save, warns and redacts sensitive notes, and supports clear', () => {
    renderHub();
    fireEvent.change(screen.getByLabelText(/Optional personal notes/i), {
      target: { value: 'OTP: 765432 PAN ABCDE1234F' },
    });
    expect(screen.getByText(/Sensitive data detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getByText(/Please tick the local-storage consent box/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I consent to save this non-sensitive checklist/i));
    fireEvent.click(screen.getByRole('button', { name: /Save local draft/i }));
    expect(screen.getByText(/Draft saved locally/i)).toBeTruthy();
    expect(screen.getByText(/automatically redacted: notes/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear saved draft/i }));
    expect(screen.getByText(/Saved local draft cleared/i)).toBeTruthy();
  });

  it('switches language to Hindi and handles loading, empty, and error states with retry', () => {
    renderHub({ initialViewState: 'error' });
    expect(screen.getByText(/Unable to display correction workflow/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reload workflow/i }));
    expect(screen.getByText(/Configure Your Mismatch Scenario/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/लाभार्थी डेटा सुधार एवं पहचान विसंगति केंद्र/i)).toBeTruthy();

    cleanup();
    renderHub({ initialViewState: 'loading' });
    expect(screen.getByText(/Loading correction guide/i)).toBeTruthy();

    cleanup();
    renderHub({ initialViewState: 'empty' });
    expect(screen.getByText(/No matching correction pathway/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset selections/i }));
    expect(screen.getByText(/Configure Your Mismatch Scenario/i)).toBeTruthy();
  });
});
