// @vitest-environment jsdom
import { describe, expect, it, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ChildWelfareReferralGovernance from './ChildWelfareReferralGovernance.jsx';
import { clearGovernanceState } from './storage.js';
import { GOVERNANCE_ROLES } from './schema.js';

afterEach(() => {
  cleanup();
  clearGovernanceState();
});

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <ChildWelfareReferralGovernance {...props} />
    </MemoryRouter>,
  );
}

describe('ChildWelfareReferralGovernance interactive UI (#7503)', () => {
  it('renders banners, KPIs, official links, filters, and supports keyboard tab navigation', () => {
    renderWorkspace();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'Child Welfare Service Referral Directory Governance System',
    );
    expect(screen.getByText(/Immediate Child Safety Emergency/i)).toBeTruthy();
    expect(screen.getByText(/CW-NAT-1098/)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Workflow stage/i), {
      target: { value: 'ambiguity_hold' },
    });
    expect(screen.getByText(/CW-DL-DCPU05/)).toBeTruthy();
    expect(screen.queryByText(/CW-NAT-1098/)).toBeNull();

    const firstTab = screen.getByRole('tab', { name: /Directory & Queue/i });
    firstTab.focus();
    fireEvent.keyDown(firstTab, { key: 'ArrowRight' });
    const reviewTab = screen.getByRole('tab', { name: /Review & Ambiguity/i });
    expect(reviewTab.getAttribute('aria-selected')).toBe('true');
  });

  it('switches to Hindi, toggles session-only mode, and handles loading/error retry states', () => {
    renderWorkspace({ initialLoadState: 'loading' });
    expect(
      screen.getByText(/Loading child welfare referral governance workspace/i),
    ).toBeTruthy();
    cleanup();

    renderWorkspace({ simulateLoadError: true });
    expect(
      screen.getByText(/Could not load referral governance workspace/i),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }));
    expect(screen.getByText(/CW-NAT-1098/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain(
      'बाल कल्याण सेवा रेफरल निर्देशिका शासन प्रणाली',
    );

    const sessionBtn = screen.getByRole('button', { name: /सत्र-केवल मोड: बंद/i });
    fireEvent.click(sessionBtn);
    expect(
      screen.getByRole('button', { name: /सत्र-केवल मोड: चालू/i }).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('enforces role-based disabled actions and separation-of-duties blocking in Review tab', () => {
    renderWorkspace({ initialTab: 'review', initialRole: GOVERNANCE_ROLES.DRAFTER });
    fireEvent.change(screen.getByLabelText(/Active record/i), {
      target: { value: 'CW-NAT-CARA' },
    });
    const approveBtn = screen.getByRole('button', {
      name: /Approve Safeguarding & Forward to A11y\/Legal/i,
    });
    expect(approveBtn.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/Acting Governance Role/i), {
      target: { value: GOVERNANCE_ROLES.SAFEGUARDING_REVIEWER },
    });
    expect(approveBtn.disabled).toBe(false);

    fireEvent.change(screen.getByLabelText(/Masked Actor Handle/i), {
      target: { value: 'CW-DFT-01' },
    });
    expect(approveBtn.disabled).toBe(true);
  });

  it('blocks credential prompts and spoofed URLs in New Record & Privacy intake', () => {
    renderWorkspace({ initialTab: 'intake' });
    fireEvent.change(screen.getByLabelText(/Record title/i), {
      target: { value: 'Test CWC Desk' },
    });
    fireEvent.change(screen.getByLabelText(/Informational service summary/i), {
      target: { value: 'Please enter your OTP and child name: Aarav' },
    });
    fireEvent.change(screen.getByLabelText(/Official HTTPS source URL/i), {
      target: { value: 'https://wcd.gov.in.evil.example/' },
    });
    expect(screen.getByText(/Live Privacy Safeguard Alert/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Save Local Draft Record/i }));
    expect(screen.getByText(/Validation Blocked Save/i)).toBeTruthy();
  });

  it('shows offline banner safely when offline prop is set', () => {
    renderWorkspace({ simulateOffline: true });
    expect(screen.getByText(/You are currently offline/i)).toBeTruthy();
  });
});
