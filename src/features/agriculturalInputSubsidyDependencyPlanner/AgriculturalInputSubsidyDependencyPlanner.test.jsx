// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AgriculturalInputSubsidyDependencyPlanner from './AgriculturalInputSubsidyDependencyPlanner.jsx';
import { clearPlannerState } from './storage.js';

describe('AgriculturalInputSubsidyDependencyPlanner UI workflow', () => {
  beforeEach(() => {
    clearPlannerState();
  });

  afterEach(() => {
    cleanup();
    clearPlannerState();
  });

  it('renders header, independence notice, and responds to scenario and blocker updates', () => {
    render(
      <MemoryRouter>
        <AgriculturalInputSubsidyDependencyPlanner />
      </MemoryRouter>,
    );

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Agricultural Input Subsidy & Grievance Dependency Planner/i,
      }),
    ).toBeTruthy();
    expect(screen.getByText(/Independent Civic Aid/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/State \/ Union Territory/i), {
      target: { value: 'OTHER' },
    });
    expect(screen.getByText(/Unconfirmed State \/ UT rules/i)).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Applicant Category/i), {
      target: { value: 'tenant_lessee' },
    });
    expect(screen.getByText(/Conflicting tenant \/ sharecropper eligibility rules/i)).toBeTruthy();

    // Mark land record as blocked and verify blocker routing updates.
    fireEvent.change(
      screen.getByLabelText(/Your checked status/i, {
        selector: '#aisdp-node-land_record_link',
      }),
      { target: { value: 'blocked' } },
    );
    expect(screen.getByText(/Triggered by active blocker: "Land Record/i)).toBeTruthy();
  });

  it('supports accessible keyboard navigation across tabs', () => {
    render(
      <MemoryRouter>
        <AgriculturalInputSubsidyDependencyPlanner />
      </MemoryRouter>,
    );

    const plannerTab = screen.getByRole('tab', { name: /Dependency Planner/i });
    const authoritiesTab = screen.getByRole('tab', { name: /Authorities & Escalation/i });
    const checklistTab = screen.getByRole('tab', { name: /Checklist & Local Log/i });

    plannerTab.focus();
    fireEvent.keyDown(plannerTab, { key: 'ArrowRight' });
    expect(authoritiesTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(authoritiesTab, { key: 'End' });
    expect(checklistTab.getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(checklistTab, { key: 'Home' });
    expect(plannerTab.getAttribute('aria-selected')).toBe('true');
  });

  it('keeps official sources isolated and redacts PII in community reports and local logs', () => {
    render(
      <MemoryRouter>
        <AgriculturalInputSubsidyDependencyPlanner />
      </MemoryRouter>,
    );

    // Filter Official Sources and confirm no community badge appears.
    fireEvent.click(screen.getByRole('tab', { name: /Official Sources/i }));
    fireEvent.change(screen.getByLabelText(/Filter by freshness/i), {
      target: { value: 'conflicting' },
    });
    expect(screen.getByText(/Conflicting State Tenant/i)).toBeTruthy();
    expect(screen.queryByText('UNVERIFIED COMMUNITY REPORT')).toBeNull();
    expect(screen.queryByText(/Officially confirmed: No/i)).toBeNull();

    // Submit unverified community note with a phone number.
    fireEvent.click(screen.getByRole('tab', { name: /Community Reports \(Unverified\)/i }));
    fireEvent.change(screen.getByLabelText(/Observation summary/i), {
      target: { value: 'Dealer denied bill and gave phone 9876543210.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save unverified note locally/i }));
    expect(screen.getByText(/\[REDACTED-PHONE\]/)).toBeTruthy();
    expect(screen.getAllByText(/Officially confirmed: No/i).length).toBeGreaterThanOrEqual(1);

    // Add masked local log containing Aadhaar-like number, export, then clear all.
    fireEvent.click(screen.getByRole('tab', { name: /Checklist & Local Log/i }));
    fireEvent.change(screen.getByLabelText(/Short label/i), {
      target: { value: 'My slip 1234 5678 9012' },
    });
    fireEvent.change(screen.getByLabelText(/Masked reference/i), {
      target: { value: 'APP-****77' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Add masked entry/i }));
    expect(screen.getByText(/My slip \[REDACTED-AADHAAR\]/)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Export JSON/i }));
    expect(screen.getByText(/Latest export preview \(JSON\)/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Clear all local data/i }));
    expect(screen.getByText(/No local log entries yet/i)).toBeTruthy();
  });

  it('toggles Hindi language copy and print-compact view', () => {
    render(
      <MemoryRouter>
        <AgriculturalInputSubsidyDependencyPlanner />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'हिन्दी' }));
    expect(screen.getByText(/कृषि इनपुट सब्सिडी एवं शिकायत निर्भरता प्लानर/)).toBeTruthy();

    const compactBtn = screen.getByRole('button', { name: /प्रिंट-कॉम्पैक्ट दृश्य/i });
    fireEvent.click(compactBtn);
    expect(compactBtn.getAttribute('aria-pressed')).toBe('true');
  });
});
