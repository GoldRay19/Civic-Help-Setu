// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import CropProcurementTokenPaymentTracker from './CropProcurementTokenPaymentTracker.jsx';

describe('CropProcurementTokenPaymentTracker', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it('updates state, crop season, and flags season mismatch with non-live disclosure', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CropProcurementTokenPaymentTracker referenceDate="2026-12-30" />
      </MemoryRouter>,
    );

    expect(screen.getByText('No Live Portal Status')).toBeTruthy();
    expect(screen.getByText(/cannot verify real-time token or payment status/i)).toBeTruthy();

    await user.selectOptions(screen.getByLabelText(/State \/ Jurisdiction/i), 'MP');
    await user.selectOptions(screen.getByLabelText(/Crop Season/i), 'rabi');
    expect(screen.getByText(/MP e-Uparjan/i)).toBeTruthy();
    expect(screen.getByText(/Season mismatch notice/i)).toBeTruthy();
  });

  it('handles cancelled token status and records reason with escalation badge', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CropProcurementTokenPaymentTracker
          initialTab="token"
          referenceDate="2026-12-30"
        />
      </MemoryRouter>,
    );

    await user.selectOptions(
      screen.getByLabelText(/Token \/ Appointment Status/i),
      'cancelled_by_portal',
    );
    await user.type(
      screen.getByLabelText(/Cancellation \/ Reschedule Reason/i),
      'Portal outage on slot day',
    );

    expect(
      screen.getByText('Cancelled by portal / system error', { selector: 'span' }),
    ).toBeTruthy();
    expect(screen.getByText(/Re-booking Needed/i)).toBeTruthy();
    expect(screen.getByText(/Escalation Recommended/i)).toBeTruthy();
    expect(screen.getByText(/Portal outage on slot day/i)).toBeTruthy();
  });

  it('detects payment mismatch shortfall and flags escalation in payment checker', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CropProcurementTokenPaymentTracker
          initialTab="payment"
          referenceDate="2026-12-30"
        />
      </MemoryRouter>,
    );

    await user.selectOptions(
      screen.getByLabelText(/Payment Status \(Self-Reported\)/i),
      'partially_paid',
    );
    await user.type(screen.getByLabelText(/Procurement \/ J-Form Date/i), '2026-12-15');
    await user.type(screen.getByLabelText(/Accepted Quantity/i), '20');
    await user.type(screen.getByLabelText(/Notified Rate per Quintal/i), '2500');
    await user.type(screen.getByLabelText(/Actual Bank Credit Received/i), '42000');

    expect(screen.getByText(/Payment mismatch — short payment detected/i)).toBeTruthy();
    expect(screen.getByText(/Mismatch Flagged/i)).toBeTruthy();
    expect(screen.getByText(/Past Indicative SLA/i)).toBeTruthy();
    expect(screen.getByText(/shortfall ₹8000\.00/i)).toBeTruthy();
  });

  it('shows unavailable portal fallback actions, offline banner, and recovers from load error', async () => {
    const user = userEvent.setup();
    const { rerender, unmount } = render(
      <MemoryRouter>
        <CropProcurementTokenPaymentTracker
          initialPortalStatus="unavailable"
          referenceDate="2026-12-30"
        />
      </MemoryRouter>,
    );

    expect(
      screen.getByText(/Official portal reported unavailable — switch to documented offline channels/i),
    ).toBeTruthy();
    expect(screen.getByText(/1800-180-1551/)).toBeTruthy();

    rerender(
      <MemoryRouter>
        <CropProcurementTokenPaymentTracker simulateOffline referenceDate="2026-12-30" />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Offline mode active/i)).toBeTruthy();

    unmount();
    render(
      <MemoryRouter>
        <CropProcurementTokenPaymentTracker initialLoadState="loading" />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Loading procurement tracker/i)).toBeTruthy();

    cleanup();
    render(
      <MemoryRouter>
        <CropProcurementTokenPaymentTracker simulateLoadError />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Unable to initialize tracker/i)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: /Retry|Try Again/i }));
    expect(screen.getByRole('tablist')).toBeTruthy();
  });

  it('persists receipt checklist progress, masks PII in local log, and clears local data', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CropProcurementTokenPaymentTracker
          initialTab="receipts"
          referenceDate="2026-12-30"
        />
      </MemoryRouter>,
    );

    await user.click(screen.getByLabelText(/Registration acknowledgement slip/i));
    expect(screen.getByText(/1 of 9/i)).toBeTruthy();

    await user.type(screen.getByLabelText(/Token \/ Receipt \/ Docket Ref/i), 'TOK-2026-4821');
    await user.type(
      screen.getByLabelText(/Notes \(PII auto-redacted locally\)/i),
      'Mobile 9876543210 reported outage',
    );
    await user.click(screen.getByRole('button', { name: /Save Masked Log Entry/i }));

    expect(screen.getByText('****4821')).toBeTruthy();
    expect(screen.getByText(/\[MOBILE-REDACTED\]/)).toBeTruthy();
    expect(screen.queryByText(/9876543210/)).toBeNull();

    await user.click(screen.getByRole('button', { name: /Preview Safe Summary JSON/i }));
    expect(screen.getByLabelText(/Safe redacted summary JSON/i).textContent).toContain(
      '"liveIntegrationAvailable": false',
    );

    await user.click(screen.getByRole('button', { name: /Clear All Local Data/i }));
    expect(screen.getByText(/0 of 9/i)).toBeTruthy();
  });

  it('supports keyboard navigation across tabs', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CropProcurementTokenPaymentTracker referenceDate="2026-12-30" />
      </MemoryRouter>,
    );

    const firstTab = screen.getByRole('tab', { name: /Workflow & Setup/i });
    firstTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(
      screen.getByRole('tab', { name: /Token & Quality/i }).getAttribute('aria-selected'),
    ).toBe('true');

    await user.keyboard('{End}');
    expect(
      screen.getByRole('tab', { name: /Channels & Escalation/i }).getAttribute('aria-selected'),
    ).toBe('true');

    await user.keyboard('{Home}');
    expect(firstTab.getAttribute('aria-selected')).toBe('true');
  });
});
