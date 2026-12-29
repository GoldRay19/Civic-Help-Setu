// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import SeedFertilizerDealerVerification from './SeedFertilizerDealerVerification.jsx';
import { clearWorkspaceState } from './storage.js';

function renderWorkspace(props = {}) {
  return render(
    <MemoryRouter>
      <SeedFertilizerDealerVerification workspaceKey="test-suite" {...props} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  clearWorkspaceState('test-suite');
});

afterEach(() => {
  cleanup();
});

describe('SeedFertilizerDealerVerification interactive UI & a11y (#6449)', () => {
  it('renders a single h1, safeguard disclaimers, privacy warning, and freshness alert banner', () => {
    renderWorkspace();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByText(/does NOT submit or legally verify/i)).toBeTruthy();
    expect(screen.getByText(/Never enter passwords, OTPs/i)).toBeTruthy();
    expect(screen.getByText(/Source freshness & availability check/i)).toBeTruthy();
    expect(screen.getByText(/stale\/overdue/i)).toBeTruthy();
    expect(screen.getByText(/unavailable\/legacy/i)).toBeTruthy();
  });

  it('supports WAI-ARIA keyboard tab switching (ArrowRight, ArrowLeft, End, Home)', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    const dealerTab = screen.getByRole('tab', { name: /1\. Dealer Check/i });
    const packageTab = screen.getByRole('tab', { name: /2\. Stock, Package/i });
    const complaintTab = screen.getByRole('tab', { name: /3\. Complaint & Evidence/i });
    const escalationTab = screen.getByRole('tab', { name: /4\. Escalation & Sources/i });

    dealerTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(packageTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(packageTab);

    await user.keyboard('{End}');
    expect(escalationTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(escalationTab);

    await user.keyboard('{ArrowLeft}');
    expect(complaintTab.getAttribute('aria-selected')).toBe('true');

    await user.keyboard('{Home}');
    expect(dealerTab.getAttribute('aria-selected')).toBe('true');
  });

  it('filters portals and sample fixtures by state and displays helpful empty state for missing sample fixture', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.selectOptions(screen.getByLabelText(/State \/ Union Territory/i), 'GJ');
    expect(screen.getByText(/Gujarat iKhedut Portal/i)).toBeTruthy();
    expect(screen.getByText(/No synthetic sample fixtures match/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Show all sample fixtures/i }));
    expect(screen.getByText(/Sample Krishi Kendra A/i)).toBeTruthy();
  });

  it('warns on sensitive data in guided lookup and flags red flags in authorization self-check', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    const lookupInput = screen.getByLabelText(/Licence number note/i);
    await user.type(lookupInput, '9876543210');
    expect(screen.getByText(/Privacy warning: detected 10-digit mobile number/i)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Show official portal steps/i }));
    expect(screen.getByText(/Sensitive pattern detected — cleared from note preview/i)).toBeTruthy();

    await user.clear(lookupInput);
    await user.type(lookupInput, 'SYN-MH-2026-0001');
    await user.click(screen.getByRole('button', { name: /Show official portal steps/i }));
    expect(screen.getByText(/does not connect to live government licence APIs/i)).toBeTruthy();

    const firstFieldset = screen.getAllByRole('group')[0];
    await user.click(within(firstFieldset).getByLabelText(/No \/ missing/i));
    expect(screen.getByText(/key red flag/i)).toBeTruthy();
  });

  it('updates package checklist progress bar and displays statutory forms table', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.click(screen.getByRole('tab', { name: /2\. Stock, Package/i }));
    await user.selectOptions(screen.getByLabelText(/Checklist scope/i), 'seeds');
    const checkbox = screen.getByLabelText(/official label\/mark/i);
    await user.click(checkbox);

    const progress = screen.getByRole('progressbar', {
      name: /Package and invoice verification progress/i,
    });
    expect(Number(progress.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
    expect(screen.getByText('Form B')).toBeTruthy();
    expect(screen.getByText('Form M')).toBeTruthy();
    expect(screen.getByText('Form O')).toBeTruthy();
  });

  it('validates complaint draft form, warns & redacts PII on save, masks references, and deletes draft', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.click(screen.getByRole('tab', { name: /3\. Complaint & Evidence/i }));
    await user.click(screen.getByRole('button', { name: /Save local draft/i }));

    expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(4);
    expect(screen.getByLabelText(/District \*/i).getAttribute('aria-invalid')).toBe('true');

    await user.selectOptions(screen.getByLabelText(/State \/ UT \*/i), 'BR');
    await user.type(screen.getByLabelText(/District \*/i), 'Sample District');
    await user.type(screen.getByLabelText(/Product \/ seed variety/i), 'DAP 18-46-0');
    await user.type(screen.getByLabelText(/Displayed licence ref/i), 'BR-FERT-2026-8844');
    await user.type(screen.getByLabelText(/Batch \/ lot \/ tag ref/i), 'LOT-9911-3322');
    await user.type(
      screen.getByLabelText(/Factual description/i),
      'Shop refused Form M slip and mentioned phone 9876543210 verbally.',
    );

    expect(screen.getByText(/Sensitive identifier detected/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Save local draft/i }));

    expect(screen.getByText(/Saved Local Drafts \(1\)/i)).toBeTruthy();
    expect(screen.getByText(/Sensitive text redacted/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();
    expect(screen.queryByText(/BR-FERT-2026-8844/)).toBeNull();
    expect(screen.getByText(/\*{3,}8844/)).toBeTruthy();

    await user.click(screen.getByRole('button', { name: /Delete draft/i }));
    expect(screen.getByText(/Saved Local Drafts \(0\)/i)).toBeTruthy();
  });

  it('shows multi-state escalation ladder and filters stale/unavailable sources in Tab 4', async () => {
    const user = userEvent.setup();
    renderWorkspace();

    await user.click(screen.getByRole('tab', { name: /4\. Escalation & Sources/i }));
    await user.selectOptions(screen.getByLabelText(/State \/ UT/i), 'TS');
    expect(screen.getAllByText(/agriolms\.telangana\.gov\.in/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/1800-180-1551/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/1915/).length).toBeGreaterThanOrEqual(1);

    await user.selectOptions(screen.getByLabelText(/Freshness status/i), 'unavailable');
    expect(screen.getByText(/SeedNet India/i)).toBeTruthy();
    expect(screen.getByText(/link withheld/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/Search sources/i), 'no-match-source-xyz');
    expect(screen.getByText(/No official source entries match/i)).toBeTruthy();
  });
});
