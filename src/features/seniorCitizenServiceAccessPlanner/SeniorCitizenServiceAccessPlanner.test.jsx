// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import SeniorCitizenServiceAccessPlanner from './SeniorCitizenServiceAccessPlanner.jsx';
import { GOVERNANCE_ROLES } from './schema.js';
import { clearPlannerState } from './storage.js';

function renderPlanner(props = {}) {
  return render(
    <MemoryRouter>
      <SeniorCitizenServiceAccessPlanner {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  clearPlannerState();
});

afterEach(() => {
  cleanup();
  clearPlannerState();
});

describe('SeniorCitizenServiceAccessPlanner workspace', () => {
  it('renders single h1, informational boundary, 14567/112 banner, official links, dates and uncertainty badges', () => {
    const { container } = renderPlanner();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(screen.getByText(/Informational Guidance Only — Not an Official Decision/i)).toBeTruthy();
    expect(screen.getByText('14567')).toBeTruthy();
    expect(screen.getByText('112')).toBeTruthy();
    expect(screen.getAllByText('Verified Fresh').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Conflicting Sources').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Published:/i).length).toBeGreaterThan(0);
    expect(container.querySelector('a[href^="https://"]')).toBeTruthy();
  });

  it('supports keyboard tablist navigation and switches language & large-text accessibility modes', () => {
    const { container } = renderPlanner();
    const queueTab = screen.getByRole('tab', { name: /Service & Escalation Queue/i });
    queueTab.focus();
    fireEvent.keyDown(queueTab, { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: /Review & Ambiguity/i }).getAttribute('aria-selected')).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: /Larger Text/i }));
    expect(container.querySelector('.sc-workspace--large-text')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/वरिष्ठ नागरिक सेवा पहुंच समन्वय/i)).toBeTruthy();
  });

  it('filters pathways by uncertainty state and clears filters cleanly', () => {
    renderPlanner();
    fireEvent.change(screen.getByLabelText(/Source Uncertainty/i), {
      target: { value: 'stale' },
    });
    expect(screen.getByText(/Legacy State Pension Portal Mirror/i)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Search pathway/i), {
      target: { value: 'nonexistent-xyz' },
    });
    expect(screen.getByText(/No coordination pathways match/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Clear filters/i }));
    expect(screen.getAllByText(/Elderline 14567 Triage/i).length).toBeGreaterThan(0);
  });

  it('enforces role controls and blocks self-approval via separation of duties', () => {
    renderPlanner({
      initialTab: 'review',
      initialRole: GOVERNANCE_ROLES.ESCALATION_REVIEWER,
    });
    fireEvent.change(screen.getByLabelText(/Select pathway to review/i), {
      target: { value: 'SC-NAT-LEGAL' },
    });
    fireEvent.change(screen.getByLabelText(/Masked Handle/i), {
      target: { value: 'SC-DFT-01' },
    });
    expect(screen.getByText(/Separation of duties: drafter handle SC-DFT-01/i)).toBeTruthy();
  });

  it('blocks invalid intake URLs and credential prompts with clear privacy alerts', () => {
    renderPlanner({
      initialTab: 'intake',
      initialRole: GOVERNANCE_ROLES.CASE_DRAFTER,
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS Source URL/i), {
      target: { value: 'https://nsap.nic.in.evil.example/' },
    });
    fireEvent.change(screen.getByLabelText(/Non-sensitive summary/i), {
      target: { value: 'Please enter your OTP right now' },
    });
    expect(screen.getByRole('alert').textContent).toContain('Privacy block');
    expect(screen.getByRole('alert').textContent).toContain('Source URL rejected');
  });

  it('validates policy configuration bounds and shows error feedback', () => {
    renderPlanner({
      initialTab: 'policy',
      initialRole: GOVERNANCE_ROLES.PUBLISHING_APPROVER,
    });
    fireEvent.change(screen.getByLabelText(/Review cadence/i), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('button', { name: /Save Jurisdiction Policy/i }));
    expect(screen.getByRole('alert').textContent).toContain('between 14 and 365 days');
  });

  it('renders offline notice, loading state, and error/retry recovery state', () => {
    const first = renderPlanner({ simulateOffline: true });
    expect(screen.getByText(/Offline Mode:/i)).toBeTruthy();
    first.unmount();

    const second = renderPlanner({ initialLoadState: 'loading' });
    expect(screen.getByText(/Loading service coordination workspace/i)).toBeTruthy();
    second.unmount();

    renderPlanner({ simulateLoadError: true });
    expect(screen.getByText(/Unable to load planner data/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Reload defaults/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });
});
