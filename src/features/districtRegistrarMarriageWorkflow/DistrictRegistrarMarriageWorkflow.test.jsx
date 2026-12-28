// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DistrictRegistrarMarriageWorkflow from './DistrictRegistrarMarriageWorkflow.jsx';
import { clearTrackerState } from './storage.js';

function renderWorkflow(props = {}) {
  return render(
    <MemoryRouter>
      <DistrictRegistrarMarriageWorkflow {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  clearTrackerState();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearTrackerState();
});

describe('DistrictRegistrarMarriageWorkflow UI (#6474)', () => {
  it('renders non-impersonation notice, source health summary, and jurisdiction controls', () => {
    renderWorkflow();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      /District Registrar Marriage Certificate Correction/i,
    );
    expect(screen.getByText(/Not a Government Filing Portal/i)).toBeTruthy();
    expect(screen.getByText(/does NOT submit marriage applications/i)).toBeTruthy();
    expect(screen.getByText(/Stale \(>180d\):/i)).toBeTruthy();
    expect(screen.getByText(/Unavailable:/i)).toBeTruthy();
    expect(screen.getByLabelText(/State \/ Union Territory/i)).toBeTruthy();
  });

  it('switches state, workflow type, and displays stale/unavailable source warning', () => {
    renderWorkflow();
    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'UP' },
    });
    expect(screen.getByText(/Source verification warning/i)).toBeTruthy();
    expect(screen.getByText(/Stamp and Registration Department, Government of Uttar Pradesh/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/What do you need help with\?/i), {
      target: { value: 'rejection_escalation' },
    });
    fireEvent.change(screen.getByLabelText(/Applicable Legal Framework/i), {
      target: { value: 'special_marriage_act' },
    });
    expect(screen.getByText(/30-day statutory deadline/i)).toBeTruthy();
    expect(screen.getByText(/CPGRAMS/i)).toBeTruthy();
  });

  it('handles official source search, flagged filter, and empty state reset', () => {
    renderWorkflow({ initialTab: 'sources' });
    fireEvent.change(screen.getByLabelText(/Verification status/i), {
      target: { value: 'unavailable' },
    });
    expect(screen.getByText(/e-Nagar Gujarat/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Search sources/i), {
      target: { value: 'zzzz-no-match' },
    });
    expect(screen.getByText(/No matching official sources/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Reset filters/i }));
    expect(screen.getByText(/Special Marriage Act, 1954/i)).toBeTruthy();
  });

  it('supports keyboard tablist navigation and locale toggle', () => {
    renderWorkflow();
    const plannerTab = screen.getByRole('tab', { name: /Workflow Planner/i });
    plannerTab.focus();
    fireEvent.keyDown(plannerTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Official Sources/i }).getAttribute('aria-selected')).toBe(
      'true',
    );
    fireEvent.keyDown(screen.getByRole('tab', { name: /Official Sources/i }), { key: 'End' });
    expect(screen.getByRole('tab', { name: /Plain-Language Glossary/i }).getAttribute('aria-selected')).toBe(
      'true',
    );

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/जिला रजिस्ट्रार विवाह प्रमाण पत्र सुधार/i)).toBeTruthy();
  });

  it('shows loading and error states with retry recovery', () => {
    const { unmount } = renderWorkflow({ initialLoadState: 'loading' });
    expect(screen.getByRole('status')).toHaveTextContent(/Loading marriage registrar workflow/i);
    unmount();

    renderWorkflow({ simulateLoadError: true });
    expect(screen.getByRole('alert')).toHaveTextContent(/SOURCE_SNAPSHOT_UNAVAILABLE/i);
    fireEvent.click(screen.getByRole('button', { name: /Retry loading workflow/i }));
    expect(screen.getByRole('heading', { name: /Jurisdiction & Workflow Selector/i })).toBeTruthy();
  });

  it('validates tracker entries, redacts sensitive notes, loads sample data, and clears data', () => {
    renderWorkflow({ initialTab: 'tracker' });
    expect(screen.getByText(/No local preparation entries yet/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Masked reference/i), {
      target: { value: '1234567890' },
    });
    fireEvent.change(screen.getByLabelText(/Short non-sensitive title/i), {
      target: { value: 'Typo check' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save masked entry locally/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Mask the middle portion/i);

    fireEvent.change(screen.getByLabelText(/Masked reference/i), {
      target: { value: 'DL-****-777' },
    });
    fireEvent.change(screen.getByLabelText(/Notes/i), {
      target: { value: 'Phone 9876543210 aadhaar 1234 5678 9012' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save masked entry locally/i }));
    expect(screen.getByText(/Privacy redaction applied/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-AADHAAR\]/i)).toBeTruthy();
    expect(screen.getByText(/User Entered · Not Officially Confirmed/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Load illustrative sample cases/i }));
    expect(screen.getAllByText(/Illustrative Sample · Not Official/i).length).toBeGreaterThanOrEqual(2);

    fireEvent.click(screen.getByRole('button', { name: /Clear local data/i }));
    expect(screen.getByText(/No local preparation entries yet/i)).toBeTruthy();
  });

  it('persists document checklist progress locally', () => {
    renderWorkflow({ initialTab: 'documents' });
    const firstCheckbox = screen.getAllByRole('checkbox')[0];
    fireEvent.click(firstCheckbox);
    expect(firstCheckbox.checked).toBe(true);
    expect(screen.getByText(/1 of \d+ checked locally/i)).toBeTruthy();
  });
});
