// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ExamRevaluationPlannerSection from './ExamRevaluationPlannerSection.jsx';

const renderPlanner = (props = {}) =>
  render(
    <MemoryRouter>
      <ExamRevaluationPlannerSection {...props} />
    </MemoryRouter>
  );

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe('ExamRevaluationPlannerSection integration', () => {
  it('renders disclaimer, status integrity legend, and process comparison table', () => {
    renderPlanner();
    expect(screen.getByRole('heading', { name: /board-specific revaluation/i })).toBeTruthy();
    expect(screen.getByText(/not a government authority/i)).toBeTruthy();
    expect(screen.getByText(/never files applications/i)).toBeTruthy();
    expect(screen.getByText(/Scrutiny \/ Re-totaling \/ Marks Verification/i)).toBeTruthy();
    expect(screen.getByText(/Answer Script Photocopy/i)).toBeTruthy();
  });

  it('supports keyboard arrow navigation across planner tabs', () => {
    renderPlanner();
    const overviewTab = screen.getByRole('tab', { name: /process distinctions/i });
    overviewTab.focus();
    fireEvent.keyDown(overviewTab, { key: 'ArrowRight' });
    const recordsTab = screen.getByRole('tab', { name: /authority records/i });
    expect(recordsTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(recordsTab);
  });

  it('displays stale, conflicting, incomplete, and unavailable status flags and empty filter recovery', () => {
    renderPlanner();
    fireEvent.click(screen.getByRole('tab', { name: /authority records/i }));
    expect(screen.getByText(/Stale — needs re-verification/i)).toBeTruthy();
    expect(screen.getByText(/Conflicting — review required/i)).toBeTruthy();
    expect(screen.getByText(/Incomplete metadata/i)).toBeTruthy();
    expect(screen.getByText(/Directory unavailable/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/search board or code/i), {
      target: { value: 'zzzz-no-such-board' },
    });
    expect(screen.getByText(/no authority records match/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(screen.getByText(/CBSE Board Post-Result/i)).toBeTruthy();
  });

  it('requires selecting a single authority boundary before showing checklist and labels user notes clearly', () => {
    renderPlanner();
    fireEvent.click(screen.getByRole('tab', { name: /checklist & fee receipts/i }));
    expect(screen.getByText(/select a single examining authority boundary/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/select one examining authority boundary/i), {
      target: { value: 'rec-cbse-national' },
    });
    expect(screen.getByText(/IN-CENTRAL-CBSE/i)).toBeTruthy();
    expect(screen.getByText(/User-entered — NOT official status/i)).toBeTruthy();

    const firstCheckbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(firstCheckbox);
    expect(screen.getByText(/1 of \d+/)).toBeTruthy();

    const sampleOtp = ['otp', ':', '778899'].join(' ');
    fireEvent.change(screen.getByLabelText(/personal preparation notes/i), {
      target: { value: `Keep private ${sampleOtp}` },
    });
    expect(screen.getByRole('alert').textContent).toMatch(/sensitive data detected/i);
  });

  it('enforces validation, duplicate detection, and role checks in the review workflow', () => {
    renderPlanner();
    fireEvent.click(screen.getByRole('tab', { name: /amendments & review/i }));

    // Empty invalid submission shows validation alert
    fireEvent.click(screen.getByRole('button', { name: /validate & add record/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/at least 5 characters/i);

    // Duplicate of seeded CBSE record is rejected
    fireEvent.change(screen.getByLabelText(/notice \/ portal title/i), {
      target: { value: 'CBSE Duplicate Notice Test' },
    });
    fireEvent.change(screen.getByLabelText(/issuing authority/i), {
      target: { value: 'Central Board of Secondary Education (CBSE)' },
    });
    fireEvent.change(screen.getByLabelText(/jurisdiction boundary code/i), {
      target: { value: 'IN-CENTRAL-CBSE' },
    });
    fireEvent.change(screen.getByLabelText(/official https url/i), {
      target: { value: 'https://www.cbse.gov.in' },
    });
    fireEvent.change(screen.getByLabelText(/publication date/i), {
      target: { value: '2026-06-01' },
    });
    fireEvent.change(screen.getByLabelText(/plain-language summary/i), {
      target: { value: 'Attempted duplicate entry pointing to the same CBSE portal URL.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /validate & add record/i }));
    expect(screen.getByRole('alert').textContent).toMatch(/duplicate detected/i);

    // Viewer role is blocked from amending records
    fireEvent.change(screen.getByLabelText(/review workflow role/i), {
      target: { value: 'viewer' },
    });
    fireEvent.click(screen.getByRole('button', { name: /save amendment snapshot/i }));
    expect(screen.getByText(/viewer role cannot amend records/i)).toBeTruthy();
  });

  it('shows multilingual UI labels when switching language', () => {
    renderPlanner();
    fireEvent.change(screen.getByLabelText(/display language/i), {
      target: { value: 'hi' },
    });
    expect(screen.getByText(/बोर्ड-विशिष्ट पुनर्मूल्यांकन/)).toBeTruthy();
    expect(screen.getByText(/अंग्रेज़ी में दिखाए गए हैं/)).toBeTruthy();
  });

  it('surfaces offline notice when offline event fires', () => {
    renderPlanner();
    fireEvent(window, new Event('offline'));
    expect(screen.getByText(/offline mode:/i)).toBeTruthy();
    expect(screen.getByRole('button', { name: /retry sync check/i })).toBeTruthy();
  });
});
