// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import PdsStockDisclosureAnomalyReview from './PdsStockDisclosureAnomalyReview.jsx';
import { clearWorkspaceState } from './storage.js';

afterEach(() => {
  cleanup();
  clearWorkspaceState();
});

function renderApp(props = {}) {
  return render(
    <MemoryRouter>
      <PdsStockDisclosureAnomalyReview {...props} />
    </MemoryRouter>,
  );
}

describe('PdsStockDisclosureAnomalyReview end-to-end user journeys (#7489)', () => {
  it('switches jurisdictions and surfaces conflicting / unavailable rule cautions honestly', async () => {
    const user = userEvent.setup();
    renderApp();

    expect(screen.getByText(/Verified Statutory Baseline/i)).toBeTruthy();

    const stateSelect = screen.getByLabelText(/State \/ UT Jurisdiction/i);
    await user.selectOptions(stateSelect, 'KA');
    expect(screen.getByText(/Unconfirmed \/ Uncertain/i)).toBeTruthy();
    expect(screen.getByText(/Source Freshness \/ Conflict Cautions/i)).toBeTruthy();

    await user.selectOptions(stateSelect, 'OD');
    expect(screen.getByText(/Unavailable from verified snapshot/i)).toBeTruthy();
  });

  it('supports keyboard tab navigation, stock check, config validation, and checklist persistence', async () => {
    const user = userEvent.setup();
    renderApp();

    const tab1 = screen.getByRole('tab', { name: /1\. Workflow & Authority/i });
    tab1.focus();
    fireEvent.keyDown(tab1, { key: 'ArrowRight' });

    const tab2 = screen.getByRole('tab', { name: /2\. Stock & Anomaly Check/i });
    expect(tab2.getAttribute('aria-selected')).toBe('true');

    // Run check with blank fields -> indeterminate rather than assuming zero
    await user.click(screen.getByRole('button', { name: /Run Anomaly Check/i }));
    expect(screen.getByText(/Indeterminate \(missing opening, allocation, or distributed qty\)/i)).toBeTruthy();

    // Update stock values to trigger variance + shortfall
    await user.type(screen.getByLabelText(/Opening Stock \(kg\)/i), '300');
    await user.type(screen.getByLabelText(/Allocation Received \(kg\)/i), '600');
    await user.type(screen.getByLabelText(/Distributed Quantity \(kg\)/i), '280');
    await user.type(screen.getByLabelText(/Displayed Closing Balance \(kg\)/i), '650');
    await user.type(screen.getByLabelText(/Quantity Observed \/ Received \(kg\)/i), '15');
    await user.selectOptions(screen.getByLabelText(/Printed e-PoS Slip Issued\?/i), 'no');
    await user.click(screen.getByRole('button', { name: /Run Anomaly Check/i }));

    expect(screen.getByText(/Closing balance variance exceeds tolerance/i)).toBeTruthy();
    expect(screen.getByText(/Observed shortfall of 5 kg/i)).toBeTruthy();
    expect(screen.getByText(/Printed e-PoS receipt slip not issued/i)).toBeTruthy();

    // Send top signal to register draft
    await user.click(screen.getByRole('button', { name: /Send Top Signal to Review Register Draft/i }));
    expect(screen.getByRole('tab', { name: /4\. Review Register/i }).getAttribute('aria-selected')).toBe('true');
  });

  it('filters official sources and prepares a local source correction draft', async () => {
    const user = userEvent.setup();
    renderApp({ initialTab: 'sources' });

    await user.selectOptions(screen.getByLabelText(/Freshness \/ Quality State/i), 'conflicting');
    expect(screen.getAllByText(/Karnataka Ahara/i).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText(/Conflicting notices: state top-up split/i)).toBeTruthy();

    await user.type(
      screen.getByLabelText(/What changed or needs review\?/i),
      'Updated Karnataka circular clarifying rice vs DBT cash option.',
    );
    await user.click(screen.getByRole('button', { name: /Prepare Correction Draft/i }));
    expect(screen.getByText(/Local source correction draft prepared/i)).toBeTruthy();
  });

  it('manages register entries, PII redaction, state transitions, sample loading, exports, and data purge', async () => {
    const user = userEvent.setup();
    renderApp({ initialTab: 'register' });

    // Reject invalid phone reference
    await user.type(screen.getByLabelText(/Masked Review Ref/i), '9876543210');
    await user.type(screen.getByLabelText(/Short Summary/i), 'Short');
    await user.click(screen.getByRole('button', { name: /Save Review Entry Locally/i }));
    expect(screen.getByRole('alert')).toBeTruthy();

    // Submit valid entry with PII in notes -> redacted automatically
    await user.clear(screen.getByLabelText(/Masked Review Ref/i));
    await user.type(screen.getByLabelText(/Masked Review Ref/i), 'PDS-REV-2026-099');
    await user.clear(screen.getByLabelText(/Short Summary/i));
    await user.type(screen.getByLabelText(/Short Summary/i), 'Board balance mismatch observed');
    await user.type(
      screen.getByLabelText(/Evidence Notes/i),
      'Cardholder: Asha Devi phone 9876543210 Aadhaar 1234 5678 9012',
    );
    await user.click(screen.getByRole('button', { name: /Save Review Entry Locally/i }));

    expect(screen.getByText(/Redacted sensitive patterns/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-AADHAAR\]/i)).toBeTruthy();

    // Transition review state from intake -> evidence_pending
    await user.click(screen.getByRole('button', { name: /Move to: Evidence Pending/i }));
    expect(screen.getAllByText(/Evidence Pending/i).length).toBeGreaterThanOrEqual(1);

    // Load illustrative samples + preview CSV export
    await user.click(screen.getByRole('button', { name: /Load Illustrative Samples/i }));
    expect(screen.getByText(/PDS-REV-UP-2026-001/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Preview CSV/i }));
    expect(screen.getByText(/Export Preview \(Local Only\)/i)).toBeTruthy();

    // Delete local data
    await user.click(screen.getByRole('button', { name: /Delete Saved Local Data/i }));
    expect(screen.getByText(/No review records yet/i)).toBeTruthy();
  });

  it('keeps unverified community reports separate and allows Hindi toggle and error recovery', async () => {
    const user = userEvent.setup();
    renderApp({ initialTab: 'community' });

    await user.type(
      screen.getByLabelText(/Factual Observation/i),
      'Morning queue closed early; contact 9876543210 noted for removal.',
    );
    await user.click(screen.getByRole('button', { name: /Add Unverified Observation/i }));
    expect(screen.getByText(/Unverified community observation saved separately/i)).toBeTruthy();
    expect(screen.getByText(/\[REDACTED-PHONE\]/i)).toBeTruthy();

    // Language toggle
    await user.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('सार्वजनिक वितरण स्टॉक प्रकटीकरण');

    cleanup();
    renderApp({ simulateLoadError: true });
    expect(screen.getByText(/Could not load PDS review catalog/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Retry|Try Again/i }));
    expect(screen.getByRole('heading', { name: /Jurisdiction, Entitlement Baseline/i })).toBeTruthy();
  });
});
