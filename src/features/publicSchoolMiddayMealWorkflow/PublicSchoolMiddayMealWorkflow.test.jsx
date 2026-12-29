// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PublicSchoolMiddayMealWorkflow from './PublicSchoolMiddayMealWorkflow.jsx';
import { clearWorkflowState } from './storage.js';

afterEach(() => {
  cleanup();
  clearWorkflowState();
});

function renderWorkflow(props = {}) {
  return render(
    <MemoryRouter>
      <PublicSchoolMiddayMealWorkflow {...props} />
    </MemoryRouter>,
  );
}

describe('PublicSchoolMiddayMealWorkflow component', () => {
  it('renders a single h1, independent disclaimer, and emergency 112/108 notice', () => {
    renderWorkflow();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/NOT affiliated with any government department/i)).toBeTruthy();
    expect(screen.getByText(/call 112 \/ 108 first/i)).toBeTruthy();
  });

  it('updates routing caveats dynamically for jurisdiction, school type, concern, and flags', () => {
    renderWorkflow();
    fireEvent.change(screen.getByLabelText(/State \/ UT/i), { target: { value: 'unlisted' } });
    expect(screen.getByText(/State-specific portal not bundled yet/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/School management type/i), {
      target: { value: 'private_unaided' },
    });
    expect(screen.getByText(/Private unaided school — outside routine PM POSHAN/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Primary concern/i), {
      target: { value: 'inclusion_barriers' },
    });
    expect(screen.getByText(/Child rights & non-discrimination threshold/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Suspected acute illness/i));
    expect(screen.getByText(/Emergency medical care first \(112 \/ 108\)/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/Concern about retaliation/i));
    expect(screen.getByText(/Anonymity & retaliation-safety tips enabled/i)).toBeTruthy();
  });

  it('supports keyboard navigation across tabs (ArrowRight/ArrowLeft/End/Home)', () => {
    renderWorkflow();
    const firstTab = screen.getByRole('tab', { name: 'Routing' });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Evidence Checklist' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Evidence Checklist' }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Flag Data Issue' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Flag Data Issue' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Routing' }).getAttribute('aria-selected')).toBe('true');
  });

  it('tracks checklist items and shows live redaction warning + consent-gated local save', () => {
    renderWorkflow();
    fireEvent.click(screen.getByRole('tab', { name: 'Evidence Checklist' }));
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[2]);
    expect(screen.getByText(/1 \/ \d+ checked/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Follow-Up & Draft' }));
    const saveBtn = screen.getByRole('button', { name: /Save redacted draft locally/i });
    expect(saveBtn.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/Objective observation note/i), {
      target: { value: 'Child Name: Rohan phone 9876543210 water tap dry' },
    });
    expect(screen.getByText(/Automatic child-identity redaction active/i)).toBeTruthy();

    fireEvent.click(screen.getByLabelText(/I understand drafts stay strictly on this device/i));
    expect(saveBtn.disabled).toBe(false);
    fireEvent.click(saveBtn);
    expect(screen.getByText(/Redacted draft saved locally/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear local draft/i }));
    expect(screen.getByText(/Local draft cleared and storage consent withdrawn/i)).toBeTruthy();
  });

  it('handles source search empty state, reset, and correction form validation', () => {
    renderWorkflow();
    fireEvent.click(screen.getByRole('tab', { name: 'Official Sources' }));
    fireEvent.change(screen.getByLabelText(/Search official sources/i), {
      target: { value: 'zzznomatch999' },
    });
    expect(screen.getByText(/No matching sources found/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Guidelines on PM POSHAN Scheme/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'Flag Data Issue' }));
    fireEvent.click(screen.getByRole('button', { name: /Validate unsent correction note/i }));
    expect(screen.getByText(/at least 10 characters/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What needs updating/i), {
      target: { value: 'Official state education circular link moved to a new HTTPS path.' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS URL/i), {
      target: { value: 'https://dsel.education.gov.in/' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Validate unsent correction note/i }));
    expect(screen.getByText(/Correction note validated \(not sent\)/i)).toBeTruthy();
  });

  it('switches language to Hindi and renders loading/empty/error states with retry', () => {
    const { unmount } = renderWorkflow();
    fireEvent.change(screen.getByLabelText(/Language/i), { target: { value: 'hi' } });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('मध्याह्न भोजन');
    unmount();

    renderWorkflow({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading midday meal workflow/i)).toBeTruthy();
    cleanup();

    renderWorkflow({ initialLoadState: 'error' });
    expect(screen.getByText(/Could not load workflow view/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/Recommended oversight route/i)).toBeTruthy();
    cleanup();

    renderWorkflow({ initialLoadState: 'empty' });
    expect(screen.getByText(/No matching sources found/i)).toBeTruthy();
  });
});
