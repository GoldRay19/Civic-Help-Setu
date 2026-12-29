// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicExamCertificatePlanner from './PublicExamCertificatePlanner.jsx';
import { clearPlannerState } from './storage.js';

afterEach(() => {
  cleanup();
  clearPlannerState();
});

function renderPlanner(props = {}) {
  return render(
    <MemoryRouter>
      <PublicExamCertificatePlanner {...props} />
    </MemoryRouter>,
  );
}

describe('PublicExamCertificatePlanner UI', () => {
  it('renders informational & privacy banners, summary metrics, and case queue', () => {
    renderPlanner();
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Public Examination Certificate Correction & Duplicate Issuance Planner/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/Informational Guidance — Not an Official Board Submission/i)).toBeTruthy();
    expect(screen.getByText(/Privacy-by-Design/i)).toBeTruthy();
    expect(screen.getByText('PEC-CBSE-2026-01')).toBeTruthy();
    expect(screen.getByText('PEC-TNDG-2026-03')).toBeTruthy();
  });

  it('supports keyboard tablist navigation and separates community reports visibly', () => {
    renderPlanner();
    const queueTab = screen.getByRole('tab', { name: /Case Queue/i });
    queueTab.focus();
    fireEvent.keyDown(queueTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Review & Authority/i }).getAttribute('aria-selected')).toBe('true');

    const communityTab = screen.getByRole('tab', { name: /Community Reports \(Unverified\)/i });
    fireEvent.click(communityTab);
    expect(
      screen.getByText(/Unverified Community Reports — Strictly Separate from Official Rules/i),
    ).toBeTruthy();
    expect(screen.getAllByText(/UNVERIFIED — NOT OFFICIAL/i).length).toBeGreaterThanOrEqual(1);
  });

  it('shows separation-of-duties error when same role tries to resolve its own ambiguity hold', () => {
    renderPlanner({ initialTab: 'workbench' });
    const roleSelect = screen.getByLabelText(/Simulated Role/i);
    fireEvent.change(roleSelect, { target: { value: 'source_verifier' } });

    const noteInput = screen.getByPlaceholderText(/Document official circular check/i);
    fireEvent.change(noteInput, {
      target: { value: 'Attempted self-resolution note here' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Resolve Ambiguity/i }));
    expect(screen.getByRole('alert').textContent).toContain('Separation of duties');

    // Switch to another reviewer role -> resolves cleanly
    fireEvent.change(roleSelect, { target: { value: 'compliance_reviewer' } });
    fireEvent.click(screen.getByRole('button', { name: /Resolve Ambiguity/i }));
    expect(screen.getByText(/Recorded ambiguity outcome \(resolved\)/i)).toBeTruthy();
  });

  it('creates a redacted privacy-safe draft and navigates to review workbench', () => {
    renderPlanner({ initialTab: 'intake' });
    fireEvent.change(screen.getByLabelText(/Non-identifying case title/i), {
      target: { value: 'Duplicate Class 12 certificate checklist' },
    });
    fireEvent.change(screen.getByLabelText(/Planning notes/i), {
      target: { value: 'Phone 9876543210 check school forwarding' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Create Local Draft/i }));
    expect(screen.getByText(/Created local draft PEC-CBSE-2026-05/i)).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: /Duplicate Class 12 certificate checklist/i })).toBeTruthy();
  });

  it('supports loading, error/retry, and Hindi language switch', () => {
    renderPlanner({ simulateError: 'Simulated storage load failure' });
    expect(screen.getByRole('alert').textContent).toContain('Simulated storage load failure');
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tab', { name: /Case Queue/i })).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /सार्वजनिक परीक्षा प्रमाणपत्र सुधार और डुप्लीकेट जारी करने का प्लानर/i,
      }),
    ).toBeTruthy();
  });
});
