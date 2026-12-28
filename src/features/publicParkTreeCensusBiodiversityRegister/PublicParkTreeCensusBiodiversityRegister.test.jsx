// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PublicParkTreeCensusBiodiversityRegister from './PublicParkTreeCensusBiodiversityRegister.jsx';
import { clearCorrectionReport, clearWorkflowDraft } from './storage.js';

afterEach(() => {
  cleanup();
  clearWorkflowDraft();
  clearCorrectionReport();
});

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <PublicParkTreeCensusBiodiversityRegister {...props} />
    </MemoryRouter>,
  );
}

describe('PublicParkTreeCensusBiodiversityRegister UI', () => {
  it('renders accessible header, disclaimer, and point-of-use official metadata', () => {
    renderWorkspace();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /Public Park Tree Census & Urban Biodiversity Maintenance Register/i,
    );
    expect(screen.getByLabelText(/Scope and disclaimer/i).textContent).toMatch(
      /not an emergency dispatch system/i,
    );
    expect(screen.getAllByText(/Last verified/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Rule version/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /https:\/\/www\.mahaforest\.gov\.in\//i })).toBeTruthy();
  });

  it('supports keyboard navigation across ARIA tabs', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    const workflowTab = screen.getByRole('tab', { name: /Guided Workflow/i });
    workflowTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(
      screen.getByRole('tab', { name: /Sample Register/i }).getAttribute('aria-selected'),
    ).toBe('true');
    await user.keyboard('{End}');
    expect(
      screen.getByRole('tab', { name: /Status & Escalation/i }).getAttribute('aria-selected'),
    ).toBe('true');
    await user.keyboard('{Home}');
    expect(workflowTab.getAttribute('aria-selected')).toBe('true');
  });

  it('handles loading, error + retry, offline, and empty filter states', async () => {
    const user = userEvent.setup();
    const { unmount } = renderWorkspace({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading park tree census guide/i)).toBeTruthy();
    unmount();

    renderWorkspace({ initialLoadState: 'error' });
    expect(screen.getByRole('alert').textContent).toMatch(/Unable to load preview/i);
    await user.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByRole('tab', { name: /Guided Workflow/i })).toBeTruthy();

    await user.click(screen.getByLabelText(/Simulate offline view/i));
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: /Sample Register/i }));
    await user.type(screen.getByLabelText(/Search park, authority, or notes/i), 'zzz-no-match');
    expect(screen.getByText(/No matching sample register records/i)).toBeTruthy();

    await user.click(screen.getAllByRole('button', { name: /Clear filters/i })[0]);
    expect(screen.getByText(/Sample Neighbourhood Garden A/i)).toBeTruthy();
  });

  it('shows hazard safety alert and validates/redacts local preparation drafts', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    fireEvent.change(screen.getByLabelText(/What do you need help with/i), {
      target: { value: 'hazard_safety' },
    });
    expect(screen.getByRole('alert').textContent).toMatch(/not an emergency dispatch system/i);

    await user.click(screen.getByRole('button', { name: /Validate & Save Local Draft/i }));
    expect(screen.getByText(/Enter at least 3 characters describing the public park/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/Park name or general label/i), 'Ward 9 Park');
    await user.type(
      screen.getByLabelText(/Factual observation note/i),
      'Large branch cracked near gate; contact 9876543210.',
    );
    await user.click(screen.getByRole('button', { name: /Validate & Save Local Draft/i }));

    expect(screen.getByText(/Sensitive text was automatically redacted/i)).toBeTruthy();
    expect(screen.getAllByText(/local_draft_unverified/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/9876543210/)).toBeNull();
  });

  it('switches UI copy to Hindi and validates correction report form', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    fireEvent.change(screen.getByLabelText(/Language/i), {
      target: { value: 'hi' },
    });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toMatch(
      /सार्वजनिक पार्क वृक्ष गणना/,
    );

    await user.click(screen.getByRole('tab', { name: /स्थिति और एस्केलेशन/i }));
    await user.click(screen.getByRole('button', { name: /Save Correction Draft Locally/i }));
    expect(screen.getByText(/Specify which source, rule, or register entry/i)).toBeTruthy();
  });
});
