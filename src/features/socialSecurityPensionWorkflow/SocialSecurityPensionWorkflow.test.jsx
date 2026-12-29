// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SocialSecurityPensionWorkflow from './SocialSecurityPensionWorkflow.jsx';
import { clearAdminState, clearCitizenDraft } from './storage.js';

function renderWorkflow(props = {}) {
  return render(
    <MemoryRouter>
      <SocialSecurityPensionWorkflow {...props} />
    </MemoryRouter>
  );
}

describe('SocialSecurityPensionWorkflow interactions & accessibility', () => {
  beforeEach(() => {
    clearCitizenDraft();
    clearAdminState();
  });

  afterEach(() => {
    cleanup();
  });

  it('supports keyboard tab navigation across workflow sections', () => {
    renderWorkflow();
    const firstTab = screen.getByRole('tab', { name: /Routing & Diagnosis/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const checklistTab = screen.getByRole('tab', { name: /Document Checklist/i });
    expect(checklistTab.getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText(/NO file upload feature/i)).toBeTruthy();

    fireEvent.keyDown(checklistTab, { key: 'End' });
    expect(screen.getByRole('tab', { name: /Glossary/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Glossary/i }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: /Routing & Diagnosis/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('switches jurisdiction and scheme dynamically and validates invalid submission dates', () => {
    renderWorkflow();
    fireEvent.change(screen.getByLabelText(/State \/ Jurisdiction/i), {
      target: { value: 'uttar_pradesh' },
    });
    expect(screen.getByText(/UP Integrated Social Pension Portal \(SSPY\)/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Pension Scheme/i), {
      target: { value: 'epfo_eps95' },
    });
    expect(
      screen.getByRole('cell', { name: /EPFO Regional Office \/ EPFiGMS \(Helpline 14470\)/i })
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Submission Date/i), {
      target: { value: '2026-02-30' },
    });
    expect(screen.getByText(/Please fix the highlighted input errors/i)).toBeTruthy();
  });

  it('enforces consent before saving drafts and redacts OTPs in duplicate reports', () => {
    renderWorkflow();
    fireEvent.click(screen.getByRole('tab', { name: /Follow-Up & Appeals/i }));
    fireEvent.click(screen.getByRole('button', { name: /Save Redacted Draft/i }));
    expect(screen.getByText(/Consent is required before saving/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Optional follow-up notes/i), {
      target: { value: 'OTP 654321 phone 9876543210' },
    });
    expect(screen.getByText(/Sensitive pattern detected/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /Duplicate Report Prep/i }));
    fireEvent.change(screen.getByLabelText(/Describe the suspected duplicate/i), {
      target: { value: 'Agent asked for OTP 999888' },
    });
    expect(screen.getByText(/Redacted Draft Preview/i)).toBeTruthy();
    expect(screen.getByText(/REDACTED_CREDENTIAL/i)).toBeTruthy();
  });

  it('toggles language to Hindi cleanly', () => {
    renderWorkflow();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByText(/OTP, PIN या पासवर्ड कभी साझा न करें/i)).toBeTruthy();
  });

  it('queues citizen data-gap report and allows triage + override in Admin console', () => {
    renderWorkflow();
    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    fireEvent.change(screen.getByLabelText(/Description \(no personal data\)/i), {
      target: { value: 'State portal fee circular needs fresh verification.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Queue Data-Gap Report/i }));
    expect(screen.getByText(/Data-gap report queued locally/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Admin Data Maintenance/i }));
    expect(screen.getByText(/GAP-001/i)).toBeTruthy();
    expect(screen.getByText(/State portal fee circular needs fresh verification/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Reviewer Note/i), {
      target: { value: 'Verified against official portal' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Apply Local Override/i }));
    expect(screen.getByText(/Local override applied/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Preview Safe Audit CSV/i }));
    expect(screen.getByText(/"Timestamp","Action","Target","Detail"/i)).toBeTruthy();
  });
});
